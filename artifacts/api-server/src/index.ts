import app from "./app";
import { logger } from "./lib/logger";
import { db, usersTable } from "@workspace/db";
import { hashPassword } from "./lib/auth";
import { eq } from "drizzle-orm";
import { waManager } from "./lib/whatsapp-manager";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function ensureAdminUser() {
  try {
    const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, "admin@visaocrm.com.br"));
    if (!existing) {
      await db.insert(usersTable).values({
        name: "Administrador",
        email: "admin@visaocrm.com.br",
        passwordHash: hashPassword("admin123"),
        profile: "admin",
        status: "online",
      });
      logger.info("Admin user created automatically");
    } else {
      logger.info({ userId: existing.id }, "Admin user already exists");
    }
  } catch (err: any) {
    logger.error({ err: err?.message }, "Failed to ensure admin user - DB may not be ready");
  }
}

ensureAdminUser().then(() => {
  app.listen(port, (err) => {
    if (err) {
      logger.error({ err }, "Error listening on port");
      process.exit(1);
    }
    logger.info({ port }, "Server listening");
    // Restore active WhatsApp sessions after a short delay to let DB settle
    setTimeout(() => {
      waManager.restoreAllSessions().catch((e) => logger.error({ err: e }, "Failed to restore WA sessions"));
    }, 2000);
  });
});
