import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/site/public-shell";
import { publicPageMetadata } from "@/lib/site/public-metadata";

export const metadata: Metadata = publicPageMetadata("/faq", "How Kinora works", "Answers about Kinora’s therapist-guided rehabilitation prototype, camera processing, movement estimates and account access.");

const answers = [
  ["What is Kinora?", "Kinora is a prototype workspace connecting a physiotherapist’s exercise prescription and pose-only reference with a patient’s guided movement session and the therapist’s review."],
  ["Does Kinora diagnose or decide whether an exercise is safe?", "No. A therapist controls the prescription. Movement estimates are experimental and view-dependent. Kinora does not diagnose, prescribe autonomously or determine medical safety. Stop if you feel discomfort and contact your clinician."],
  ["What does the camera send?", "Camera frames are processed in the browser for pose estimation. Kinora does not upload or store raw video. A therapist reference stores pose-only frames; a patient can choose to save relative calibration proportions and session measurements to the Kinora database."],
  ["Which movement is supported?", "The current end-to-end guided exercise is front-view shoulder abduction. Other movements and arbitrary camera views are not advertised as supported."],
  ["Is the digital twin a medical or anatomical model?", "No. It is a procedural visualisation sized from relative, camera-estimated proportions. It is not an anatomical reconstruction, verified body measurement or clinical assessment."],
  ["Who can create an account?", "Kinora is invite-only. Accounts and roles are provisioned by an administrator; there is no public registration or role selector."],
  ["What should I do if the camera or tracking fails?", "Check camera permission, framing, lighting and network access, then retry. Kinora pauses assessment when required landmarks are unreliable. You can continue to review the instructions without treating a missing estimate as a result."],
  ["How can I ask for help or request data changes?", "Use the contact route provided by your participating therapist or the Kinora project administrator. The prototype does not currently operate a public support inbox or self-service deletion flow; those arrangements need owner review before real patient use."],
];

export default function FaqPage() {
  return <PublicShell><main id="main-content" className="public-main faq-main"><p className="eyebrow">KINORA · QUESTIONS</p><h1>Clear answers for a careful prototype.</h1><p className="public-lede">Kinora supports a therapist-led workflow. It does not replace professional judgement or emergency care.</p><div className="faq-list">{answers.map(([question, answer]) => <details key={question}><summary>{question}</summary><div><p>{answer}</p>{question === "What does the camera send?" && <Link href="/privacy">Read the privacy draft</Link>}</div></details>)}</div><section className="faq-end"><h2>Before a movement session</h2><p>Follow the therapist’s instructions, stay within your prescribed range, and stop if you feel discomfort.</p><Link className="text-link" href="/terms">Read the prototype terms →</Link></section></main></PublicShell>;
}
