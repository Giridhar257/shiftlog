import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api } from "./api.js";
import "./style.css";

import Queue from "./Queue.jsx";
import Report from "./Report.jsx";
import Detail from "./Detail.jsx";
import { ErrorLine } from "./ui.jsx";
import "./daylight.css";
function App() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("shiftlog-theme") === "night"
        ? "night"
        : "day";
    } catch {
      return "day";
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("shiftlog-theme", theme);
    } catch {
      /* Storage is optional. */
    }
  }, [theme]);
  const [page, setPage] = useState(location.hash.slice(1));
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    function navigate() {
      setData(null);
      setError("");
      setPage(location.hash.slice(1));
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  useEffect(() => {
    if (page === "new") return;
    const controller = new AbortController();
    api(
      page ? "/" + encodeURIComponent(page) : "",
      undefined,
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [page, retry]);
  const open = (id) => {
    location.hash = id;
  };
  return (
    <>
      <header>
        <div>
          <a className="brand" href="#">
            <span aria-hidden="true">≋</span>ShiftLog
          </a>
          <i /> <span className="workspace-label">Operations workspace</span>
          <button
            className="theme-switch"
            onClick={() => setTheme(theme === "day" ? "night" : "day")}
            aria-label={
              theme === "day" ? "Switch to night mode" : "Switch to day mode"
            }
          >
            {theme === "day" ? "☾ Night" : "☀ Day"}
          </button>
        </div>
      </header>
      <main>
        {page && (
          <a className="back" href="#">
            ← Incident desk
          </a>
        )}
        {error ? (
          <>
            <ErrorLine message={error} />
            <button
              onClick={() => {
                setError("");
                setRetry(retry + 1);
              }}
            >
              Retry
            </button>
          </>
        ) : page === "new" ? (
          <Report open={open} />
        ) : data === null ? (
          <p role="status">Loading incidents…</p>
        ) : page ? (
          <Detail key={page} doc={data} saved={setData} />
        ) : (
          <Queue rows={data} open={open} />
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
