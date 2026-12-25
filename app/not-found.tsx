import Link from "next/link";
import { PublicShell } from "@/components/site/public-shell";
export default function NotFound() { return <PublicShell><main id="main-content" className="public-main not-found"><p className="eyebrow">KINORA · 404</p><h1>This page isn’t here.</h1><p className="public-lede">The address may be outdated, or the page may have moved.</p><Link className="button button-primary" href="/">Return to Kinora</Link></main></PublicShell>; }
