import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { ScrollTools } from "./scroll-tools";

export function PublicShell({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <><a className="skip-link" href="#main-content">Skip to content</a><ScrollTools /><div className={`public-site ${className}`}><SiteHeader />{children}<SiteFooter /></div></>;
}
