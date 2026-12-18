# ShiftLog

An on-call engineer finishing a shift needs to leave three things behind: the current state of the incident, what the team already tried, and the next action. ShiftLog keeps those together. A handoff transfers ownership and records the incoming engineer's next task in a timestamped timeline.

![Incident desk with open and resolved sample incidents](docs/incident-desk.png)

## Run locally

Use Node.js 22 or later, npm, and a running MongoDB instance. All commands run from the folder containing package.json. One npm install covers the client and server.

1. Open this folder in VS Code and open its integrated terminal.
2. In Windows PowerShell, run the commands below. In Git Bash or on macOS/Linux, use `cp .env.example .env` for the second command.

```powershell
npm ci
Copy-Item .env.example .env
```

3. Choose a database. For a local MongoDB Community Server, start the MongoDB service and keep the example URI. For Atlas, create a cluster and a database user, allow your current IP in Network Access, then copy the Node.js connection string into MONGODB_URI in .env. Replace its password placeholder with the URL-encoded database password. MONGODB_DB selects the database. Keep credentials in .env.
4. Load three sample incidents, build the frontend, and start the app.

```sh
npm run seed
npm run build
npm start
```

Open **http://127.0.0.1:4000**. Running the seed again preserves existing records. To start with an empty desk, skip the seed with a fresh database.

### Development mode

For live edits, stop npm start and run `npm run dev:server` and `npm run dev:client` in separate terminals. Open **http://127.0.0.1:5173**. Vite forwards API requests to port 4000. If you change the API port, also change the proxy in client/vite.config.js.

### Troubleshooting

| Symptom | Check |
|---|---|
| Node cannot find .env | Copy the example into the project root and check the filename extension. |
| Startup fails or tests time out | Check the local MongoDB service, or the Atlas URI, database credentials and IP access list. |
| API works but homepage returns 404 | Run npm run build from the project root before using npm start. |
| Incident changed message | Refresh the incident, read the latest timeline, and reapply an update if it is still relevant. |

## Features and demonstration

1. Open the incident desk. Click a summary card or severity label to filter the queue. Search by title, service or owner. **Needs review** shows open incidents whose last update was at least 60 minutes ago. Switch between day and night mode in the header.
2. Report an incident with a service, severity, current owner, and description.
3. Open the incident and add an investigation note.
4. Select **Hand off**, enter a different owner and an actionable next step. Refresh to see the persisted owner and complete history.
5. Resolve the incident with a resolution note. It moves to the Resolved filter, where the timeline is read-only.
6. Open a resolved incident to see how long each engineer owned it. The lifecycle bar measures elapsed time between recorded events. Measuring service downtime would require separate monitoring data.
7. Select **Prepare shift brief** and choose an outgoing owner. Open incidents appear in severity order, oldest update first within a severity. Save a missing next action or copy the brief for the next engineer. Copied links point to the current application address.

![Handoff showing current owner, next action and timeline](docs/handoff.png)

## Stack and design

React and Vite build the interface. Express on Node.js validates requests and uses the official MongoDB driver. Express also serves the built React app. Hash-based detail URLs reopen the same incident after a refresh.

Each incident is one MongoDB document with title, service, severity, owner, status, nextAction, updatedAt, version, and an embedded timeline. The desk fetches summaries without the timeline. The detail view loads the full document. Times are generated on the server and displayed in the browser's local time zone.

The client sends the version it read with every change. After validation, the server matches both the incident ID and version, then updates fields, increments the version and appends the event in a single database operation. If another engineer committed first, the older request receives HTTP 409. A failed handoff leaves the original owner and history intact.

## API

| Method and route | Request | Success |
|---|---|---|
| GET /api/incidents | None | 200, summaries sorted by last update |
| POST /api/incidents | title, service, severity, owner, description | 201, new incident |
| GET /api/incidents/:id | None | 200, incident with timeline |
| POST /api/incidents/:id/events | version, kind, note and incoming owner for a handoff | 200, updated incident |

Severity values: High, Medium, Low. Supported event kinds include `update`, `nextAction`, `handoff` and `resolve`. Example handoff body for a newly reported incident:

```json
{ "version": 0, "kind": "handoff", "owner": "Arun Das", "note": "Compare gateway latency before and after the release." }
```

