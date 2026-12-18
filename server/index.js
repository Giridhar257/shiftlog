import { createApp } from "./app.js";
import { connect } from "./db.js";

try {
  const { client, incidents } = await connect();
  const port = Number(process.env.PORT || 4000);
  const server = createApp(incidents).listen(port, "127.0.0.1", () =>
    console.log(`ShiftLog API: http://127.0.0.1:${port}`),
  );
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => server.close(() => client.close()));
  }
} catch (error) {
  console.error(
    "Startup failed. Check .env and MongoDB availability.",
    error.name,
  );
  process.exitCode = 1;
}
