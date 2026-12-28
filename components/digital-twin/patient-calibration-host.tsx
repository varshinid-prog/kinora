"use client";

import { savePatientCalibration } from "@/app/patient/actions";
import { PatientCalibration } from "./patient-calibration";

export function PatientCalibrationHost({ patientId }: { patientId: string }) {
  async function save(profile: Parameters<typeof savePatientCalibration>[0]) {
    const result = await savePatientCalibration(profile);
    if (!result.ok) throw new Error(result.message);
  }
  return <PatientCalibration patientId={patientId} onComplete={save} />;
}
