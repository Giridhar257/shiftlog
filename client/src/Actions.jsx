import React, { useState } from "react";
import { api } from "./api.js";
import { ErrorLine, values } from "./ui.jsx";
export default function Actions({ doc, saved }) {
  const [kind, setKind] = useState("update");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const names = {
    update: "Add update",
    handoff: "Hand off",
    resolve: "Resolve",
  };
  async function submit(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = values(form);
    setBusy(true);
    setError("");
    try {
      const next = await api("/" + doc._id + "/events", {
        ...data,
        kind,
        version: doc.version,
      });
      form.reset();
      saved(next);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel form">
      <h2>Manage incident</h2>
      <div className="tabs">
        {Object.entries(names).map(([k, name]) => (
          <button
            key={k}
            disabled={busy}
            aria-pressed={kind === k}
            onClick={() => {
              setKind(k);
              setError("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <form key={kind} onSubmit={submit}>
        <fieldset disabled={busy}>
          {kind === "handoff" && (
            <label>
              Incoming owner
              <input name="owner" required maxLength="60" />
            </label>
          )}
          <label>
            {
              {
                update: "Investigation note",
                handoff: "Next action",
                resolve: "Resolution note",
              }[kind]
            }
            <textarea name="note" required maxLength="1200" />
          </label>
          <ErrorLine message={error} />
          <button>{busy ? "Saving…" : names[kind]}</button>
        </fieldset>
      </form>
    </section>
  );
}
