import { Router, IRouter } from "express";
import { db, settingsTable } from "@workspace/db";
import { authMiddleware, adminMiddleware } from "../middlewares/auth";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/settings", authMiddleware, async (_req, res): Promise<void> => {
  let [settings] = await db.select().from(settingsTable);
  if (!settings) {
    const [created] = await db.insert(settingsTable).values({}).returning();
    settings = created;
  }
  res.json(settings);
});

router.patch("/settings", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const {
    companyName, timezone, language, allowSignup,
    maxUsers, maxConnections,
    chatbotEnabled, aiModel, openAiKey, geminiKey, aiPrompt,
    hoursCloseTickets, ignoreGroups,
    businessHoursEnabled, businessHours, absenceMessage,
  } = req.body;

  let [settings] = await db.select().from(settingsTable);
  if (!settings) {
    const [created] = await db.insert(settingsTable).values({}).returning();
    settings = created;
  }

  const updates: Record<string, unknown> = {};
  if (companyName     !== undefined) updates.companyName     = companyName;
  if (timezone        !== undefined) updates.timezone        = timezone;
  if (language        !== undefined) updates.language        = language;
  if (allowSignup     !== undefined) updates.allowSignup     = allowSignup;
  if (maxUsers        !== undefined) updates.maxUsers        = maxUsers;
  if (maxConnections  !== undefined) updates.maxConnections  = maxConnections;
  if (chatbotEnabled  !== undefined) updates.chatbotEnabled  = chatbotEnabled;
  if (aiModel         !== undefined) updates.aiModel         = aiModel;
  if (openAiKey       !== undefined) updates.openAiKey       = openAiKey;
  if (geminiKey       !== undefined) updates.geminiKey       = geminiKey;
  if (aiPrompt        !== undefined) updates.aiPrompt        = aiPrompt;
  if (hoursCloseTickets !== undefined) updates.hoursCloseTickets = hoursCloseTickets;
  if (ignoreGroups        !== undefined) updates.ignoreGroups        = ignoreGroups;
  if (businessHoursEnabled !== undefined) updates.businessHoursEnabled = businessHoursEnabled;
  if (businessHours       !== undefined) updates.businessHours        = businessHours;
  if (absenceMessage      !== undefined) updates.absenceMessage       = absenceMessage;

  if (Object.keys(updates).length === 0) {
    res.json(settings);
    return;
  }

  const [updated] = await db
    .update(settingsTable)
    .set(updates)
    .where(eq(settingsTable.id, settings.id))
    .returning();
  res.json(updated);
});

export default router;
