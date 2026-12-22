import "server-only";

import { exerciseConstraintsSchema, type AffectedSide, type ExerciseConstraints, type ExercisePrescription, type ExerciseType, type ReferenceMotion, type SessionSummary } from "@/types/contracts";
import { getServerSupabaseClient } from "@/lib/supabase/server";

export type WorkflowError = "unconfigured" | "unavailable" | "not-found" | "invalid";
export type WorkflowResult<T> = { ok: true; value: T } | { ok: false; error: WorkflowError };

export interface PatientSummary {
  id: string;
  profileId: string | null;
  displayName: string;
  displayLabel: string;
  affectedSide: AffectedSide | null;
  rehabilitationNotes: string;
  createdAt: string;
  calibrationDate: string | null;
  activePrescriptionCount: number;
  recentSessionCount: number;
}

export interface ExerciseSummary {
  id: string;
  title: string;
  instructions: string;
  exerciseType: ExerciseType;
  affectedSide: AffectedSide;
  cameraView: "front" | "side";
  constraints: ExerciseConstraints | null;
  approvedAt: string | null;
  createdAt: string;
  referenceMotionCount: number;
}

export interface PrescriptionSummary {
  id: string;
  patientId: string;
  exerciseId: string;
  status: "active" | "paused" | "completed" | "cancelled";
  constraints: ExerciseConstraints | null;
  patientInstructions: string;
  referenceMotionId: string | null;
  createdAt: string;
  exercise: ExerciseSummary | null;
}

export interface SessionActivity {
  id: string;
  patientId: string;
  patientName: string;
  startedAt: string;
  endedAt: string | null;
  completedRepetitions: number;
  targetMetRepetitions: number;
  stoppedByPatient: boolean;
  reportedDiscomfort: boolean;
}

export interface ConcernSummary {
  id: string;
  patientId: string;
  patientName: string;
  originalText: string;
  reviewStatus: "open" | "reviewed";
  createdAt: string;
}

export interface TherapistOverview {
  patients: PatientSummary[];
  exercises: ExerciseSummary[];
  activePrescriptionCount: number;
  recentSessions: SessionActivity[];
  openConcerns: ConcernSummary[];
  warnings: string[];
}

export interface PatientDetail {
  patient: PatientSummary;
  prescriptions: PrescriptionSummary[];
  sessions: SessionActivity[];
  concerns: ConcernSummary[];
}

export interface PatientPortal {
  patient: PatientSummary | null;
  prescriptions: PrescriptionSummary[];
  sessions: SessionActivity[];
}

interface DatabasePatient {
  id: string;
  profile_id: string | null;
  display_label: string;
  affected_side: AffectedSide | null;
  rehabilitation_notes: string;
  created_at: string;
}

interface DatabaseExercise {
  id: string;
  title: string;
  instructions: string;
  exercise_type: ExerciseType;
  affected_side: AffectedSide;
  camera_view: "front" | "side";
  constraints: unknown;
  approved_at: string | null;
  created_at: string;
}

interface DatabasePrescription {
  id: string;
  patient_id: string;
  exercise_id: string;
  status: PrescriptionSummary["status"];
  constraints: unknown;
  patient_instructions: string;
  reference_motion_id: string | null;
  created_at: string;
  exercise?: DatabaseExercise | DatabaseExercise[] | null;
}

interface DatabaseSession {
  id: string;
  patient_id: string;
  started_at: string;
  ended_at: string | null;
  completed_repetitions: number;
  target_met_repetitions: number;
  stopped_by_patient: boolean;
  reported_discomfort: boolean;
}

function parseConstraints(value: unknown): ExerciseConstraints | null {
  const result = exerciseConstraintsSchema.safeParse(value);
  return result.success ? result.data : null;
}

function toExercise(row: DatabaseExercise, referenceMotionCount = 0): ExerciseSummary {
  return {
    id: row.id,
    title: row.title,
    instructions: row.instructions,
    exerciseType: row.exercise_type,
    affectedSide: row.affected_side,
    cameraView: row.camera_view,
    constraints: parseConstraints(row.constraints),
    approvedAt: row.approved_at,
    createdAt: row.created_at,
    referenceMotionCount,
  };
}

function toPrescription(row: DatabasePrescription): PrescriptionSummary {
  const exerciseRow = Array.isArray(row.exercise) ? row.exercise[0] : row.exercise;
  return {
    id: row.id,
    patientId: row.patient_id,
    exerciseId: row.exercise_id,
    status: row.status,
    constraints: parseConstraints(row.constraints),
    patientInstructions: row.patient_instructions,
    referenceMotionId: row.reference_motion_id,
    createdAt: row.created_at,
    exercise: exerciseRow ? toExercise(exerciseRow) : null,
  };
}

