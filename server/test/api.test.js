import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { MongoClient, ObjectId } from "mongodb";
import { createApp } from "../app.js";

const client = new MongoClient(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 5000,
});
// Each run owns one collection, including when two developers test at the same time.
const collection = client
  .db(process.env.MONGODB_DB || "shiftlog")
  .collection("test_" + new ObjectId());
const sample = {
  title: "Checkout delay",
  owner: "Maya",
  service: "Payments",
  severity: "High",
  description: "Some authorizations are slow.",
};
let server,
  base,
  connected = false;
before(async () => {
  await client.connect();
  connected = true;
  server = createApp(collection).listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/incidents";
});
after(async () => {
  try {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (connected) await collection.drop();
  } finally {
    await client.close();
  }
});
async function call(path, body) {
  const response = await fetch(
    base + path,
    body
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  return { status: response.status, data: await response.json() };
}
test("report, investigate, hand off, reload and resolve", async () => {
  const created = await call("", sample);
  assert.equal(created.status, 201);
  const path = "/" + created.data._id;
  const event = path + "/events";
  assert.equal(
    (
      await call(event, {
        version: 0,
        kind: "update",
        note: "Checking gateway metrics.",
      })
    ).status,
    200,
  );
  const handoff = await call(event, {
    version: 1,
    kind: "handoff",
    owner: "Arun",
    note: "Review gateway latency.",
  });
  assert.equal(handoff.status, 200);
  const saved = (await call(path)).data;
  assert.equal(saved.owner, "Arun");
  assert.equal(saved.nextAction, "Review gateway latency.");
  assert.deepEqual(
    saved.timeline.map((e) => e.kind),
    ["Reported", "Update", "Handoff"],
  );
  assert.equal(saved.timeline[2].owner, "Maya");
  assert.equal(saved.timeline[2].to, "Arun");
  const closed = await call(event, {
    version: 2,
    kind: "resolve",
    note: "Latency is back to normal.",
  });
  assert.equal(closed.data.status, "Resolved");
  assert.equal(closed.data.nextAction, "");
  assert.equal(
    (await call(event, { version: 3, kind: "update", note: "Late update" }))
      .status,
    409,
  );
  assert.ok(
    (await call("")).data.some(
      (i) => i._id === created.data._id && i.status === "Resolved",
    ),
  );
});
test("invalid reports and identifiers return useful HTTP errors", async () => {
  const count = await collection.countDocuments();
  for (const bad of [{ title: "  " }, { severity: "Urgent" }, { owner: 123 }]) {
    assert.equal((await call("", { ...sample, ...bad })).status, 400);
  }
  assert.equal(await collection.countDocuments(), count);
  assert.equal((await call("/bad")).status, 400);
  assert.equal((await call("/" + new ObjectId())).status, 404);
});
test("invalid handoffs preserve owner, version and history", async () => {
  const { data } = await call("", sample);
  for (const invalid of [
    { note: " ", owner: "Arun" },
    { note: "Check logs", owner: " maya " },
  ]) {
    assert.equal(
      (
        await call("/" + data._id + "/events", {
          version: 0,
          kind: "handoff",
          ...invalid,
        })
      ).status,
      400,
    );
  }
  assert.deepEqual((await call("/" + data._id)).data, data);
});
test("only one competing handoff commits at the same version", async () => {
  const { data } = await call("", sample);
  const results = await Promise.all(
    ["Arun", "Leena"].map((owner) =>
      call("/" + data._id + "/events", {
        kind: "handoff",
        owner,
        version: 0,
        note: "Check queue health.",
      }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  const saved = await collection.findOne({ _id: new ObjectId(data._id) });
  assert.equal(saved.version, 1);
  assert.equal(saved.timeline.length, 2);
  assert.equal(saved.owner, results.find((r) => r.status === 200).data.owner);
});
