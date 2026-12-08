import cors from "cors";
import express from "express";
import { router } from "./routes";

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.WEB_ORIGIN || "http://localhost:5173" }));
  app.use(express.json({ limit: "16kb" }));
  app.get("/", (_req, res) => res.json({ status: "ok" }));
  app.use("/api", router);
  app.use((_req, res) => res.status(404).json({ error: "Route not found." }));
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error("Unhandled API error:", error);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  });
  return app;
}