function toSession(row: DatabaseSession, patientName: string): SessionActivity {
  return {
    id: row.id,
    patientId: row.patient_id,
    patientName,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    completedRepetitions: row.completed_repetitions,
    targetMetRepetitions: row.target_met_repetitions,
    stoppedByPatient: row.stopped_by_patient,
    reportedDiscomfort: row.reported_discomfort,
  };
}

function patientRecord(row: DatabasePatient, displayName: string, calibrationDate: string | null, activePrescriptionCount: number, recentSessionCount: number): PatientSummary {
  return {
    id: row.id,
    profileId: row.profile_id,
    displayName,
    displayLabel: row.display_label,
    affectedSide: row.affected_side,
    rehabilitationNotes: row.rehabilitation_notes,
    createdAt: row.created_at,
    calibrationDate,
    activePrescriptionCount,
    recentSessionCount,
  };
}

function toConcern(row: { id: string; patient_id: string; original_text: string; review_status: ConcernSummary["reviewStatus"]; created_at: string }, patientName: string): ConcernSummary {
  return { id: row.id, patientId: row.patient_id, patientName, originalText: row.original_text, reviewStatus: row.review_status, createdAt: row.created_at };
}

export async function getTherapistOverview(therapistId: string, search = ""): Promise<WorkflowResult<TherapistOverview>> {
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { ok: false, error: "unconfigured" };

  try {
    const [patientResult, exerciseResult] = await Promise.all([
      supabase.from("patients").select("id, profile_id, display_label, affected_side, rehabilitation_notes, created_at").eq("therapist_id", therapistId).order("display_label", { ascending: true }),
      supabase.from("exercises").select("id, title, instructions, exercise_type, affected_side, camera_view, constraints, approved_at, created_at").eq("therapist_id", therapistId).order("created_at", { ascending: false }),
    ]);
    if (patientResult.error || exerciseResult.error) return { ok: false, error: "unavailable" };

    const rows = (patientResult.data ?? []) as DatabasePatient[];
    const ids = rows.map((row) => row.id);
    const linkedProfileIds = rows.flatMap((row) => row.profile_id ? [row.profile_id] : []);
    const warnings: string[] = [];
    const [profileResult, prescriptionResult, sessionResult, concernResult, twinResult] = await Promise.all([
      linkedProfileIds.length ? supabase.from("profiles").select("id, display_name").in("id", linkedProfileIds) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("prescriptions").select("id, patient_id, status, exercise_id, constraints, patient_instructions, reference_motion_id, created_at").in("patient_id", ids) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("sessions").select("id, patient_id, started_at, ended_at, completed_repetitions, target_met_repetitions, stopped_by_patient, reported_discomfort").in("patient_id", ids).order("started_at", { ascending: false }).limit(8) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("concerns").select("id, patient_id, original_text, review_status, created_at").in("patient_id", ids).eq("review_status", "open").order("created_at", { ascending: false }).limit(8) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("digital_twins").select("patient_id, calibrated_at").in("patient_id", ids) : Promise.resolve({ data: [], error: null }),
    ]);
    if (profileResult.error) warnings.push("Some linked patient profile names could not be loaded.");
    if (prescriptionResult.error) warnings.push("Prescription counts are temporarily unavailable.");
    if (sessionResult.error) warnings.push("Recent session activity is temporarily unavailable.");
    if (concernResult.error) warnings.push("Patient concern status is temporarily unavailable.");
    if (twinResult.error) warnings.push("Calibration status is temporarily unavailable.");

    const profileNames = new Map<string, string>((profileResult.data ?? []).map((row: { id: string; display_name: string }) => [row.id, row.display_name]));
    const prescriptions = (prescriptionResult.data ?? []) as Array<{ patient_id: string; status: PrescriptionSummary["status"] }>;
    const sessions = (sessionResult.data ?? []) as DatabaseSession[];
    const concerns = (concernResult.data ?? []) as Array<{ id: string; patient_id: string; original_text: string; review_status: ConcernSummary["reviewStatus"]; created_at: string }>;
    const twins = new Map<string, string>((twinResult.data ?? []).map((row: { patient_id: string; calibrated_at: string }) => [row.patient_id, row.calibrated_at]));
    const patientNames = new Map(rows.map((row) => [row.id, row.profile_id ? (profileNames.get(row.profile_id) ?? row.display_label) : row.display_label]));
    const patientList = rows.map((row) => patientRecord(
      row,
      row.profile_id ? (profileNames.get(row.profile_id) ?? row.display_label) : row.display_label,
      twins.get(row.id) ?? null,
      prescriptions.filter((item) => item.patient_id === row.id && item.status === "active").length,
      sessions.filter((item) => item.patient_id === row.id).length,
    ));
    const filteredPatients = search.trim()
      ? patientList.filter((patient) => `${patient.displayName} ${patient.displayLabel}`.toLowerCase().includes(search.trim().toLowerCase()))
      : patientList;
    const exerciseRows = (exerciseResult.data ?? []) as DatabaseExercise[];

    return {
      ok: true,
      value: {
        patients: filteredPatients,
        exercises: exerciseRows.map((row) => toExercise(row)),
        activePrescriptionCount: prescriptions.filter((item) => item.status === "active").length,
        recentSessions: sessions.map((row) => toSession(row, patientNames.get(row.patient_id) ?? "Assigned patient")),
        openConcerns: concerns.map((row) => toConcern(row, patientNames.get(row.patient_id) ?? "Assigned patient")),
        warnings,
      },
    };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}

export async function getTherapistPatientDetail(therapistId: string, patientId: string): Promise<WorkflowResult<PatientDetail>> {
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { ok: false, error: "unconfigured" };

  try {
    const { data: patientData, error: patientError } = await supabase.from("patients")
      .select("id, profile_id, display_label, affected_side, rehabilitation_notes, created_at")
      .eq("id", patientId).eq("therapist_id", therapistId).maybeSingle();
    if (patientError) return { ok: false, error: "unavailable" };
    if (!patientData) return { ok: false, error: "not-found" };
    const patient = patientData as DatabasePatient;
    const [profileResult, prescriptionResult, sessionResult, concernResult, twinResult] = await Promise.all([
      patient.profile_id ? supabase.from("profiles").select("display_name").eq("id", patient.profile_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
      supabase.from("prescriptions").select("id, patient_id, exercise_id, status, constraints, patient_instructions, reference_motion_id, created_at, exercise:exercises(id, title, instructions, exercise_type, affected_side, camera_view, constraints, approved_at, created_at)").eq("patient_id", patientId).order("created_at", { ascending: false }),
      supabase.from("sessions").select("id, patient_id, started_at, ended_at, completed_repetitions, target_met_repetitions, stopped_by_patient, reported_discomfort").eq("patient_id", patientId).order("started_at", { ascending: false }).limit(20),
      supabase.from("concerns").select("id, patient_id, original_text, review_status, created_at").eq("patient_id", patientId).order("created_at", { ascending: false }),
      supabase.from("digital_twins").select("calibrated_at").eq("patient_id", patientId).maybeSingle(),
    ]);
    if (prescriptionResult.error || sessionResult.error || concernResult.error || twinResult.error) return { ok: false, error: "unavailable" };

    const name = profileResult.data?.display_name ?? patient.display_label;
    const prescriptions = ((prescriptionResult.data ?? []) as DatabasePrescription[]).map(toPrescription);
    const sessions = (sessionResult.data ?? []).map((row: DatabaseSession) => toSession(row, name));
    const concerns = (concernResult.data ?? []).map((row: { id: string; patient_id: string; original_text: string; review_status: ConcernSummary["reviewStatus"]; created_at: string }) => toConcern(row, name));
    const activeCount = prescriptions.filter((row) => row.status === "active").length;
    return {
      ok: true,
      value: {
        patient: patientRecord(patient, name, twinResult.data?.calibrated_at ?? null, activeCount, sessions.length),
        prescriptions,
        sessions,
        concerns,
      },
    };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}

export async function getPatientPortal(profileId: string): Promise<WorkflowResult<PatientPortal>> {
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { ok: false, error: "unconfigured" };

  try {
    const { data: patientData, error: patientError } = await supabase.from("patients")
      .select("id, profile_id, display_label, affected_side, rehabilitation_notes, created_at")
      .eq("profile_id", profileId).maybeSingle();
    if (patientError) return { ok: false, error: "unavailable" };
    if (!patientData) return { ok: true, value: { patient: null, prescriptions: [], sessions: [] } };
    const patient = patientData as DatabasePatient;
    const [prescriptionResult, sessionResult, twinResult] = await Promise.all([
      supabase.from("prescriptions").select("id, patient_id, exercise_id, status, constraints, patient_instructions, reference_motion_id, created_at, exercise:exercises(id, title, instructions, exercise_type, affected_side, camera_view, constraints, approved_at, created_at)").eq("patient_id", patient.id).eq("status", "active").order("created_at", { ascending: false }),
      supabase.from("sessions").select("id, patient_id, started_at, ended_at, completed_repetitions, target_met_repetitions, stopped_by_patient, reported_discomfort").eq("patient_id", patient.id).order("started_at", { ascending: false }).limit(10),
      supabase.from("digital_twins").select("calibrated_at").eq("patient_id", patient.id).maybeSingle(),
    ]);
    if (prescriptionResult.error || sessionResult.error || twinResult.error) return { ok: false, error: "unavailable" };
    const prescriptions = ((prescriptionResult.data ?? []) as DatabasePrescription[]).map(toPrescription);
    return {
      ok: true,
      value: {
        patient: patientRecord(patient, patient.display_label, twinResult.data?.calibrated_at ?? null, prescriptions.length, (sessionResult.data ?? []).length),
        prescriptions,
        sessions: (sessionResult.data ?? []).map((row: DatabaseSession) => toSession(row, patient.display_label)),
      },
    };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}

export async function getPatientPrescriptionContext(profileId: string, prescriptionId: string): Promise<WorkflowResult<{
  prescription: ExercisePrescription;
  exercise: ExerciseSummary;
  instructions: string;
  referenceMotion: ReferenceMotion | null;
  twinProfile: { patientId: string; proportions: unknown; calibratedAt: string; schemaVersion: string } | null;
}>> {
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { ok: false, error: "unconfigured" };

  try {
    const { data: patientData, error: patientError } = await supabase.from("patients").select("id").eq("profile_id", profileId).maybeSingle();
    if (patientError) return { ok: false, error: "unavailable" };
    if (!patientData) return { ok: false, error: "not-found" };
    const { data, error } = await supabase.from("prescriptions")
      .select("id, patient_id, exercise_id, approved_by, status, constraints, patient_instructions, reference_motion_id, created_at, exercises!inner(id, title, instructions, exercise_type, affected_side, camera_view, approved_at, created_at, constraints)")
      .eq("id", prescriptionId).eq("patient_id", patientData.id).eq("status", "active").maybeSingle();
    if (error) return { ok: false, error: "unavailable" };
    if (!data) return { ok: false, error: "not-found" };
    const row = data as DatabasePrescription & { approved_by: string; exercises: DatabaseExercise | DatabaseExercise[] };
    const exerciseRow = Array.isArray(row.exercises) ? row.exercises[0] : row.exercises;
    const constraints = parseConstraints(row.constraints);
    if (!exerciseRow || !constraints) return { ok: false, error: "invalid" };
    let referenceMotion: ReferenceMotion | null = null;
    if (row.reference_motion_id) {
      const { data: motionData, error: motionError } = await supabase.from("reference_motions").select("id, exercise_id, frames, duration_ms, schema_version, created_at").eq("id", row.reference_motion_id).eq("exercise_id", row.exercise_id).maybeSingle();
      if (motionError) return { ok: false, error: "unavailable" };
      if (motionData) referenceMotion = {
        id: motionData.id,
        exerciseType: exerciseRow.exercise_type,
        affectedSide: exerciseRow.affected_side,
        frames: motionData.frames,
        durationMs: motionData.duration_ms,
        createdAt: motionData.created_at,
        schemaVersion: motionData.schema_version,
      };
    }
    const { data: twinData, error: twinError } = await supabase.from("digital_twins").select("proportions, calibrated_at, schema_version").eq("patient_id", patientData.id).maybeSingle();
    if (twinError) return { ok: false, error: "unavailable" };
    return {
      ok: true,
      value: {
        prescription: {
          id: row.id,
          patientId: row.patient_id,
          exerciseType: exerciseRow.exercise_type,
          affectedSide: exerciseRow.affected_side,
          cameraView: exerciseRow.camera_view,
          constraints,
          approvedBy: row.approved_by,
          approvedAt: exerciseRow.approved_at ?? row.created_at,
        },
        exercise: toExercise(exerciseRow),
        instructions: row.patient_instructions,
        referenceMotion,
        twinProfile: twinData ? { patientId: patientData.id, proportions: twinData.proportions, calibratedAt: twinData.calibrated_at, schemaVersion: twinData.schema_version } : null,
      },
    };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}

export function toSessionPersistenceRows(summary: SessionSummary) {
  return {
    session: {
      id: summary.id,
      prescription_id: summary.prescriptionId,
      patient_id: summary.patientId,
      started_at: summary.startedAt,
      ended_at: summary.endedAt,
      completed_repetitions: summary.completedRepetitions,
      target_met_repetitions: summary.targetMetRepetitions,
      tracking_quality: summary.trackingQuality,
      stopped_by_patient: summary.stoppedByPatient,
      reported_discomfort: summary.reportedDiscomfort,
    },
    repetitions: summary.repetitions.map((rep) => ({
      session_id: summary.id,
      ordinal: rep.index,
      peak_angle_degrees: rep.peakAngleDegrees,
      duration_ms: rep.durationMs,
      achieved_target: rep.achievedTarget,
      within_prescribed_limits: rep.withinPrescribedLimits,
      compensations: rep.compensations,
    })),
  };
}
