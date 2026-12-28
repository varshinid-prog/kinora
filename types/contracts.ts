import { z } from "zod";

export const contractVersion = "1.0.0" as const;
export type UserRole = "therapist" | "patient";
export type ExerciseType = "shoulder_abduction" | "shoulder_flexion" | "elbow_flexion";
export type AffectedSide = "left" | "right" | "bilateral";
export type CameraView = "front" | "side";
export type MovementPhase = "rest" | "raising" | "target" | "lowering";
export type TrackingStatus = "ready" | "limited" | "lost";

/** Coordinates are normalised [0,1] image coordinates, origin top-left, before mirror presentation. */
export interface Landmark { name: string; x: number; y: number; z?: number; visibility: number; presence?: number }
/** timestampMs is monotonic session time; world coordinates are estimated and not clinical measurements. */
export interface PoseFrame { timestampMs: number; imageLandmarks: Landmark[]; worldLandmarks?: Landmark[]; mirroredForDisplay: boolean }
export interface TrackingAssessment { status: TrackingStatus; confidence: number; missingLandmarks: string[]; message?: string }
export interface CompensationRule { key: "torso_deviation" | "elbow_flexion" | "movement_limit" | "movement_speed"; enabled: boolean; thresholdDegrees?: number }
export interface ExerciseConstraints {
  targetMinDegrees: number; targetMaxDegrees: number; targetToleranceDegrees: number;
  prescribedMaxDegrees: number; maxTorsoDeviationDegrees: number; maxElbowFlexionDegrees: number;
  repetitions: number; sets: number; holdDurationMs: number; minSpeedDegreesPerSecond?: number;
  maxSpeedDegreesPerSecond?: number; rules: CompensationRule[];
}
export interface ExercisePrescription { id: string; patientId: string; exerciseType: ExerciseType; affectedSide: AffectedSide; cameraView: CameraView; constraints: ExerciseConstraints; approvedBy: string; approvedAt: string }
/** Motion timestamps are relative milliseconds; frame payload is pose data only, never camera pixels. */
export interface MotionFrame { timestampMs: number; landmarks: Landmark[]; confidence: number }
export interface ReferenceMotion { id: string; exerciseType: ExerciseType; affectedSide: AffectedSide; frames: MotionFrame[]; durationMs: number; createdAt: string; schemaVersion: typeof contractVersion }
export interface BodyProportions { shoulderWidthRatio: number; torsoLengthRatio: number; upperArmLengthRatio: number; forearmLengthRatio: number; sampleCount: number }
export interface DigitalTwinProfile { patientId: string; proportions: BodyProportions; calibratedAt: string; schemaVersion: typeof contractVersion }
export interface MovementMetrics { primaryAngleDegrees?: number; torsoDeviationDegrees?: number; elbowFlexionDegrees?: number; angularVelocityDegreesPerSecond?: number; phase: MovementPhase; tracking: TrackingAssessment }
export interface CompensationEvent { rule: CompensationRule["key"]; observedDegrees?: number; thresholdDegrees?: number; timestampMs: number; message: string }
export interface FeedbackEvent { kind: "guidance" | "tracking" | "limit" | "discomfort"; priority: "low" | "normal" | "high"; message: string; timestampMs: number }
export interface RepetitionResult { index: number; startedAtMs: number; completedAtMs: number; peakAngleDegrees: number; achievedTarget: boolean; withinPrescribedLimits: boolean; compensations: CompensationEvent[]; durationMs: number }
export interface PrescriptionHistorySnapshot { title: string; instructions: string; patientInstructions: string; exerciseType: ExerciseType; affectedSide: AffectedSide; cameraView: CameraView; constraints: ExerciseConstraints; referenceMotionId: string | null }
export interface SessionSummary { id: string; prescriptionId: string; patientId: string; startedAt: string; endedAt: string; completedRepetitions: number; targetMetRepetitions: number; repetitions: RepetitionResult[]; feedbackEvents: FeedbackEvent[]; trackingQuality: number; stoppedByPatient: boolean; reportedDiscomfort: boolean; prescriptionSnapshot?: PrescriptionHistorySnapshot }
export interface PatientConcern { id: string; patientId: string; sessionId?: string; originalText: string; createdAt: string; reviewStatus: "open" | "reviewed" }
export interface PatientProfile { id: string; displayName: string; therapistId: string; createdAt: string }
export type IntegrationErrorCode = "camera_permission_denied" | "camera_unavailable" | "model_load_failed" | "tracking_unavailable" | "invalid_motion" | "session_failed" | "calibration_failed" | "viewer_unavailable";
export interface MovementIntegrationError { code: IntegrationErrorCode; message: string; recoverable: boolean }
export interface MotionRecorderProps {
  exerciseType: ExerciseType;
  affectedSide: AffectedSide;
  onRecordingComplete: (referenceMotion: ReferenceMotion) => void;
  onError?: (error: MovementIntegrationError) => void;
}
export interface PatientCalibrationProps {
  patientId: string;
  onComplete: (profile: DigitalTwinProfile) => void | Promise<void>;
  onError?: (error: MovementIntegrationError) => void;
}
export interface DigitalTwinViewerProps {
  profile?: DigitalTwinProfile;
  motion?: ReferenceMotion;
  constraints?: ExerciseConstraints;
  playing?: boolean;
  onReady?: () => void;
  onPlaybackEnd?: () => void;
  onError?: (error: MovementIntegrationError) => void;
}
export interface LiveExerciseSessionProps {
  prescription: ExercisePrescription;
  referenceMotion?: ReferenceMotion;
  twinProfile?: DigitalTwinProfile;
  onFeedback?: (event: FeedbackEvent) => void;
  onSessionComplete: (summary: SessionSummary) => void;
  onError?: (error: MovementIntegrationError) => void;
}

