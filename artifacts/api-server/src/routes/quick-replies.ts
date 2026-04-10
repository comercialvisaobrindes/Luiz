import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, quickRepliesTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/quick-replies", authMiddleware, async (_req, res): Promise<void> => {
  const replies = await db.select().from(quickRepliesTable).orderBy(quickRepliesTable.shortcut);
  res.json(replies);
});

router.post("/quick-replies", authMiddleware, async (req, res): Promise<void> => {
  const { shortcut, message } = req.body;
  if (!shortcut || !message) {
    res.status(400).json({ error: "Atalho e mensagem são obrigatórios" });
    return;
  }
  const [reply] = await db.insert(quickRepliesTable).values({ shortcut, message }).returning();
  res.status(201).json(reply);
});

router.patch("/quick-replies/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { shortcut, message } = req.body;

  const updates: Record<string, unknown> = {};
  if (shortcut) updates.shortcut = shortcut;
  if (message) updates.message = message;

  const [reply] = await db.update(quickRepliesTable).set(updates).where(eq(quickRepliesTable.id, id)).returning();
  if (!reply) {
    res.status(404).json({ error: "Resposta rápida não encontrada" });
    return;
  }
  res.json(reply);
});

router.delete("/quick-replies/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [deleted] = await db.delete(quickRepliesTable).where(eq(quickRepliesTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Resposta rápida não encontrada" });
    return;
  }
  res.sendStatus(204);
});

export default router;
