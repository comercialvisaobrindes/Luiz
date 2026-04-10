import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, queuesTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/queues", authMiddleware, async (_req, res): Promise<void> => {
  const queues = await db.select().from(queuesTable).orderBy(queuesTable.name);
  res.json(queues);
});

router.post("/queues", authMiddleware, async (req, res): Promise<void> => {
  const { name, color, greetingMessage, outOfHoursMessage } = req.body;
  if (!name || !color) {
    res.status(400).json({ error: "Nome e cor são obrigatórios" });
    return;
  }
  const [queue] = await db.insert(queuesTable).values({ name, color, greetingMessage, outOfHoursMessage }).returning();
  res.status(201).json(queue);
});

router.patch("/queues/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { name, color, greetingMessage, outOfHoursMessage } = req.body;

  const updates: Record<string, unknown> = {};
  if (name) updates.name = name;
  if (color) updates.color = color;
  if (greetingMessage !== undefined) updates.greetingMessage = greetingMessage;
  if (outOfHoursMessage !== undefined) updates.outOfHoursMessage = outOfHoursMessage;

  const [queue] = await db.update(queuesTable).set(updates).where(eq(queuesTable.id, id)).returning();
  if (!queue) {
    res.status(404).json({ error: "Fila não encontrada" });
    return;
  }
  res.json(queue);
});

router.delete("/queues/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [deleted] = await db.delete(queuesTable).where(eq(queuesTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Fila não encontrada" });
    return;
  }
  res.sendStatus(204);
});

export default router;