export const bodyProportionsSchema = z.object({
  shoulderWidthRatio: z.number().finite().positive().max(2),
  torsoLengthRatio: z.number().finite().positive().max(2),
  upperArmLengthRatio: z.number().finite().positive().max(2),
  forearmLengthRatio: z.number().finite().positive().max(2),
  sampleCount: z.number().int().min(1).max(10_000),
}).strict();

export const digitalTwinProfileSchema = z.object({
  patientId: z.uuid(),
  proportions: bodyProportionsSchema,
  calibratedAt: z.iso.datetime(),
  schemaVersion: z.literal(contractVersion),
}).strict();

const landmarkSchema = z.object({ name: z.string().min(1), x: z.number().finite().min(0).max(1), y: z.number().finite().min(0).max(1), z: z.number().finite().optional(), visibility: z.number().min(0).max(1), presence: z.number().min(0).max(1).optional() });
export const motionFrameSchema = z.object({ timestampMs: z.number().nonnegative(), landmarks: z.array(landmarkSchema), confidence: z.number().min(0).max(1) });
export const exerciseConstraintsSchema = z.object({ targetMinDegrees: z.number().min(0).max(180), targetMaxDegrees: z.number().min(0).max(180), targetToleranceDegrees: z.number().min(0).max(45), prescribedMaxDegrees: z.number().min(0).max(180), maxTorsoDeviationDegrees: z.number().min(0).max(90), maxElbowFlexionDegrees: z.number().min(0).max(180), repetitions: z.number().int().positive().max(100), sets: z.number().int().positive().max(20), holdDurationMs: z.number().int().nonnegative(), minSpeedDegreesPerSecond: z.number().nonnegative().optional(), maxSpeedDegreesPerSecond: z.number().positive().optional(), rules: z.array(z.object({ key: z.enum(["torso_deviation", "elbow_flexion", "movement_limit", "movement_speed"]), enabled: z.boolean(), thresholdDegrees: z.number().nonnegative().optional() })) }).refine((v) => v.targetMinDegrees <= v.targetMaxDegrees && v.targetMaxDegrees <= v.prescribedMaxDegrees, "Target range must fit within the prescribed maximum");
export const prescriptionHistorySnapshotSchema = z.object({
  title: z.string().min(3).max(120), instructions: z.string().min(8).max(3000),
  patientInstructions: z.string().max(3000), exerciseType: z.enum(["shoulder_abduction", "shoulder_flexion", "elbow_flexion"]),
  affectedSide: z.enum(["left", "right", "bilateral"]), cameraView: z.enum(["front", "side"]),
  constraints: exerciseConstraintsSchema, referenceMotionId: z.uuid().nullable(),
}).strict();
