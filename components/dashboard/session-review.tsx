import type { SessionActivity } from "@/lib/services/workflows";

export function SessionReview({ session }: { session: SessionActivity }) {
  return <details className="session-review">
    <summary><span><strong>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(session.startedAt))}</strong><small>{session.completedRepetitions} completed · {session.targetMetRepetitions} met target{session.reportedDiscomfort ? " · discomfort reported" : ""}</small></span><span className="quiet-link">Review observations</span></summary>
    <p className="muted-copy">Client-reported movement observations. These are not independently verified clinical evidence.</p>
    {session.repetitions.length ? <div className="session-table-wrap"><table className="session-table"><caption>Completed repetitions</caption><thead><tr><th scope="col">Rep</th><th scope="col">Peak angle</th><th scope="col">Target</th><th scope="col">Prescribed limit</th><th scope="col">Observed flags</th></tr></thead><tbody>{session.repetitions.map((rep) => <tr key={rep.ordinal}><th scope="row">{rep.ordinal}</th><td>{rep.peakAngleDegrees.toFixed(1)}°</td><td>{rep.achievedTarget ? "Met" : "Not met"}</td><td>{rep.withinPrescribedLimits ? "Within" : "Exceeded"}</td><td>{rep.compensations.length ? rep.compensations.map((event) => event.message).join("; ") : "None recorded"}</td></tr>)}</tbody></table></div> : <p className="muted-copy">No complete repetitions were recorded in this session.</p>}
    {session.feedbackEvents.length > 0 && <div><h3>Session feedback</h3><ul className="session-feedback">{session.feedbackEvents.slice(0, 20).map((event, index) => <li key={`${event.timestampMs}:${event.kind}:${index}`}><span>{(event.timestampMs / 1000).toFixed(1)}s · {event.kind}</span>{event.message}</li>)}</ul>{session.feedbackEvents.length > 20 && <p className="muted-copy">Showing the first 20 of {session.feedbackEvents.length} events.</p>}</div>}
  </details>;
}
