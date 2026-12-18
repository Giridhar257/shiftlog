import express from "express";
import { ObjectId } from "mongodb";
import { fileURLToPath } from "node:url";
import { createIncident, changeIncident, InputError } from "./domain.js";

export function createApp(incidents) {
  const app = express();
  app.use(express.json({ limit: "24kb" }));
  app.param("id", (req, res, next, value) => {
    if (!/^[a-f0-9]{24}$/i.test(value))
      return next(new InputError("Invalid incident ID."));
    req.incidentId = new ObjectId(value);
    next();
  });

  app.get("/api/incidents", async (req, res) => {
    res.json(
      await incidents
        .find({}, { projection: { timeline: 0 } })
        .sort({ updatedAt: -1 })
        .toArray(),
    );
  });
  app.post("/api/incidents", async (req, res) => {
    const doc = createIncident(req.body);
    const { insertedId } = await incidents.insertOne(doc);
    res.status(201).json({ ...doc, _id: insertedId });
  });
  async function load(req) {
    const doc = await incidents.findOne({ _id: req.incidentId });
    if (!doc) throw new InputError("Incident not found.", 404);
    return doc;
  }
  app.get("/api/incidents/:id", async (req, res) => res.json(await load(req)));
  app.post("/api/incidents/:id/events", async (req, res) => {
    const current = await load(req);
    const update = changeIncident(current, req.body);
    // Check the version again at write time because another request may have won the race.
    const updated = await incidents.findOneAndUpdate(
      { _id: current._id, version: current.version },
      update,
      { returnDocument: "after" },
    );
    if (!updated)
      throw new InputError(
        "This incident changed. Refresh it before trying again.",
        409,
      );
    res.json(updated);
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Unknown API route." }),
  );
  app.use(
    express.static(fileURLToPath(new URL("../client/dist/", import.meta.url))),
  );
  app.use((error, req, res, next) => {
    const status =
      error instanceof InputError
        ? error.status
        : error.status === 413
          ? 413
          : error.type === "entity.parse.failed"
            ? 400
            : 500;
    const message =
      error instanceof InputError
        ? error.message
        : {
            413: "Request too large.",
            400: "Invalid JSON.",
            500: "Database or server error. Try again.",
          }[status];
    if (status === 500) console.error("Request failed:", error.name);
    res.status(status).json({ error: message });
  });
  return app;
}
