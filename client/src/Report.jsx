import React, { useState } from "react";
import { api } from "./api.js";
import { ErrorLine, values } from "./ui.jsx";
export default function Report({ open }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    const data = values(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      open((await api("", data))._id);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h1>Report incident</h1>
      <form className="panel form" onSubmit={submit}>
        <label>
          Incident title
          <input name="title" required maxLength="120" autoFocus />
        </label>
        <div className="pair">
          <label>
            Service
            <input name="service" required maxLength="80" />
          </label>
          <label>
            Severity
            <select name="severity" defaultValue="Medium">
              {["Low", "Medium", "High"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Current owner
          <input name="owner" required maxLength="60" />
        </label>
        <label>
          What happened?
          <textarea name="description" required maxLength="1200" />
        </label>
        <ErrorLine message={error} />
        <button disabled={busy}>Report incident</button>
      </form>
    </>
  );
}
