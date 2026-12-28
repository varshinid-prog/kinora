import { digitalTwinProfileSchema, type DigitalTwinProfile } from "@/types/contracts";
import { z } from "zod";

/** PostgREST serializes timestamptz values with an explicit offset (usually +00:00).
 * The shared client contract uses canonical UTC ISO strings, so normalize at this DB boundary. */
export function normalizePersistedTimestamp(value: string): string | null {
  if (!z.iso.datetime({ offset: true }).safeParse(value).success) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Validates persisted proportions at the platform/engine boundary without inventing a viewer contract. */
export function parseDigitalTwinProfile(patientId: string, proportions: unknown, calibratedAt: string, schemaVersion: string): DigitalTwinProfile | null {
  const normalizedCalibratedAt = normalizePersistedTimestamp(calibratedAt);
  if (!normalizedCalibratedAt) return null;
  const parsed = digitalTwinProfileSchema.safeParse({ patientId, proportions, calibratedAt: normalizedCalibratedAt, schemaVersion });
  return parsed.success ? parsed.data : null;
}
