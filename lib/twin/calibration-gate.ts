import { digitalTwinProfileSchema, type DigitalTwinProfile } from "@/types/contracts";

export function patientCalibrationFor(value: unknown, patientId: string): DigitalTwinProfile | null {
  const profile = digitalTwinProfileSchema.safeParse(value);
  return profile.success && profile.data.patientId === patientId ? profile.data : null;
}
