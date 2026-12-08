import { resolve } from "node:path";
import { config } from "dotenv";

let closePool: () => Promise<void> = async () => {};

async function start(): Promise<void> {
  config({ path: resolve(__dirname, "../../../.env") });

  if (process.env.NODE_ENV === "production" && !process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET must be configured in production.");
  }
  if (process.env.NODE_ENV === "production" && !process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be configured in production.");
  }

  const [{ initializeDatabase, pool }, { createApp }] = await Promise.all([
    import("./database/connection.js"),
    import("./app.js"),
  ]);
  const port = Number(process.env.PORT || 4000);
  closePool = async () => {
    await pool?.end();
  };
  await initializeDatabase();
  createApp().listen(port, () => {
    console.log(`Doctor booking API listening at http://localhost:${port}`);
    console.log(pool ? "Using PostgreSQL storage." : "Using in-memory storage.");
  });
}

start().catch(async (error: unknown) => {
  console.error("Failed to start the Doctor booking API:", error);
  await closePool();
  process.exitCode = 1;
});
