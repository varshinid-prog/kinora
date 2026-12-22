import Link from "next/link";
import { PRODUCT_DESCRIPTION, PRODUCT_WORDMARK } from "@/lib/brand";

export default function Home() {
  return <main className="foundation">
    <header className="topbar"><Link className="brand" href="/" aria-label="Kinora home"><span className="brand-mark" aria-hidden="true">k</span><span>{PRODUCT_WORDMARK}</span></Link><span className="phase">PROJECT FOUNDATION <i /></span></header>
    <section className="intro" aria-labelledby="title">
      <p className="eyebrow">KINORA · PROJECT FOUNDATION</p>
      <h1 id="title">{PRODUCT_DESCRIPTION}</h1>
      <p className="lede">A physiotherapist-guided prototype for observing movement, applying individual constraints, and reviewing progress between visits.</p>
      <div className="foundation-note"><span className="note-line"/><p><strong>Shared foundation is ready to take shape.</strong><br/>The product workflows are not implemented yet. This screen is the project starting point, not a working clinical interface.</p></div>
      <Link className="primary-link" href="/login">Sign in to Kinora <span aria-hidden="true">→</span></Link>
    </section>
    <section className="principle" aria-label="Product principle"><span className="principle-index">01 / PRINCIPLE</span><blockquote>“Support the movement prescribed for this person.”</blockquote><p>Kinora is designed to assist physiotherapists. It does not diagnose, prescribe, or determine whether an exercise is medically safe.</p></section>
    <footer><span>KINORA · PROTOTYPE FOUNDATION</span><a href="/robots.txt">Privacy-minded by default <span aria-hidden="true">↗</span></a></footer>
  </main>;
}
