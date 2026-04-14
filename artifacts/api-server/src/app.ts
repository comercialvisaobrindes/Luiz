import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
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
        callback(null, true); // permissivo por padrão — restrinja quando necessário
      }
    },
    credentials: true,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

export default app;
