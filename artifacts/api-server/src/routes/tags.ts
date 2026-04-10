import { Router, IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, tagsTable, ticketTagsTable, crmDealTagsTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/tags", authMiddleware, async (_req, res): Promise<void> => {
  const tags = await db.select().from(tagsTable).orderBy(tagsTable.name);

  const ticketCounts = await db
    .select({ tagId: ticketTagsTable.tagId, count: sql<number>`count(*)::int` })
    .from(ticketTagsTable)
    .groupBy(ticketTagsTable.tagId);

  const dealCounts = await db
    .select({ tagId: crmDealTagsTable.tagId, count: sql<number>`count(*)::int` })
    .from(crmDealTagsTable)
    .groupBy(crmDealTagsTable.tagId);

  const ticketMap = Object.fromEntries(ticketCounts.map(r => [r.tagId, r.count]));
  const dealMap = Object.fromEntries(dealCounts.map(r => [r.tagId, r.count]));

  const result = tags.map(tag => ({
    ...tag,
    ticketCount: ticketMap[tag.id] ?? 0,
    dealCount: dealMap[tag.id] ?? 0,
    totalCount: (ticketMap[tag.id] ?? 0) + (dealMap[tag.id] ?? 0),
  }));

  res.json(result);
});

router.post("/tags", authMiddleware, async (req, res): Promise<void> => {
  const { name, color } = req.body;
  if (!name || !color) {
    res.status(400).json({ error: "Nome e cor são obrigatórios" });
    return;
  }
  const existing = await db.select().from(tagsTable).where(eq(tagsTable.name, name.trim()));
  if (existing.length > 0) {
    res.status(409).json({ error: "Já existe uma tag com esse nome" });
    return;
  }
  const [tag] = await db.insert(tagsTable).values({ name: name.trim(), color }).returning();
  res.status(201).json(tag);
});

router.patch("/tags/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { name, color } = req.body;
  const updates: Record<string, unknown> = {};
  if (name) updates.name = name.trim();
  if (color) updates.color = color;
  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "Nenhum campo para atualizar" });
    return;
  }
  if (name) {
    const existing = await db
      .select()
      .from(tagsTable)
      .where(eq(tagsTable.name, name.trim()));
    if (existing.length > 0 && existing[0].id !== id) {
      res.status(409).json({ error: "Já existe uma tag com esse nome" });
      return;
    }
  }
  const [updated] = await db.update(tagsTable).set(updates).where(eq(tagsTable.id, id)).returning();
  if (!updated) {
    res.status(404).json({ error: "Tag não encontrada" });
    return;
  }
  res.json(updated);
});

router.delete("/tags/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [deleted] = await db.delete(tagsTable).where(eq(tagsTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Tag não encontrada" });
    return;
  }
  res.sendStatus(204);
});

export default router;
