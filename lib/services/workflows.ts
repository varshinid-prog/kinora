import "server-only";

import { exerciseConstraintsSchema, prescriptionHistorySnapshotSchema, type AffectedSide, type CompensationEvent, type DigitalTwinProfile, type ExerciseConstraints, type ExercisePrescription, type ExerciseType, type FeedbackEvent, type PrescriptionHistorySnapshot, type ReferenceMotion, type SessionSummary } from "@/types/contracts";
import { getServerSupabaseClient } from "@/lib/supabase/server";
import { compensationEventSchema, feedbackEventSchema, normalizePersistedReference, validateReferenceForExercise, validateSupportedAbductionConstraints } from "@/lib/services/movement-validation";
import { parseDigitalTwinProfile } from "@/lib/services/digital-twin-profile";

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
  recentSessionCount: number | null;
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
  referenceMotion: ReferenceMotion | null;
  createdAt: string;
  exercise: ExerciseSummary | null;
}

export interface SessionActivity {
  id: string;
  patientId: string;
  prescriptionId: string;
  patientName: string;
  exerciseTitle: string | null;
  exerciseType: ExerciseType | null;
  affectedSide: AffectedSide | null;
  constraints: ExerciseConstraints | null;
  prescriptionSnapshot?: PrescriptionHistorySnapshot | null;
  startedAt: string;
  endedAt: string | null;
  completedRepetitions: number;
  targetMetRepetitions: number;
  stoppedByPatient: boolean;
  reportedDiscomfort: boolean;
  trackingQuality: number | null;
  feedbackEvents: FeedbackEvent[];
  repetitions: RepetitionActivity[];
}

export interface RepetitionActivity {
  ordinal: number;
  startedAtMs: number;
  completedAtMs: number;
  peakAngleDegrees: number;
  durationMs: number;
  achievedTarget: boolean;
  withinPrescribedLimits: boolean;
  compensations: CompensationEvent[];
}

