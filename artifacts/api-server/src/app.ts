import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import path from "path";
import { existsSync } from "fs";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
const ALLOWED_ORIGINS = [
  "http://localhost:22444",
  "http://localhost:3000",
  "https://visaobot.com.br",
  "https://www.visaobot.com.br",
  "https://app.visaobot.com.br",
  "https://api.visaobot.com.br",
  process.env.FRONTEND_URL,
].filter(Boolean) as string[];

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || ALLOWED_ORIGINS.some(o => origin === o) || origin.endsWith(".replit.dev") || origin.endsWith(".repl.co")) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

// In production, serve the CRM frontend static files.
// The CRM is built to artifacts/crm/dist/public before the API server starts.
// CWD can differ: workspace root in production, or artifacts/api-server in dev.
if (process.env.NODE_ENV === "production") {
  const possibleCrmDist = [
    path.resolve(process.cwd(), "artifacts/crm/dist/public"),  // CWD = workspace root (production)
    path.resolve(process.cwd(), "../crm/dist/public"),         // CWD = artifacts/api-server (dev pnpm)
  ];
  const crmDist = possibleCrmDist.find(p => existsSync(p));

  if (crmDist) {
    logger.info({ crmDist }, "Serving CRM static files");
    app.use(express.static(crmDist));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(crmDist, "index.html"));
    });
  } else {
    logger.warn({ tried: possibleCrmDist }, "CRM dist not found — frontend will not be served by API server");
  }
}

export default app;
