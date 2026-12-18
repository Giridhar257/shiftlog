import React, { useState, useEffect } from "react";
import { date } from "./ui.jsx";
const palette = ["#73e2c2", "#70b5ff", "#efc66c", "#c8a4ff", "#ff957d"];

function duration(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes === 0) return Math.floor(ms / 1000) + "s";
  if (minutes < 60) return minutes + " min";
  return Math.floor(minutes / 60) + "h " + (minutes % 60) + "m";
}

function ownershipPeriods(events, now) {
  const report = events.find((event) => event.kind === "Reported");
  if (!report) return [];
  const periods = [];
  let start = Date.parse(report.at);
  let owner = report.owner;
  for (const event of events) {
    if (event.kind !== "Handoff" && event.kind !== "Resolved") continue;
    const end = Math.max(start, Date.parse(event.at));
    periods.push({ owner, start, end });
    if (event.kind === "Resolved") return periods;
    start = end;
    owner = event.to;
  }
  periods.push({ owner, start, end: Math.max(start, now) });
  return periods;
}

export default function Lifecycle({ doc }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (doc.status === "Resolved") return;
    const timer = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(timer);
  }, [doc.status]);
  const periods = ownershipPeriods(doc.timeline, now);
  if (!periods.length) return null;
  const elapsed = periods.at(-1).end - periods[0].start;
  const owners = [...new Set(periods.map((p) => p.owner))];
  const color = (owner) => palette[owners.indexOf(owner) % palette.length];
  return (
    <section className="panel lifecycle" aria-label="Incident lifecycle">
      <div className="life-head">
        <h2>Incident lifecycle</h2>
        <span>
          {doc.status === "Resolved" ? "Reported to resolved" : "Open for"} ·{" "}
          <strong>{duration(elapsed)}</strong>
        </span>
      </div>
      <div className="life-bar" aria-hidden="true">
        {periods.map((p, i) => (
          <div
            key={i}
            style={{
              width: elapsed ? (100 * (p.end - p.start)) / elapsed + "%" : 0,
              background: color(p.owner),
            }}
          />
        ))}
      </div>
      <div className="life-key">
        {periods.map((p, i) => (
          <div key={i}>
            <strong>
              <i style={{ background: color(p.owner) }} />
              {p.owner}
            </strong>{" "}
            · {duration(p.end - p.start)}
            <small>
              {date(p.start)} →{" "}
              {doc.status === "Open" && i === periods.length - 1
                ? "Now"
                : date(p.end)}
            </small>
          </div>
        ))}
      </div>
    </section>
  );
}
