import type { SessionActivity } from "@/lib/services/workflows";
import { summarizeProgress } from "@/lib/services/analytics";

function percent(value: number | null): string {
  return value === null ? "Not recorded" : `${Math.round(value * 100)}%`;
}

export function ProgressAnalytics({ sessions, heading = "Progress observations" }: { sessions: SessionActivity[]; heading?: string }) {
  const groups = summarizeProgress(sessions);
  return <section className="workspace-section progress-section" aria-labelledby="progress-heading">
    <div className="section-heading"><div><p className="eyebrow">SESSION HISTORY</p><h2 id="progress-heading">{heading}</h2></div></div>
    <p className="muted-copy">Observed session data, grouped by prescription so different targets and sides stay separate. These measurements do not indicate recovery.</p>
    {!groups.length ? <p className="empty-inline" role="status">No saved sessions are available for progress review yet.</p> : groups.map((group) => <section className="progress-group" key={group.prescriptionId} aria-label={`${group.exerciseTitle} progress`}>
      <div className="progress-group-heading"><div><h3>{group.exerciseTitle}</h3><p>{group.affectedSide ? `${group.affectedSide} side` : "Side unavailable"}{group.exerciseType ? ` · ${group.exerciseType.replaceAll("_", " ")}` : ""}</p></div>
        <p className="progress-prescription">{group.targetMinDegrees !== null && group.targetMaxDegrees !== null ? `Target ${group.targetMinDegrees}–${group.targetMaxDegrees}°` : "Target unavailable"}{group.prescribedMaxDegrees !== null ? ` · maximum ${group.prescribedMaxDegrees}°` : ""}</p></div>
      <dl className="progress-metrics"><div><dt>Sessions</dt><dd>{group.sessions.length}</dd></div><div><dt>Completed reps</dt><dd>{group.completedRepetitions}</dd></div><div><dt>Target met</dt><dd>{group.targetAttainmentPercent === null ? "Not recorded" : `${group.targetMetRepetitions} / ${group.completedRepetitions} · ${group.targetAttainmentPercent}%`}</dd></div><div><dt>Mean observed peak</dt><dd>{group.meanPeakAngleDegrees === null ? "Not recorded" : `${group.meanPeakAngleDegrees.toFixed(1)}°`}</dd></div><div><dt>Tracking ready</dt><dd>{percent(group.meanTrackingQuality)}</dd></div><div><dt>Observed flags</dt><dd>{group.compensationCount}</dd></div></dl>
      <p className="muted-copy">Peak angles are the mean of saved completed repetitions. Session-level tracking quality is shown separately; the contract has no per-repetition confidence value.</p>
      <div className="trend-chart" role="group" aria-label={`Completed repetitions by session${group.prescribedRepetitionsTotal === null ? "" : `, out of ${group.prescribedRepetitionsTotal} prescribed`}`}>
        <p className="trend-chart-title">Completed repetitions by session <span>{group.prescribedRepetitionsTotal === null ? "(prescribed total unavailable)" : `(of ${group.prescribedRepetitionsTotal} prescribed)`}</span></p>
        {group.sessions.map((point) => {
          const width = group.prescribedRepetitionsTotal ? Math.min(100, Math.round((point.completedRepetitions / group.prescribedRepetitionsTotal) * 100)) : 0;
          const detail = `${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(point.startedAt))}: ${point.completedRepetitions} completed repetitions.`;
          return <div className="trend-point" key={`completed-${point.id}`} title={detail} aria-label={detail}><time dateTime={point.startedAt}>{new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(point.startedAt))}</time>
            <div className="trend-track" aria-hidden="true"><span style={{ width: `${width}%` }} /></div>
            <span className="trend-value">{group.prescribedRepetitionsTotal === null ? point.completedRepetitions : `${point.completedRepetitions} / ${group.prescribedRepetitionsTotal}`}</span>
            <span className="trend-detail">{detail}</span>
          </div>;
        })}
      </div>
      <div className="trend-chart" role="group" aria-label="Target attainment by session, percentage of completed repetitions">
        <p className="trend-chart-title">Target attainment by session <span>(% of completed repetitions)</span></p>
        {group.sessions.map((point) => <div className="trend-point" key={point.id} title={`${point.completedRepetitions} completed repetitions; ${point.targetMetRepetitions} met the stored target.`} aria-label={`${new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(point.startedAt))}: ${point.completedRepetitions} completed, ${point.targetMetRepetitions} met target.`}><time dateTime={point.startedAt}>{new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(point.startedAt))}</time>
          <div className="trend-track" aria-hidden="true"><span style={{ width: `${point.targetAttainmentPercent ?? 0}%` }} /></div>
          <span className="trend-value">{point.targetAttainmentPercent === null ? "No reps" : `${point.targetAttainmentPercent}%`}</span>
          <span className="trend-detail">{point.completedRepetitions} completed · {point.targetMetRepetitions} met · {point.meanPeakAngleDegrees === null ? "peak not recorded" : `mean peak ${point.meanPeakAngleDegrees.toFixed(1)}°`}</span>
        </div>)}
        <div className="trend-axis" aria-hidden="true"><span>0%</span><span>50%</span><span>100%</span></div>
      </div>
    </section>)}
  </section>;
}
