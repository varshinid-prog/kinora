"use client";

import { useCallback, useState } from "react";
import { savePatientCalibration } from "@/app/patient/actions";
import type { DigitalTwinProfile, ExercisePrescription, PrescriptionHistorySnapshot, ReferenceMotion, SessionSummary } from "@/types/contracts";
import { PatientCalibration } from "@/components/digital-twin/patient-calibration";
import { SynchronizedReferenceTwin } from "@/components/digital-twin/synchronized-reference-twin";
import { ReferenceMotionPlayer } from "@/components/movement-engine/reference-motion-player";
import { LiveExerciseSession } from "@/components/movement-engine";
import { LiveSessionHost } from "./live-session-host";
import { FullscreenRegion } from "@/components/ui/fullscreen-region";
import { modePersistsSession, practiceCompletionMessage, practiceResultForMode, practiceShowsPhaseTarget, type PatientExerciseMode } from "@/lib/patient/exercise-mode";
import styles from "./patient-exercise-experience.module.css";

type Mode = PatientExerciseMode;

export function PatientExerciseExperience({ prescription, referenceMotion, initialProfile, historySnapshot }: {
  prescription: ExercisePrescription;
  referenceMotion: ReferenceMotion | null;
  initialProfile: DigitalTwinProfile | null;
  historySnapshot: PrescriptionHistorySnapshot;
}) {
  const [profile, setProfile] = useState(initialProfile);
  const [mode, setMode] = useState<Mode>("learn");
  const [showCalibration, setShowCalibration] = useState(false);
  const [calibrationMessage, setCalibrationMessage] = useState("");
  const [sessionActive, setSessionActive] = useState(false);
  const [practiceResult, setPracticeResult] = useState<SessionSummary | null>(null);
  const [practiceView, setPracticeView] = useState<"side-by-side" | "overlay">("side-by-side");

  const completeCalibration = useCallback(async (next: DigitalTwinProfile) => {
    const result = await savePatientCalibration(next);
    if (!result.ok) throw new Error(result.message);
    setProfile({ ...next, calibratedAt: result.calibratedAt });
    setCalibrationMessage("Calibration saved. Your personalized movement model is ready now and will remain available after you sign in again.");
  }, []);

  function changeMode(next: Mode) {
    if (sessionActive && next !== mode) return;
    setPracticeResult((current) => practiceResultForMode(current, next));
    setMode(next);
  }

  return <div className={styles.workspace}>
    <div className={styles.toolbar}>
      <div className={styles.modes} role="group" aria-label="Exercise mode">
        {([["learn", "Learn the movement"], ["practice", "Practice"], ["assessed", "Start assessed session"]] as const).map(([value, label]) =>
          <button key={value} type="button" aria-pressed={mode === value} onClick={() => changeMode(value)} disabled={sessionActive || showCalibration}>{label}</button>)}
      </div>
      <button type="button" className={styles.calibrateButton} disabled={sessionActive} onClick={() => { setMode("learn"); setShowCalibration((shown) => !shown); }}>
        {showCalibration ? "Close calibration" : profile ? "Recalibrate your body" : "Calibrate your body"}
      </button>
    </div>
    {(sessionActive || showCalibration) && <p className={styles.modeLock} role="status">{sessionActive ? "Finish or end this session before changing exercise mode." : "Stop or cancel calibration before changing exercise mode."} Fullscreen will keep your camera state.</p>}
    {calibrationMessage && <p className="save-success" role="status">{calibrationMessage}</p>}
    {showCalibration && <section className={styles.calibration} aria-label="Patient calibration">
      <PatientCalibration patientId={prescription.patientId} onComplete={completeCalibration} onError={(error) => setCalibrationMessage(error.message)} />
    </section>}
    {mode === "learn" && <SynchronizedReferenceTwin motion={referenceMotion} profile={profile} constraints={prescription.constraints} onCalibrate={() => setShowCalibration(true)} />}
    {mode === "practice" && <section className={styles.modePanel} aria-label="Practice mode">
      <div className={styles.modeHeading}><div><p className="eyebrow">PRACTICE · NOT SAVED</p><h2>Try the movement with guidance</h2><p>Your practice observations stay on this device for this view and do not appear in session history or progress.</p></div>
        <div className={styles.layoutChoice}><div className={styles.viewToggle} role="group" aria-label="Practice display layout"><button type="button" aria-pressed={practiceView === "side-by-side"} onClick={() => setPracticeView("side-by-side")}>Side by side</button><button type="button" aria-pressed={practiceView === "overlay"} onClick={() => setPracticeView("overlay")}>Combined overlay</button></div><p>{practiceView === "overlay" ? "The dotted phase target is layered over your live movement; the therapist reference stays visible." : "The therapist reference and live camera stay side by side."}</p></div>
      </div>
      {!profile && <div className={styles.calibrationNotice} role="status"><p>Live camera practice and the 2D reference remain available. Calibrate to add a patient-proportioned phase-matched target.</p><button type="button" className={styles.calibrateButton} disabled={sessionActive} onClick={() => setShowCalibration(true)}>Calibrate your body</button></div>}
      <FullscreenRegion label="Patient practice camera and therapist reference" className={styles.liveFullscreen}>
        <div className={`${styles.liveComparison} ${practiceView === "overlay" ? styles.liveComparisonOverlay : ""}`}>
          <div className={styles.referencePanel}><h3>Therapist reference · Anatomical {referenceMotion?.affectedSide ?? prescription.affectedSide}</h3>{referenceMotion ? <ReferenceMotionPlayer motion={referenceMotion} manageFullscreen={false} comparisonLayout/> : <p className={styles.emptyReference}>Your therapist has not attached a movement reference. Camera practice is still available.</p>}</div>
          <div className={styles.livePanel}><h3>Your live movement · solid actual skeleton{practiceShowsPhaseTarget(practiceView) && profile ? " · dashed phase-matched target" : ""}</h3>
            <LiveExerciseSession prescription={prescription} referenceMotion={referenceMotion ?? undefined} twinProfile={profile ?? undefined} showPhaseTarget={practiceShowsPhaseTarget(practiceView)} onSessionComplete={(summary) => { setPracticeResult(summary); }} onActivityChange={(active) => { if (active) setPracticeResult(null); setSessionActive(active); }} startLabel="Start practice" manageFullscreen={false} comparisonLayout/>
          </div>
        </div>
      </FullscreenRegion>
      {practiceResult && <p className={styles.practiceNote} role="status">{practiceCompletionMessage(practiceResult.completedRepetitions)}</p>}
    </section>}
    {modePersistsSession(mode) && <section className={styles.modePanel} aria-label="Assessed exercise session">
      <div className={styles.modeHeading}><div><p className="eyebrow">ASSESSED SESSION</p><h2>Follow your prescribed plan</h2><p>Rule-based movement observations are distinct from the visual therapist reference. No similarity score is calculated.</p></div></div>
      {!profile && <div className={styles.calibrationNotice} role="status"><p>Assessment works without calibration. The personalized target overlay is not available until calibration is saved.</p><button type="button" className={styles.calibrateButton} disabled={sessionActive} onClick={() => { setMode("learn"); setShowCalibration(true); }}>Calibrate your body</button></div>}
      <FullscreenRegion label="Assessed exercise and movement reference" className={styles.liveFullscreen}>
        <div className={styles.liveComparison}>
          {referenceMotion && <div className={styles.referencePanel}><h3>Therapist reference · visual guidance only</h3><ReferenceMotionPlayer motion={referenceMotion} manageFullscreen={false} comparisonLayout/></div>}
          <div className={styles.livePanel}><h3>Your assessed session</h3><LiveSessionHost prescription={prescription} referenceMotion={referenceMotion} twinProfile={profile} historySnapshot={historySnapshot} onActivityChange={setSessionActive} manageFullscreen={false} comparisonLayout/></div>
        </div>
      </FullscreenRegion>
    </section>}
  </div>;
}
