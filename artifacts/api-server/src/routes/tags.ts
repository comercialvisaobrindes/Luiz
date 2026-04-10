import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, tagsTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/tags", authMiddleware, async (_req, res): Promise<void> => {
  const tags = await db.select().from(tagsTable).orderBy(tagsTable.name);
  res.json(tags);
});

router.post("/tags", authMiddleware, async (req, res): Promise<void> => {
  const { name, color } = req.body;
  if (!name || !color) {
    res.status(400).json({ error: "Nome e cor são obrigatórios" });
    return;
  }
  const [tag] = await db.insert(tagsTable).values({ name, color }).returning();
  res.status(201).json(tag);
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
