"use client";

import { useState } from "react";
import type { DigitalTwinProfile, ExerciseConstraints, ReferenceMotion } from "@/types/contracts";
import { DigitalTwinViewer } from "./digital-twin-viewer";

export function TwinPreview({ profile, motion, constraints, heading = "Proportional movement preview" }: {
  profile: DigitalTwinProfile | null;
  motion?: ReferenceMotion | null;
  constraints?: ExerciseConstraints;
  heading?: string;
}) {
  const [playing, setPlaying] = useState(false);
  return <section className="workspace-section">
    <div className="section-heading"><div><p className="eyebrow">PATIENT-SPECIFIC VISUAL AID</p><h2>{heading}</h2></div></div>
    {motion && <div className="session-save-controls"><button type="button" className="auth-submit" onClick={() => setPlaying((value) => !value)} disabled={!profile}>{playing ? "Pause reference preview" : "Play reference on model"}</button><span className="muted-copy">Pose-only reference timing is retained. Angles are capped by the current clinician target and prescribed maximum.</span></div>}
    <DigitalTwinViewer profile={profile ?? undefined} motion={motion ?? undefined} constraints={constraints} playing={playing} onPlaybackEnd={() => setPlaying(false)} />
    <p className="muted-copy">The model uses relative proportions from repeated camera samples. It is a simplified procedural visualisation, not an anatomical reconstruction or clinical measurement.</p>
  </section>;
}
