import { ObjectId } from "mongodb";
import { createIncident, changeIncident } from "./domain.js";
import { connect } from "./db.js";

const examples = [
  [
    "Payment authorizations timing out",
    "Payments API",
    "High",
    "Maya Rao",
    "Timeouts started after the latest release.",
    "handoff",
    "Compare gateway latency before and after the release.",
  ],
  [
    "Worker queue processing delayed",
    "Job workers",
    "Medium",
    "Arun Das",
    "Oldest queued job is twelve minutes old.",
    "update",
    "Workers are healthy. Checking queue throughput.",
  ],
  [
    "Image cache misses elevated",
    "Media CDN",
    "Low",
    "Leena Shah",
    "Cache miss rate increased during rollout.",
    "resolve",
    "Restored the previous cache policy and verified recovery.",
  ],
];
const { client, incidents } = await connect();
try {
  for (const [index, row] of examples.entries()) {
    const [title, service, severity, owner, description, kind, note] = row;
    const at = new Date(Date.now() - (index + 1) * 1800000);
    const doc = createIncident(
      { title, service, severity, owner, description },
      at,
    );
    const change = changeIncident(
      doc,
      { kind, note, owner: "Arun Das", version: 0 },
      new Date(at.getTime() + 600000),
    );
    Object.assign(doc, change.$set);
    doc.version += 1;
    doc.timeline.push(change.$push.timeline);
    await incidents.updateOne(
      { _id: new ObjectId("00000000000000000000000" + (index + 1)) },
      { $setOnInsert: doc },
      { upsert: true },
    );
  }
  console.log("Sample incidents ready.");
} finally {
  await client.close();
}
