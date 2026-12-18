import React, { useEffect, useState } from "react";
import { Badge, date } from "./ui.jsx";

import ShiftBrief from "./ShiftBrief.jsx";
import "./handoff.css";

const priority = { High: 0, Medium: 1, Low: 2 };
const hour = 3600000;
const needsReview = (row, now) =>
  row.status === "Open" && now - Date.parse(row.updatedAt) >= hour;
const initialFilters = {
  query: "",
  owner: "",
  severity: "",
  view: "All",
  sort: "Recent",
};

function ageLabel(timestamp, now) {
  const minutes = Math.max(
    0,
    Math.floor((now - Date.parse(timestamp)) / 60000),
  );
  if (minutes < 1) return "Just updated";
  if (minutes < 60) return minutes + "m since update";
  return Math.floor(minutes / 60) + "h " + (minutes % 60) + "m since update";
}

export default function Queue({ rows, open }) {
  const [briefOpen, setBriefOpen] = useState(false);
  const [changes, setChanges] = useState({});
  rows = rows.map((row) =>
    changes[row._id]?.version > row.version ? changes[row._id] : row,
  );
  const [filters, setFilters] = useState(initialFilters);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const set = (key, value) =>
    setFilters((current) => ({ ...current, [key]: value }));
  const openRows = rows.filter((row) => row.status === "Open");
  const reviews = openRows.filter((row) => needsReview(row, now));
  const owners = [...new Set(rows.map((row) => row.owner))].sort();
  const shown = rows
    .filter((row) => {
      if (filters.view === "Needs review" && !needsReview(row, now))
        return false;
      if (
        ["Open", "Resolved"].includes(filters.view) &&
        row.status !== filters.view
      )
        return false;
      if (filters.owner && row.owner !== filters.owner) return false;
      if (filters.severity && row.severity !== filters.severity) return false;
      return [row.title, row.service, row.owner]
        .join(" ")
        .toLowerCase()
        .includes(filters.query.trim().toLowerCase());
    })
    .sort((a, b) => {
      const recent = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      if (filters.sort === "Oldest") return -recent;
      if (filters.sort === "Priority")
        return priority[a.severity] - priority[b.severity] || recent;
      return recent;
    });
  const metrics = [
    ["Open incidents", openRows.length, "active"],
    [
      "High priority open",
      openRows.filter((row) => row.severity === "High").length,
      "urgent",
    ],
    ["Needs review", reviews.length, "review"],
    ["Resolved", rows.length - openRows.length, "done"],
  ];
  return (
    <>
      <div className="heading desk-banner">
        <div className="desk-title">
          <h1>Incident desk</h1>
          <p>
            Shift overview <span aria-hidden="true">/</span> {rows.length} total
            incidents
          </p>
        </div>
        <div className="desk-actions">
          <button
            className="quiet"
            aria-expanded={briefOpen}
            onClick={() => setBriefOpen(!briefOpen)}
          >
            Prepare shift brief
          </button>
          <button onClick={() => open("new")}>+ Report incident</button>
        </div>
        <section
          className="severity-mix"
          aria-label="Open incident severity mix"
        >
          <h2>Open by severity</h2>
          <div className="distribution" aria-hidden="true">
            {Object.keys(priority).map((level) => {
              const count = openRows.filter(
                (row) => row.severity === level,
              ).length;
              return (
                count > 0 && (
                  <span
                    key={level}
                    className={"level-" + level}
                    style={{ flex: count }}
                  />
                )
              );
            })}
          </div>
          <div className="mix-legend">
            {Object.keys(priority).map((level) => (
              <button
                key={level}
                onClick={() =>
                  setFilters({
                    ...initialFilters,
                    view: "Open",
                    severity: level,
                  })
                }
                aria-label={
                  "Filter open " + level.toLowerCase() + " severity incidents"
                }
              >
                <i className={"level-" + level} />
                {level}{" "}
                <b>{openRows.filter((row) => row.severity === level).length}</b>
              </button>
            ))}
          </div>
        </section>
      </div>
      {briefOpen && (
        <ShiftBrief
          rows={openRows}
          priority={priority}
          saved={(doc) => setChanges((prev) => ({ ...prev, [doc._id]: doc }))}
        />
      )}
      <section className="stats" aria-label="Queue totals">
        {metrics.map(([label, count, tone]) => {
          const view = {
            active: "Open",
            urgent: "Open",
            review: "Needs review",
            done: "Resolved",
          }[tone];
          const severity = tone === "urgent" ? "High" : "";
          const selected =
            filters.view === view &&
            filters.severity === severity &&
            !filters.owner &&
            !filters.query;
          return (
            <button
              className={"metric " + tone}
              key={label}
              aria-pressed={selected}
              onClick={() => setFilters({ ...initialFilters, view, severity })}
            >
              <span>{label}</span>
              <strong>{count}</strong>
              <i aria-hidden="true">↗</i>
            </button>
          );
        })}
      </section>
      <section className="panel">
        <div className="queue-head">
          <h2>Incident queue</h2>
          <small aria-live="polite">
            {shown.length} of {rows.length} incidents
          </small>
        </div>
        <div className="tabs desk-tabs">
          {["All", "Open", "Needs review", "Resolved"].map((view) => (
            <button
              key={view}
              aria-pressed={filters.view === view}
              onClick={() => set("view", view)}
            >
              {view}
            </button>
          ))}
        </div>
        {filters.view === "Needs review" && (
          <p className="rule">
            Open incidents with no update for at least 60 minutes.
          </p>
        )}
        <div className="filters">
          <label>
            Search
            <input
              type="search"
              placeholder="Title, service or owner"
              value={filters.query}
              onChange={(e) => set("query", e.target.value)}
            />
          </label>
          <label>
            Owner
            <select
              aria-label="Owner"
              value={filters.owner}
              onChange={(e) => set("owner", e.target.value)}
            >
              <option value="">All owners</option>
              {owners.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label>
            Severity
            <select
              aria-label="Severity"
              value={filters.severity}
              onChange={(e) => set("severity", e.target.value)}
            >
              <option value="">All severities</option>
              {Object.keys(priority).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Sort by
            <select
              aria-label="Sort by"
              value={filters.sort}
              onChange={(e) => set("sort", e.target.value)}
            >
              <option value="Recent">Latest update</option>
              <option value="Oldest">Oldest update</option>
              <option value="Priority">Highest severity</option>
            </select>
          </label>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Incident / service",
                  "Severity",
                  "Owner",
                  "Status",
                  "Last update",
                ].map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row._id}>
                  <td>
                    <a href={"#" + row._id}>{row.title}</a>
                    <small>{row.service}</small>
                  </td>
                  <td>
                    <Badge value={row.severity} />
                  </td>
                  <td>{row.owner}</td>
                  <td>
                    <Badge value={row.status} />
                  </td>
                  <td>
                    {date(row.updatedAt)}
                    {row.status === "Open" && (
                      <small className={needsReview(row, now) ? "overdue" : ""}>
                        {ageLabel(row.updatedAt, now)}
                      </small>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!shown.length && (
          <div className="empty">
            {rows.length ? (
              <>
                No matching incidents.{" "}
                <button
                  className="quiet"
                  onClick={() => setFilters(initialFilters)}
                >
                  Reset filters
                </button>
              </>
            ) : (
              "Report an incident to start the queue."
            )}
          </div>
        )}
      </section>
    </>
  );
}