export interface ConcernSummary {
  id: string;
  patientId: string;
  sessionId: string | null;
  patientName: string;
  originalText: string;
  reviewStatus: "open" | "reviewed";
  therapistResponse: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface TherapistOverview {
  patients: PatientSummary[];
  exercises: ExerciseSummary[];
  activePrescriptionCount: number;
  recentSessionCount: number | null;
  openConcernCount: number | null;
  recentSessions: SessionActivity[];
  openConcerns: ConcernSummary[];
  warnings: string[];
}

export interface PatientDetail {
  patient: PatientSummary;
  twinProfile: DigitalTwinProfile | null;
  prescriptions: PrescriptionSummary[];
  sessions: SessionActivity[];
  concerns: ConcernSummary[];
}

export interface PatientPortal {
  patient: PatientSummary | null;
  twinProfile: DigitalTwinProfile | null;
  prescriptions: PrescriptionSummary[];
  sessions: SessionActivity[];
  concerns: ConcernSummary[];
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

interface DatabaseReferenceMotion {
  id: string;
  exercise_id: string;
  frames: unknown;
  duration_ms: number;
  schema_version: string;
  created_at: string;
}

interface DatabaseSession {
  id: string;
  patient_id: string;
  prescription_id: string;
  started_at: string;
  ended_at: string | null;
  completed_repetitions: number;
  target_met_repetitions: number;
  stopped_by_patient: boolean;
  reported_discomfort: boolean;
  tracking_quality: number | null;
  feedback_events: unknown;
  prescription_snapshot: unknown | null;
}

interface DatabaseConcern {
  id: string;
  patient_id: string;
  session_id: string | null;
  original_text: string;
  review_status: ConcernSummary["reviewStatus"];
  therapist_response: string | null;
  reviewed_at: string | null;
  created_at: string;
}

interface DatabaseRepetition {
  session_id: string;
  ordinal: number;
  started_at_ms: number;
  completed_at_ms: number;
  peak_angle_degrees: number;
  duration_ms: number;
  achieved_target: boolean;
  within_prescribed_limits: boolean;
  compensations: unknown;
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
    referenceMotion: null,
    createdAt: row.created_at,
    exercise: exerciseRow ? toExercise(exerciseRow) : null,
  };
}

function toSession(row: DatabaseSession, patientName: string, prescriptionMap: Map<string, DatabasePrescription>, repetitions: DatabaseRepetition[] = []): SessionActivity {
  const prescription = prescriptionMap.get(row.prescription_id);
  const exercise = prescription && (Array.isArray(prescription.exercise) ? prescription.exercise[0] : prescription.exercise);
  const storedSnapshot = prescriptionHistorySnapshotSchema.safeParse(row.prescription_snapshot);
  const snapshot = storedSnapshot.success ? storedSnapshot.data : null;
  return {
    id: row.id,
    patientId: row.patient_id,
    prescriptionId: row.prescription_id,
    patientName,
    exerciseTitle: snapshot?.title ?? exercise?.title ?? null,
    exerciseType: snapshot?.exerciseType ?? exercise?.exercise_type ?? null,
    affectedSide: snapshot?.affectedSide ?? exercise?.affected_side ?? null,
    constraints: snapshot?.constraints ?? (prescription ? parseConstraints(prescription.constraints) : null),
    prescriptionSnapshot: snapshot,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    completedRepetitions: row.completed_repetitions,
    targetMetRepetitions: row.target_met_repetitions,
    stoppedByPatient: row.stopped_by_patient,
    reportedDiscomfort: row.reported_discomfort,
    trackingQuality: row.tracking_quality,
    feedbackEvents: Array.isArray(row.feedback_events)
      ? row.feedback_events.flatMap((item) => { const parsed = feedbackEventSchema.safeParse(item); return parsed.success ? [parsed.data] : []; }) : [],
    repetitions: repetitions.map((item) => {
      const events = Array.isArray(item.compensations)
        ? item.compensations.flatMap((event) => { const parsed = compensationEventSchema.safeParse(event); return parsed.success ? [parsed.data] : []; }) : [];
      return { ordinal: item.ordinal, startedAtMs: item.started_at_ms, completedAtMs: item.completed_at_ms,
        peakAngleDegrees: item.peak_angle_degrees, durationMs: item.duration_ms, achievedTarget: item.achieved_target,
        withinPrescribedLimits: item.within_prescribed_limits, compensations: events };
    }),
  };
}

async function readSessionRepetitions(supabase: NonNullable<Awaited<ReturnType<typeof getServerSupabaseClient>>>, sessionIds: string[]) {
  if (!sessionIds.length) return { ok: true as const, values: new Map<string, DatabaseRepetition[]>() };
  const { data, error } = await supabase.from("repetitions")
    .select("session_id, ordinal, started_at_ms, completed_at_ms, peak_angle_degrees, duration_ms, achieved_target, within_prescribed_limits, compensations")
    .in("session_id", sessionIds).order("ordinal", { ascending: true });
  if (error) return { ok: false as const };
  const values = new Map<string, DatabaseRepetition[]>();
  for (const row of (data ?? []) as DatabaseRepetition[]) values.set(row.session_id, [...(values.get(row.session_id) ?? []), row]);
  return { ok: true as const, values };
}

function patientRecord(row: DatabasePatient, displayName: string, calibrationDate: string | null, activePrescriptionCount: number, recentSessionCount: number | null): PatientSummary {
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

function toConcern(row: DatabaseConcern, patientName: string): ConcernSummary {
  return { id: row.id, patientId: row.patient_id, sessionId: row.session_id, patientName, originalText: row.original_text,
    reviewStatus: row.review_status, therapistResponse: row.therapist_response, reviewedAt: row.reviewed_at, createdAt: row.created_at };
}

export async function getTherapistOverview(therapistId: string, options: { search?: string; side?: AffectedSide | ""; activity?: "recent" | "none" | "" } = {}): Promise<WorkflowResult<TherapistOverview>> {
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
    const recentCutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const warnings: string[] = [];
    const [profileResult, prescriptionResult, sessionResult, concernResult, twinResult, recentCountResult, concernCountResult] = await Promise.all([
      linkedProfileIds.length ? supabase.from("profiles").select("id, display_name").in("id", linkedProfileIds) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("prescriptions").select("id, patient_id, status, exercise_id, constraints, patient_instructions, reference_motion_id, created_at, exercise:exercises(id, title, instructions, exercise_type, affected_side, camera_view, constraints, approved_at, created_at)").in("patient_id", ids) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("sessions").select("id, patient_id, prescription_id, started_at, ended_at, completed_repetitions, target_met_repetitions, tracking_quality, stopped_by_patient, reported_discomfort, feedback_events, prescription_snapshot").in("patient_id", ids).order("started_at", { ascending: false }).limit(100) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("concerns").select("id, patient_id, session_id, original_text, review_status, therapist_response, reviewed_at, created_at").in("patient_id", ids).eq("review_status", "open").order("created_at", { ascending: false }).limit(8) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("digital_twins").select("patient_id, calibrated_at").in("patient_id", ids) : Promise.resolve({ data: [], error: null }),
      ids.length ? supabase.from("sessions").select("id", { count: "exact", head: true }).in("patient_id", ids).gte("started_at", recentCutoff) : Promise.resolve({ data: [], count: 0, error: null }),
      ids.length ? supabase.from("concerns").select("id", { count: "exact", head: true }).in("patient_id", ids).eq("review_status", "open") : Promise.resolve({ data: [], count: 0, error: null }),
    ]);
    if (profileResult.error) warnings.push("Some linked patient profile names could not be loaded.");
    if (prescriptionResult.error) warnings.push("Prescription counts are temporarily unavailable.");
    if (sessionResult.error) warnings.push("Recent session activity is temporarily unavailable.");
    if (concernResult.error) warnings.push("Patient concern status is temporarily unavailable.");
    if (twinResult.error) warnings.push("Calibration status is temporarily unavailable.");
    if (recentCountResult.error) warnings.push("The 30-day session count is temporarily unavailable.");
    if (concernCountResult.error) warnings.push("The open concern count is temporarily unavailable.");

    const profileNames = new Map<string, string>((profileResult.data ?? []).map((row: { id: string; display_name: string }) => [row.id, row.display_name]));
    const prescriptions = (prescriptionResult.data ?? []) as DatabasePrescription[];
    const prescriptionMap = new Map(prescriptions.map((item) => [item.id, item]));
    const sessions = (sessionResult.data ?? []) as DatabaseSession[];
    const activityCounts = await Promise.all(rows.map(async (row) => {
      const result = await supabase.from("sessions").select("id", { count: "exact", head: true })
        .eq("patient_id", row.id).gte("started_at", recentCutoff);
      return { patientId: row.id, count: result.error ? null : result.count ?? 0 };
    }));
    if (activityCounts.some((item) => item.count === null)) warnings.push("Some 30-day activity counts are temporarily unavailable.");
    const activityByPatient = new Map(activityCounts.map((item) => [item.patientId, item.count]));
    const repetitionResult = await readSessionRepetitions(supabase, sessions.map((row) => row.id));
    if (!repetitionResult.ok) warnings.push("Recent repetition details are temporarily unavailable.");
    const concerns = (concernResult.data ?? []) as DatabaseConcern[];
    const twins = new Map<string, string>((twinResult.data ?? []).map((row: { patient_id: string; calibrated_at: string }) => [row.patient_id, row.calibrated_at]));
    const patientNames = new Map(rows.map((row) => [row.id, row.profile_id ? (profileNames.get(row.profile_id) ?? row.display_label) : row.display_label]));
    const patientList = rows.map((row) => patientRecord(
      row,
      row.profile_id ? (profileNames.get(row.profile_id) ?? row.display_label) : row.display_label,
      twins.get(row.id) ?? null,
      prescriptions.filter((item) => item.patient_id === row.id && item.status === "active").length,
      activityByPatient.get(row.id) ?? null,
    ));
    const filteredPatients = patientList.filter((patient) => {
      const searchMatches = !options.search?.trim() || `${patient.displayName} ${patient.displayLabel}`.toLowerCase().includes(options.search.trim().toLowerCase());
      const sideMatches = !options.side || patient.affectedSide === options.side;
      const activityMatches = !options.activity || patient.recentSessionCount !== null
        && (options.activity === "recent" ? patient.recentSessionCount > 0 : patient.recentSessionCount === 0);
      return searchMatches && sideMatches && activityMatches;
    });
    const exerciseRows = (exerciseResult.data ?? []) as DatabaseExercise[];

    return {
      ok: true,
      value: {
        patients: filteredPatients,
        exercises: exerciseRows.map((row) => toExercise(row)),
        activePrescriptionCount: prescriptions.filter((item) => item.status === "active").length,
        recentSessionCount: recentCountResult.error ? null : recentCountResult.count ?? 0,
        openConcernCount: concernCountResult.error ? null : concernCountResult.count ?? 0,
        recentSessions: sessions.slice(0, 8).map((row) => toSession(row, patientNames.get(row.patient_id) ?? "Assigned patient", prescriptionMap, repetitionResult.ok ? repetitionResult.values.get(row.id) : [])),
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
      supabase.from("sessions").select("id, patient_id, prescription_id, started_at, ended_at, completed_repetitions, target_met_repetitions, tracking_quality, stopped_by_patient, reported_discomfort, feedback_events, prescription_snapshot").eq("patient_id", patientId).order("started_at", { ascending: false }).limit(50),
      supabase.from("concerns").select("id, patient_id, session_id, original_text, review_status, therapist_response, reviewed_at, created_at").eq("patient_id", patientId).order("created_at", { ascending: false }),
      supabase.from("digital_twins").select("proportions, calibrated_at, schema_version").eq("patient_id", patientId).maybeSingle(),
    ]);
    if (prescriptionResult.error || sessionResult.error || concernResult.error || twinResult.error) return { ok: false, error: "unavailable" };

    const name = profileResult.data?.display_name ?? patient.display_label;
    const prescriptionRows = (prescriptionResult.data ?? []) as DatabasePrescription[];
    const motionIds = prescriptionRows.flatMap((item) => item.reference_motion_id ? [item.reference_motion_id] : []);
    const motionResult = motionIds.length ? await supabase.from("reference_motions")
      .select("id, exercise_id, frames, duration_ms, schema_version, created_at").in("id", motionIds) : { data: [], error: null };
    if (motionResult.error) return { ok: false, error: "unavailable" };
    const referenceMotions = new Map((motionResult.data ?? []).map((row: DatabaseReferenceMotion) => [row.id, row]));
    const prescriptions = prescriptionRows.map((item) => {
      const mapped = toPrescription(item);
      const motion = item.reference_motion_id ? referenceMotions.get(item.reference_motion_id) : null;
      const exercise = mapped.exercise;
      if (motion && exercise) {
        const checked = validateReferenceForExercise(normalizePersistedReference({ id: motion.id, exerciseType: exercise.exerciseType, affectedSide: exercise.affectedSide,
          frames: motion.frames, durationMs: motion.duration_ms, createdAt: motion.created_at, schemaVersion: motion.schema_version }),
        exercise.id, exercise.affectedSide, motion.exercise_id);
        if (checked.ok) mapped.referenceMotion = checked.motion;
      }
      return mapped;
    });
    const sessionRows = (sessionResult.data ?? []) as DatabaseSession[];
    const prescriptionMap = new Map(prescriptionRows.map((item) => [item.id, item]));
    const repetitionResult = await readSessionRepetitions(supabase, sessionRows.map((row) => row.id));
    if (!repetitionResult.ok) return { ok: false, error: "unavailable" };
    const sessions = sessionRows.map((row) => toSession(row, name, prescriptionMap, repetitionResult.values.get(row.id)));
    const concerns = ((concernResult.data ?? []) as DatabaseConcern[]).map((row) => toConcern(row, name));
    const activeCount = prescriptions.filter((row) => row.status === "active").length;
    return {
      ok: true,
      value: {
        patient: patientRecord(patient, name, twinResult.data?.calibrated_at ?? null, activeCount, sessions.length),
        twinProfile: twinResult.data ? parseDigitalTwinProfile(patientId, twinResult.data.proportions, twinResult.data.calibrated_at, twinResult.data.schema_version) : null,
        prescriptions,
        sessions,
        concerns,
      },
    };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}

export async function getTherapistConcerns(therapistId: string, status: "open" | "reviewed" | "all"): Promise<WorkflowResult<ConcernSummary[]>> {
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { ok: false, error: "unconfigured" };
  try {
    const patientResult = await supabase.from("patients").select("id, profile_id, display_label").eq("therapist_id", therapistId);
    if (patientResult.error) return { ok: false, error: "unavailable" };
    const patients = (patientResult.data ?? []) as Array<{ id: string; profile_id: string | null; display_label: string }>;
    if (!patients.length) return { ok: true, value: [] };
    let query = supabase.from("concerns").select("id, patient_id, session_id, original_text, review_status, therapist_response, reviewed_at, created_at")
      .in("patient_id", patients.map((patient) => patient.id)).order("created_at", { ascending: false }).limit(100);
    if (status !== "all") query = query.eq("review_status", status);
    const concernResult = await query;
    if (concernResult.error) return { ok: false, error: "unavailable" };
    const linkedProfiles = patients.flatMap((patient) => patient.profile_id ? [patient.profile_id] : []);
    const profileResult = linkedProfiles.length
      ? await supabase.from("profiles").select("id, display_name").in("id", linkedProfiles)
      : { data: [], error: null };
    if (profileResult.error) return { ok: false, error: "unavailable" };
    const names = new Map((profileResult.data ?? []).map((row: { id: string; display_name: string }) => [row.id, row.display_name]));
    const patientNames = new Map(patients.map((patient) => [patient.id, patient.profile_id ? (names.get(patient.profile_id) ?? patient.display_label) : patient.display_label]));
    return { ok: true, value: ((concernResult.data ?? []) as DatabaseConcern[]).map((row) => toConcern(row, patientNames.get(row.patient_id) ?? "Assigned patient")) };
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
    if (!patientData) return { ok: true, value: { patient: null, twinProfile: null, prescriptions: [], sessions: [], concerns: [] } };
    const patient = patientData as DatabasePatient;
    const [prescriptionResult, sessionResult, twinResult, concernResult] = await Promise.all([
      supabase.from("prescriptions").select("id, patient_id, exercise_id, status, constraints, patient_instructions, reference_motion_id, created_at, exercise:exercises(id, title, instructions, exercise_type, affected_side, camera_view, constraints, approved_at, created_at)").eq("patient_id", patient.id).eq("status", "active").order("created_at", { ascending: false }),
      supabase.from("sessions").select("id, patient_id, prescription_id, started_at, ended_at, completed_repetitions, target_met_repetitions, tracking_quality, stopped_by_patient, reported_discomfort, feedback_events, prescription_snapshot").eq("patient_id", patient.id).order("started_at", { ascending: false }).limit(50),
      supabase.from("digital_twins").select("proportions, calibrated_at, schema_version").eq("patient_id", patient.id).maybeSingle(),
      supabase.from("concerns").select("id, patient_id, session_id, original_text, review_status, therapist_response, reviewed_at, created_at").eq("patient_id", patient.id).order("created_at", { ascending: false }),
    ]);
    if (prescriptionResult.error || sessionResult.error || twinResult.error || concernResult.error) return { ok: false, error: "unavailable" };
    const prescriptions = ((prescriptionResult.data ?? []) as DatabasePrescription[]).map(toPrescription);
    const sessionRows = (sessionResult.data ?? []) as DatabaseSession[];
    const historyPrescriptionResult = sessionRows.length ? await supabase.from("prescriptions")
      .select("id, patient_id, exercise_id, status, constraints, patient_instructions, reference_motion_id, created_at, exercise:exercises(id, title, instructions, exercise_type, affected_side, camera_view, constraints, approved_at, created_at)")
      .in("id", [...new Set(sessionRows.map((row) => row.prescription_id))]) : { data: [], error: null };
    if (historyPrescriptionResult.error) return { ok: false, error: "unavailable" };
    const historyPrescriptionMap = new Map(((historyPrescriptionResult.data ?? []) as DatabasePrescription[]).map((item) => [item.id, item]));
    const repetitionResult = await readSessionRepetitions(supabase, sessionRows.map((row) => row.id));
    if (!repetitionResult.ok) return { ok: false, error: "unavailable" };
    return {
      ok: true,
      value: {
        patient: patientRecord(patient, patient.display_label, twinResult.data?.calibrated_at ?? null, prescriptions.length, (sessionResult.data ?? []).length),
        twinProfile: twinResult.data ? parseDigitalTwinProfile(patient.id, twinResult.data.proportions, twinResult.data.calibrated_at, twinResult.data.schema_version) : null,
        prescriptions,
        sessions: sessionRows.map((row) => toSession(row, patient.display_label, historyPrescriptionMap, repetitionResult.values.get(row.id))),
        concerns: ((concernResult.data ?? []) as DatabaseConcern[]).map((row) => toConcern(row, patient.display_label)),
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
  twinProfile: DigitalTwinProfile | null;
}>> {
  const supabase = await getServerSupabaseClient();
  if (!supabase) return { ok: false, error: "unconfigured" };

  try {
    const { data: patientData, error: patientError } = await supabase.from("patients").select("id").eq("profile_id", profileId).maybeSingle();
    if (patientError) return { ok: false, error: "unavailable" };
    if (!patientData) return { ok: false, error: "not-found" };
    const { data, error } = await supabase.from("prescriptions")
      .select("id, patient_id, exercise_id, approved_by, status, constraints, patient_instructions, reference_motion_id, created_at")
      .eq("id", prescriptionId).eq("patient_id", patientData.id).eq("status", "active").maybeSingle();
    if (error) return { ok: false, error: "unavailable" };
    if (!data) return { ok: false, error: "not-found" };
    const row = data as DatabasePrescription & { approved_by: string };
    const { data: exerciseData, error: exerciseError } = await supabase.from("exercises")
      .select("id, title, instructions, exercise_type, affected_side, camera_view, approved_at, created_at, constraints")
      .eq("id", row.exercise_id).maybeSingle();
    if (exerciseError) return { ok: false, error: "unavailable" };
    const exerciseRow = exerciseData as DatabaseExercise | null;
    const constraints = parseConstraints(row.constraints);
    if (!exerciseRow || !constraints || !exerciseRow.approved_at || exerciseRow.exercise_type !== "shoulder_abduction" || exerciseRow.camera_view !== "front") return { ok: false, error: "invalid" };
    if (!validateSupportedAbductionConstraints(constraints).ok) return { ok: false, error: "invalid" };
    let referenceMotion: ReferenceMotion | null = null;
    if (row.reference_motion_id) {
      const { data: motionData, error: motionError } = await supabase.from("reference_motions").select("id, exercise_id, frames, duration_ms, schema_version, created_at").eq("id", row.reference_motion_id).eq("exercise_id", row.exercise_id).maybeSingle();
      if (motionError) return { ok: false, error: "unavailable" };
      if (!motionData) return { ok: false, error: "invalid" };
      const validated = validateReferenceForExercise(normalizePersistedReference({ id: motionData.id, exerciseType: exerciseRow.exercise_type, affectedSide: exerciseRow.affected_side,
        frames: motionData.frames, durationMs: motionData.duration_ms, createdAt: motionData.created_at, schemaVersion: motionData.schema_version },
      ),
      exerciseRow.id, exerciseRow.affected_side, motionData.exercise_id);
      if (!validated.ok) return { ok: false, error: "invalid" };
      referenceMotion = validated.motion;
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
        twinProfile: twinData ? parseDigitalTwinProfile(patientData.id, twinData.proportions, twinData.calibrated_at, twinData.schema_version) : null,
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
      feedback_events: summary.feedbackEvents,
    },
    repetitions: summary.repetitions.map((rep) => ({
      session_id: summary.id,
      ordinal: rep.index,
      peak_angle_degrees: rep.peakAngleDegrees,
      duration_ms: rep.durationMs,
      started_at_ms: rep.startedAtMs,
      completed_at_ms: rep.completedAtMs,
      achieved_target: rep.achievedTarget,
      within_prescribed_limits: rep.withinPrescribedLimits,
      compensations: rep.compensations,
    })),
  };
}
