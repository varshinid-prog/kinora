import type { Metadata } from "next";
import { PublicShell } from "@/components/site/public-shell";
import { CopySectionLink } from "@/components/site/copy-section-link";
import { publicPageMetadata } from "@/lib/site/public-metadata";

export const metadata: Metadata = publicPageMetadata("/terms", "Terms of use draft", "Prototype terms for authorised Kinora therapist and patient demonstrations, including camera and movement estimate limitations.");

export default function TermsPage() {
  return <PublicShell><main id="main-content" className="public-main legal-main"><p className="eyebrow">KINORA · TERMS</p><h1>Terms for a prototype.</h1><p className="legal-status">Prototype terms draft · Last updated 26 December 2026 · Owner and legal review required before real patient use.</p>
    <p className="public-lede">Use Kinora only through an account authorised for a fictional or otherwise approved demonstration.</p>
    <article className="legal-copy">
      <section id="purpose"><h2>Purpose and access <CopySectionLink sectionId="purpose"/></h2><p>Kinora is a therapist-guided software prototype for demonstrating exercise assignment, camera-based movement estimates and review. Access is limited to administrator-provisioned therapist and patient accounts. Keep credentials private, use only your authorised account, and do not attempt to view or change another person’s records.</p></section>
      <section id="device"><h2>Use, devices and camera <CopySectionLink sectionId="device"/></h2><p>You are responsible for using a supported browser, suitable device, stable placement and a clear exercise area. Camera features require permission and a secure browser context, including localhost for development. Kinora processes camera frames locally and does not store raw video, but saved pose references, calibration proportions and session measurements may be stored.</p></section>
      <section id="movement-limits"><h2>Movement guidance limits <CopySectionLink sectionId="movement-limits"/></h2><p>A clinician controls prescriptions and movement constraints. Kinora’s camera estimates are view-dependent and can be inaccurate or unavailable. The product does not diagnose, prescribe autonomously, determine whether activity is safe, replace professional medical advice or monitor emergencies. Follow your clinician’s instructions. Stop if you feel discomfort and contact your clinician; do not use Kinora for urgent help.</p></section>
      <section id="availability"><h2>Availability and ownership <CopySectionLink sectionId="availability"/></h2><p>This prototype may be changed or unavailable, and its results are not guaranteed. Kinora’s software and brand remain with their respective rights holders. You may not misuse the service, interfere with access controls or submit information you are not authorised to provide.</p></section>
      <section id="privacy-terms"><h2>Privacy and unresolved terms <CopySectionLink sectionId="privacy-terms"/></h2><p>Information handling is described in the <a href="/privacy">privacy draft</a>. No legal entity, jurisdiction, commercial service level or public support contact has been established here. These terms require owner and qualified legal review and are not a binding commercial agreement.</p></section>
    </article></main></PublicShell>;
}
