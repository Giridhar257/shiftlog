import React, { useState } from "react";
import Lifecycle from "./Lifecycle.jsx";
import Actions from "./Actions.jsx";
import { Badge, date } from "./ui.jsx";
export default function Detail({ doc, saved }) {
  const [exportState, setExportState] = useState("");
  const latest = doc.timeline.at(-1);
  const summary = [
    doc.title,
    `Service: ${doc.service} | Severity: ${doc.severity} | Status: ${doc.status}`,
    `Current owner: ${doc.owner}`,
    ...(doc.status === "Open"
      ? [`Next action: ${doc.nextAction || "Awaiting next action"}`]
      : []),
    ...(latest
      ? [
          `Latest event: ${latest.kind} · ${latest.owner}${latest.to ? " → " + latest.to : ""} · ${new Date(latest.at).toISOString()}`,
          latest.note,
        ]
      : []),
  ].join("\n");
  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summary);
      setExportState("Copied to clipboard.");
    } catch {
      setExportState("Select and copy the summary below.");
    }
  }
  return (
    <>
      <div className="pills">
        <Badge value={doc.severity} />
        <Badge value={doc.status} />
      </div>
      <h1>{doc.title}</h1>
      <p className="meta">
        {doc.service} <b>·</b> Current owner <strong>{doc.owner}</strong>
      </p>
      {doc.nextAction && (
        <section className="next">
          <strong>Next action for {doc.owner}</strong>
          <p>{doc.nextAction}</p>
        </section>
      )}
      <div className="export-bar">
        <button className="quiet" onClick={copySummary}>
          Copy shift summary
        </button>
        <span role="status">{exportState}</span>
        {exportState.startsWith("Select") && (
          <textarea
            aria-label="Shift summary"
            readOnly
            value={summary}
            onFocus={(e) => e.target.select()}
          />
        )}
      </div>
      <Lifecycle doc={doc} />
      <div className="columns">
        <section className="panel form">
          <h2>Incident timeline</h2>
          <ol>
            {[...doc.timeline].reverse().map((event, i) => (
              <li key={doc.timeline.length - i}>
                <small>{date(event.at)}</small>
                <strong>
                  {event.kind} · {event.owner}
                  {event.to && " → " + event.to}
                </strong>
                <p>{event.note}</p>
              </li>
            ))}
          </ol>
        </section>
        {doc.status === "Open" && <Actions doc={doc} saved={saved} />}
      </div>
    </>
  );
}
