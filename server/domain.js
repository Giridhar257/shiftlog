export class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function field(body, key, max = 1200) {
  const value = body?.[key];
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new InputError(`${key} must contain 1–${max} characters.`);
  }
  return value.trim();
}

export function createIncident(body, at = new Date()) {
  const owner = field(body, "owner", 60);
  const severity = field(body, "severity", 10);
  if (!["High", "Medium", "Low"].includes(severity))
    throw new InputError("Choose a valid severity.");
  return {
    title: field(body, "title", 120),
    service: field(body, "service", 80),
    owner,
    severity,
    status: "Open",
    nextAction: "",
    version: 0,
    updatedAt: at,
    timeline: [
      { kind: "Reported", owner, note: field(body, "description"), at },
    ],
  };
}

export function changeIncident(current, body, at = new Date()) {
  if (!Number.isSafeInteger(body?.version) || body.version < 0)
    throw new InputError("A valid version is required.");
  if (body.version !== current.version)
    throw new InputError(
      "This incident changed. Refresh it before trying again.",
      409,
    );
  if (current.status === "Resolved")
    throw new InputError("Resolved incidents are read-only.", 409);
  const note = field(body, "note");
  const fields = { updatedAt: at };
  const event = { at, note, owner: current.owner };
  switch (body.kind) {
    case "update":
      event.kind = "Update";
      break;
    case "nextAction":
      fields.nextAction = note;
      event.kind = "Next action";
      break;
    case "handoff":
      fields.owner = field(body, "owner", 60);
      if (fields.owner.toLowerCase() === current.owner.toLowerCase())
        throw new InputError("Choose a different owner.");
      fields.nextAction = note;
      event.kind = "Handoff";
      event.to = fields.owner;
      break;
    case "resolve":
      fields.status = "Resolved";
      fields.nextAction = "";
      event.kind = "Resolved";
      break;
    default:
      throw new InputError("Unknown incident action.");
  }
  return { $set: fields, $inc: { version: 1 }, $push: { timeline: event } };
}
