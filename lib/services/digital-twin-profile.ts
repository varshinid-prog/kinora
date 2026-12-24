import { contractVersion, type DigitalTwinProfile } from "@/types/contracts";

const ratioKeys = ["shoulderWidthRatio", "torsoLengthRatio", "upperArmLengthRatio", "forearmLengthRatio"] as const;

/** Validates persisted proportions at the platform/engine boundary without inventing a viewer contract. */
export function parseDigitalTwinProfile(patientId: string, proportions: unknown, calibratedAt: string, schemaVersion: string): DigitalTwinProfile | null {
  if (!patientId || !proportions || typeof proportions !== "object" || Array.isArray(proportions)
    || schemaVersion !== contractVersion || !Number.isFinite(Date.parse(calibratedAt))) return null;
  const value = proportions as Record<string, unknown>;
  if (ratioKeys.some((key) => typeof value[key] !== "number" || !Number.isFinite(value[key]) || Number(value[key]) <= 0)
    || typeof value.sampleCount !== "number" || !Number.isSafeInteger(value.sampleCount) || value.sampleCount < 1) return null;
  return {
    patientId,
    proportions: {
      shoulderWidthRatio: value.shoulderWidthRatio as number,
      torsoLengthRatio: value.torsoLengthRatio as number,
      upperArmLengthRatio: value.upperArmLengthRatio as number,
      forearmLengthRatio: value.forearmLengthRatio as number,
      sampleCount: value.sampleCount as number,
    },
    calibratedAt,
    schemaVersion: contractVersion,
  };
}
