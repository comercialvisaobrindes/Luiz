import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, chatbotsTable, chatbotStepsTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

async function getChatbotWithSteps(chatbotId: number) {
  const [chatbot] = await db.select().from(chatbotsTable).where(eq(chatbotsTable.id, chatbotId));
  if (!chatbot) return null;
  const steps = await db.select().from(chatbotStepsTable).where(eq(chatbotStepsTable.chatbotId, chatbotId)).orderBy(chatbotStepsTable.order);
  return { ...chatbot, steps };
}

router.get("/chatbots", authMiddleware, async (_req, res): Promise<void> => {
  const chatbots = await db.select().from(chatbotsTable).orderBy(chatbotsTable.name);
  const result = await Promise.all(chatbots.map((c) => getChatbotWithSteps(c.id)));
  res.json(result.filter(Boolean));
});

router.post("/chatbots", authMiddleware, async (req, res): Promise<void> => {
  const { name, isActive, queueId, triggerType, triggerKeyword, greetingMessage, steps = [] } = req.body;
  if (!name || !triggerType) {
    res.status(400).json({ error: "Nome e tipo de gatilho são obrigatórios" });
    return;
  }
  const [chatbot] = await db.insert(chatbotsTable).values({
    name,
    isActive: isActive !== undefined ? isActive : true,
    queueId: queueId || null,
    triggerType,
    triggerKeyword,
    greetingMessage,
  }).returning();

  if (steps.length > 0) {
    await db.insert(chatbotStepsTable).values(
      steps.map((s: { label: string; content: string; order: number }) => ({
        chatbotId: chatbot.id,
        label: s.label,
        content: s.content,
        order: s.order,
      }))
    );
  }

  const result = await getChatbotWithSteps(chatbot.id);
  res.status(201).json(result);
});

router.patch("/chatbots/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { name, isActive, queueId, triggerType, triggerKeyword, greetingMessage, steps } = req.body;

  const updates: Record<string, unknown> = {};
  if (name) updates.name = name;
  if (isActive !== undefined) updates.isActive = isActive;
  if (queueId !== undefined) updates.queueId = queueId;
  if (triggerType) updates.triggerType = triggerType;
  if (triggerKeyword !== undefined) updates.triggerKeyword = triggerKeyword;
  if (greetingMessage !== undefined) updates.greetingMessage = greetingMessage;

  if (Object.keys(updates).length > 0) {
    await db.update(chatbotsTable).set(updates).where(eq(chatbotsTable.id, id));
  }

  if (steps !== undefined) {
    await db.delete(chatbotStepsTable).where(eq(chatbotStepsTable.chatbotId, id));
    if (steps.length > 0) {
      await db.insert(chatbotStepsTable).values(
        steps.map((s: { label: string; content: string; order: number }) => ({
          chatbotId: id,
          label: s.label,
          content: s.content,
          order: s.order,
        }))
      );
    }
  }

  const result = await getChatbotWithSteps(id);
  if (!result) {
    res.status(404).json({ error: "Chatbot não encontrado" });
    return;
  }
  res.json(result);
});

router.delete("/chatbots/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [deleted] = await db.delete(chatbotsTable).where(eq(chatbotsTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Chatbot não encontrado" });
    return;
  }
  res.sendStatus(204);
});

export default router;
