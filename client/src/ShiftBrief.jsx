import React, { useState } from "react";
import { api } from "./api.js";
import { Badge, date, ErrorLine } from "./ui.jsx";

function incidentLink(id) {
  const link = new URL(window.location.href);
  link.hash = id;
  return link.href;
}

function MissingAction({ row, saved }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const note = new FormData(event.currentTarget).get("note");
    setBusy(true);
    setError("");
    try {
      saved(
        await api("/" + row._id + "/events", {
          version: row.version,
          kind: "nextAction",
          note,
        }),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="missing-action" onSubmit={submit}>
      <label>
        Next action missing
        <input
          name="note"
          required
          maxLength={1200}
          placeholder="What should the next engineer do?"
        />
      </label>
      <button disabled={busy} className="quiet">
        {busy ? "Saving…" : "Save next action"}
      </button>
      <ErrorLine message={error} />
    </form>
  );
}

export default function ShiftBrief({ rows, priority, saved }) {
  const [owner, setOwner] = useState("");
  const [feedback, setFeedback] = useState(null);
  const owners = [...new Set(rows.map((row) => row.owner))].sort();
  const list = rows
    .filter((row) => !owner || row.owner === owner)
    .sort(
      (a, b) =>
        priority[a.severity] - priority[b.severity] ||
        Date.parse(a.updatedAt) - Date.parse(b.updatedAt) ||
        a.title.localeCompare(b.title),
    );
  const text = [
    "Shift handoff · " + (owner || "All owners"),
    ...list.map((row) =>
      [
        row.severity + " · " + row.title,
        row.service + " | Owner: " + row.owner,
        "Last update: " + new Date(row.updatedAt).toISOString(),
        "Next action: " + (row.nextAction || "Missing"),
        incidentLink(row._id),
      ].join("\n"),
    ),
  ].join("\n\n");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFeedback({ text, copied: true });
    } catch {
      setFeedback({ text, copied: false });
    }
  }
  return (
    <section className="panel work-brief" aria-label="Shift handoff brief">
      <div className="brief-head">
        <h2>Shift handoff brief</h2>
        <label>
          Outgoing owner
          <select
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value);
              setFeedback(null);
            }}
          >
            <option value="">All owners</option>
            {owners.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <button onClick={copy} disabled={!list.length}>
          Copy brief
        </button>
      </div>
      {feedback?.text === text && (
        <div role="status">
          {feedback.copied ? (
            "Brief copied."
          ) : (
            <label>
              Select and copy the brief
              <textarea
                readOnly
                value={text}
                onFocus={(e) => e.target.select()}
              />
            </label>
          )}
        </div>
      )}
      {!list.length && <p>No open incidents to hand over.</p>}
      {list.map((row) => (
        <article key={row._id} className="brief-item">
          <div>
            <Badge value={row.severity} />{" "}
            <a href={incidentLink(row._id)}>{row.title}</a>
          </div>
          <small>
            {row.service} · {row.owner} · Updated {date(row.updatedAt)}
          </small>
          {row.nextAction ? (
            <p>
              <strong>Next action</strong> · {row.nextAction}
            </p>
          ) : (
            <MissingAction row={row} saved={saved} />
          )}
        </article>
      ))}
    </section>
  );
}