Invalid fields or malformed IDs return 400, missing incidents return 404, and conflicting updates or edits to resolved incidents return 409. Error bodies contain an error message.

## Project structure

```text
shiftlog/
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx         Navigation, loading and retry
│       ├── Queue.jsx        Summary, search and filters
│       ├── Report.jsx       Report form
│       ├── Detail.jsx       Ownership, next action and timeline
│       ├── ShiftBrief.jsx   Outgoing shift brief and missing next actions
│       ├── Lifecycle.jsx    Time spent with each owner
│       ├── Actions.jsx      Update, handoff and resolution forms
│       ├── ui.jsx           Shared display and form helpers
│       ├── api.js           HTTP client
│       ├── daylight.css     Day and night themes
│       ├── handoff.css      Handoff and lifecycle layouts
│       └── style.css
├── server/
│   ├── index.js             Startup and shutdown
│   ├── app.js               HTTP routes and error responses
│   ├── domain.js            Field validation and transition rules
│   ├── db.js                Connection, collection and index
│   ├── seed.js              Repeatable demo fixtures
│   └── test/api.test.js     HTTP and database integration tests
├── docs/
│   ├── incident-desk.png
│   └── handoff.png
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

## Tests

Run `npm test` with MongoDB running and .env configured. The tests start an HTTP server on a free port, exercise real API calls, check persisted data, and remove their own uniquely named test collection. The configured database user needs permission to create and drop that collection.

Coverage includes the complete incident lifecycle, invalid fields/IDs, missing records, rejected handoffs with unchanged data, resolved incident immutability, and simultaneous handoffs where exactly one write succeeds. Use the demonstration steps above for an independent browser walkthrough.

## Scope and limitations

This is a local, single-team demonstration using sample incidents and free-text engineer names. The recorded owner is the assigned engineer, not an authenticated actor. Authentication and authorization would be necessary for a shared deployment. The queue loads all summaries, timelines grow within each incident document, and other browsers see changes on refresh. Pagination and a separate event collection would be sensible for larger datasets.

## AI development experience

Codex assisted with implementation and UI development. I used Frigga’s Code0 VS Code extension for the five source reviews below. I supplied the relevant source directly in the chat when Code0 could not read the repository.

### 1. Handoff validation

I asked Code0 to trace two invalid handoffs in `server/domain.js`: a note containing only spaces and a transfer from `Maya` to ` maya `. It identified the trimmed note check and the case-insensitive owner comparison. I ran **invalid handoffs preserve owner, version and history**. The test passed, confirming that both requests returned HTTP 400 and the stored incident matched its original state, including its owner, version and timeline.

### 2. Concurrent handoffs

Code0 initially identified the version increment but needed the Express route to verify the database filter. After I supplied the route from `server/app.js`, it traced the exact filter, `{ _id: current._id, version: current.version }`, used by `findOneAndUpdate`. I ran **only one competing handoff commits at the same version**. The test passed: one request succeeded, the other returned HTTP 409, and the saved document had version 1, the winning owner and one handoff event.

### 3. Shift brief filtering and clipboard output

I asked Code0 to trace `Queue.jsx` and `ShiftBrief.jsx`. It identified the open-status filter, owner selection and sort order, then distinguished copying the brief from saving a next action. I verified the output in the browser with three incidents. The copied brief contained the single open incident, **Worker queue processing delayed**, its owner and the next action I had saved. I reviewed the ordering rules in the source. My one-open-incident demo verified filtering and clipboard content.

### 4. Incident lifecycle and ownership periods

I asked Code0 how `Lifecycle.jsx` turns timestamped events into ownership periods. It traced how a report starts the first period, a handoff transfers ownership, and resolution closes the last period. I compared the chart for **Payment authorizations timing out** with its event timeline. The chart showed three periods: Maya Rao (10 min), Arun Das (24 min), and Giridhar (1 min). Arun's 10:56 PM investigation note fell inside his existing period. Giridhar's period ended at the 10:59 PM resolution event. The chart displayed 35 minutes from report to resolution.

### 5. Theme persistence after refresh

I asked Code0 how `main.jsx` restores the theme when the app reloads. It identified the `shiftlog-theme` local storage key and explained how the app reads the preference at startup and saves it when the selection changes. I tested both directions in the browser: after selecting Night and pressing Ctrl+R, the page stayed dark. After selecting Day and pressing Ctrl+R, it stayed light.
