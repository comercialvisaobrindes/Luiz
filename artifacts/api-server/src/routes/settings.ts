import { Router, IRouter } from "express";
import { db, settingsTable } from "@workspace/db";
import { authMiddleware, adminMiddleware } from "../middlewares/auth";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/settings", authMiddleware, async (_req, res): Promise<void> => {
  const [settings] = await db.select().from(settingsTable);
  if (!settings) {
    // Create default settings
    const [created] = await db.insert(settingsTable).values({}).returning();
    res.json(created);
    return;
  }
  res.json(settings);
});

router.patch("/settings", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const { companyName, allowSignup, maxUsers, maxConnections, chatbotEnabled, openAiKey, hoursCloseTickets, ignoreGroups } = req.body;

  let [settings] = await db.select().from(settingsTable);
  if (!settings) {
    const [created] = await db.insert(settingsTable).values({}).returning();
    settings = created;
  }

  const updates: Record<string, unknown> = {};
  if (companyName !== undefined) updates.companyName = companyName;
  if (allowSignup !== undefined) updates.allowSignup = allowSignup;
  if (maxUsers !== undefined) updates.maxUsers = maxUsers;
  if (maxConnections !== undefined) updates.maxConnections = maxConnections;
  if (chatbotEnabled !== undefined) updates.chatbotEnabled = chatbotEnabled;
  if (openAiKey !== undefined) updates.openAiKey = openAiKey;
  if (hoursCloseTickets !== undefined) updates.hoursCloseTickets = hoursCloseTickets;
  if (ignoreGroups !== undefined) updates.ignoreGroups = ignoreGroups;

  const [updated] = await db.update(settingsTable).set(updates).where(eq(settingsTable.id, settings.id)).returning();
  res.json(updated);
});

export default router;
