"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { searchSite, type SearchState } from "@/app/search/actions";

const initialState: SearchState = { query: "", results: [], error: null, searched: false };
function SearchButton() { const { pending } = useFormStatus(); return <button className="button button-primary" type="submit" disabled={pending}>{pending ? "Searching…" : "Search"}</button>; }

export function SearchInterface({ signedIn }: { signedIn: boolean }) {
  const [state, action] = useActionState(searchSite, initialState);
  return <><form className="search-form" action={action}><label htmlFor="site-query">Search Kinora</label><div><input id="site-query" name="q" type="search" minLength={2} maxLength={80} defaultValue={state.query} placeholder="Try “camera” or “exercise”"/><SearchButton/></div><small>Enter 2–80 characters. Private results are checked against your current account and database policies.</small></form>
    {state.error && <p role="alert" className="search-message">{state.error}</p>}
    {state.searched && !state.error && state.results.length === 0 && <p className="search-message" role="status">No results found for “{state.query}”.</p>}
    {state.searched && state.results.length > 0 && <section className="search-results" aria-labelledby="results-title"><h2 id="results-title">Results for “{state.query}”</h2>{state.results.map((result) => <Link className="search-result" key={`${result.title}|${result.href}`} href={result.href}><span><strong>{result.title}</strong><small>{result.detail}</small></span><span aria-hidden="true">→</span></Link>)}</section>}
    {!signedIn && <p className="search-hint"><Link href="/login">Sign in</Link> for results allowed for your therapist or patient role.</p>}
  </>;
}
