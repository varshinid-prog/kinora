import type { SessionActivity } from "@/lib/services/workflows";

export interface SessionTrendPoint {
  id: string;
  startedAt: string;
  completedRepetitions: number;
  targetMetRepetitions: number;
  targetAttainmentPercent: number | null;
  meanPeakAngleDegrees: number | null;
  trackingQuality: number | null;
  compensationCount: number;
}

export interface PrescriptionProgress {
  prescriptionId: string;
  exerciseTitle: string;
  exerciseType: string | null;
  affectedSide: string | null;
  targetMinDegrees: number | null;
  targetMaxDegrees: number | null;
  prescribedMaxDegrees: number | null;
  prescribedRepetitionsTotal: number | null;
  completedRepetitions: number;
  targetMetRepetitions: number;
  targetAttainmentPercent: number | null;
  meanPeakAngleDegrees: number | null;
  meanTrackingQuality: number | null;
  compensationCount: number;
  sessions: SessionTrendPoint[];
}

function mean(values: number[]): number | null {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
}

/** Groups observations by prescription so changed targets and exercise sides are never merged. */
export function summarizeProgress(sessions: SessionActivity[]): PrescriptionProgress[] {
  const groups = new Map<string, SessionActivity[]>();
  for (const session of sessions) groups.set(session.prescriptionId, [...(groups.get(session.prescriptionId) ?? []), session]);

  return [...groups.entries()].map(([prescriptionId, rows]) => {
    const ordered = [...rows].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
    const first = ordered[0];
    const reps = ordered.flatMap((session) => session.repetitions);
    const completedRepetitions = ordered.reduce((total, session) => total + session.completedRepetitions, 0);
    const targetMetRepetitions = ordered.reduce((total, session) => total + session.targetMetRepetitions, 0);
    const targetMinDegrees = first.constraints?.targetMinDegrees ?? null;
    const targetMaxDegrees = first.constraints?.targetMaxDegrees ?? null;
    const prescribedMaxDegrees = first.constraints?.prescribedMaxDegrees ?? null;
    const prescribedRepetitionsTotal = first.constraints ? first.constraints.sets * first.constraints.repetitions : null;
    const sessionsByTime = ordered;
    const points = sessionsByTime.map((session): SessionTrendPoint => ({
      id: session.id,
      startedAt: session.startedAt,
      completedRepetitions: session.completedRepetitions,
      targetMetRepetitions: session.targetMetRepetitions,
      targetAttainmentPercent: session.completedRepetitions
        ? Math.round((session.targetMetRepetitions / session.completedRepetitions) * 100)
        : null,
      meanPeakAngleDegrees: mean(session.repetitions.map((rep) => rep.peakAngleDegrees)),
      trackingQuality: session.trackingQuality,
      compensationCount: session.repetitions.reduce((total, rep) => total + rep.compensations.length, 0),
    }));

    return {
      prescriptionId,
      exerciseTitle: first.exerciseTitle ?? "Exercise details unavailable",
      exerciseType: first.exerciseType,
      affectedSide: first.affectedSide,
      targetMinDegrees,
      targetMaxDegrees,
      prescribedMaxDegrees,
      prescribedRepetitionsTotal,
      completedRepetitions,
      targetMetRepetitions,
      targetAttainmentPercent: completedRepetitions ? Math.round((targetMetRepetitions / completedRepetitions) * 100) : null,
      meanPeakAngleDegrees: mean(reps.map((rep) => rep.peakAngleDegrees)),
      meanTrackingQuality: mean(ordered.flatMap((session) => session.trackingQuality === null ? [] : [session.trackingQuality])),
      compensationCount: reps.reduce((total, rep) => total + rep.compensations.length, 0),
      sessions: points,
    };
  }).sort((a, b) => (b.sessions.at(-1)?.startedAt ?? "").localeCompare(a.sessions.at(-1)?.startedAt ?? ""));
}
