"use client";

import { useCallback, useEffect, useState } from "react";
import { LiveExerciseSession } from "@/components/movement-engine";
import type { DigitalTwinProfile, ExercisePrescription, MovementIntegrationError, PrescriptionHistorySnapshot, ReferenceMotion, SessionSummary } from "@/types/contracts";
import { savePatientSession } from "@/app/patient/actions";
import { sessionSummarySchema } from "@/lib/services/movement-validation";

export function LiveSessionHost({ prescription, referenceMotion, twinProfile, historySnapshot, onActivityChange, manageFullscreen = true, comparisonLayout = false }: { prescription: ExercisePrescription; referenceMotion: ReferenceMotion | null; twinProfile: DigitalTwinProfile | null; historySnapshot: PrescriptionHistorySnapshot; onActivityChange?: (active: boolean) => void; manageFullscreen?: boolean; comparisonLayout?: boolean }) {
  const [hydrated, setHydrated] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [recovered, setRecovered] = useState(false);
  const [summaryPreview, setSummaryPreview] = useState<SessionSummary | null>(null);
  const [unsaved, setUnsaved] = useState<SessionSummary | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [engineError, setEngineError] = useState<MovementIntegrationError | null>(null);
  const storageKey = `kinora:unsaved-session:${prescription.id}`;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = sessionStorage.getItem(storageKey);
        if (raw) {
          const parsed = sessionSummarySchema.safeParse(JSON.parse(raw));
          if (parsed.success && parsed.data.prescriptionId === prescription.id && parsed.data.patientId === prescription.patientId) {
            setUnsaved(parsed.data);
            setSummaryPreview(parsed.data);
            setRecovered(true);
            setMessage("A completed session is awaiting save. Retry below; the exercise will not run again.");
          } else sessionStorage.removeItem(storageKey);
        }
      } catch {
        setMessage("A previous unsaved result could not be recovered from this tab.");
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [prescription.id, prescription.patientId, storageKey]);

  const persist = useCallback(async (summary: SessionSummary) => {
    setSaving(true);
    setMessage("Saving session observations…");
    try { sessionStorage.setItem(storageKey, JSON.stringify(summary)); } catch { /* keep the in-memory summary and report server result */ }
    let result;
    try {
      result = await savePatientSession(summary);
    } catch {
      setUnsaved(summary);
      setMessage("The save request failed. This completed session is still available locally for retry.");
      setSaving(false);
      return false;
    }
    if (!result.ok) {
      setUnsaved(summary);
      setMessage(result.message);
      setSaving(false);
      return false;
    }
    try { sessionStorage.removeItem(storageKey); } catch { /* persisted row remains authoritative */ }
    setUnsaved(null);
    setSaved(true);
    setMessage("Session observations saved.");
    setSaving(false);
    return true;
  }, [storageKey]);

  const complete = useCallback(async (summary: SessionSummary) => {
    const completed = { ...summary, prescriptionSnapshot: historySnapshot };
    setSummaryPreview(completed);
    setUnsaved(completed);
    setEngineError(null);
    const savedNow = await persist(completed);
    if (!savedNow) throw new Error("Session observations could not be saved. The result is retained for retry.");
  }, [historySnapshot, persist]);

  const handleEngineError = useCallback((problem: MovementIntegrationError) => setEngineError(problem), []);

  async function retry() {
    if (!unsaved || saving) return;
    await persist(unsaved);
  }

  function startNewSession() {
    try { sessionStorage.removeItem(storageKey); } catch { /* no local draft remains */ }
    setUnsaved(null);
    setSaved(false);
    setRecovered(false);
    setSummaryPreview(null);
    setEngineError(null);
    setMessage("");
    setAttempt((value) => value + 1);
  }

  if (!hydrated) return <p className="auth-notice" role="status">Checking this tab for an unsaved session…</p>;

  return <section className="session-host" aria-label="Live shoulder abduction assessment">
    {!recovered && <LiveExerciseSession key={`${prescription.id}:${attempt}`} prescription={prescription} referenceMotion={referenceMotion ?? undefined} twinProfile={twinProfile ?? undefined}
      onSessionComplete={complete} onError={handleEngineError} onActivityChange={onActivityChange} manageFullscreen={manageFullscreen} comparisonLayout={comparisonLayout}/>}
    {recovered && summaryPreview && <section className="platform-note" aria-label="Recovered session summary"><strong>Recovered completed session</strong><span>{summaryPreview.completedRepetitions} repetitions · {summaryPreview.targetMetRepetitions} met target criteria · {Math.round(summaryPreview.trackingQuality * 100)}% of received frames were ready. These are client-reported observations.</span></section>}
    {unsaved && <section className="platform-note" aria-live="polite"><strong>{saved ? "Session saved" : "Completed session not saved yet"}</strong><span>{unsaved.completedRepetitions} repetitions · {unsaved.targetMetRepetitions} met target criteria · {unsaved.reportedDiscomfort ? "discomfort reported" : "no discomfort reported"}. Camera observations are client-reported, not independently verified clinical evidence.</span></section>}
    {engineError && <p className="form-message" role="alert">{engineError.message}</p>}
    {(unsaved || saved) && <div className="session-save-controls"><p className={saved ? "save-success" : "save-pending"} role="status">{message}</p>
      {unsaved && <button type="button" className="auth-submit" onClick={() => void retry()} disabled={saving}>{saving ? "Saving…" : "Retry saving this session"}</button>}
      {saved && <button type="button" className="auth-submit" onClick={startNewSession}>Start a new session</button>}
    </div>}
  </section>;
}
