import { digitalTwinProfileSchema, type DigitalTwinProfile } from "@/types/contracts";

/** Validates persisted proportions at the platform/engine boundary without inventing a viewer contract. */
export function parseDigitalTwinProfile(patientId: string, proportions: unknown, calibratedAt: string, schemaVersion: string): DigitalTwinProfile | null {
  const parsed = digitalTwinProfileSchema.safeParse({ patientId, proportions, calibratedAt, schemaVersion });
  return parsed.success ? parsed.data : null;
}
