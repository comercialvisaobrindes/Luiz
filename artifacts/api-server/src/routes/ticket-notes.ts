import { Router, IRouter } from "express";
import { eq, asc } from "drizzle-orm";
import { db, ticketNotesTable, usersTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/tickets/:ticketId/notes", authMiddleware, async (req, res): Promise<void> => {
  const ticketId = parseInt(req.params.ticketId, 10);
  const notes = await db.select().from(ticketNotesTable).where(eq(ticketNotesTable.ticketId, ticketId)).orderBy(asc(ticketNotesTable.createdAt));
  const enriched = await Promise.all(notes.map(async (n) => {
    if (!n.userId) return { ...n, user: null };
    const [user] = await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(eq(usersTable.id, n.userId));
    return { ...n, user: user || null };
  }));
  res.json(enriched);
});

router.post("/tickets/:ticketId/notes", authMiddleware, async (req, res): Promise<void> => {
  const ticketId = parseInt(req.params.ticketId, 10);
  const userId = (req as any).user?.id;
  const { body } = req.body;
  if (!body?.trim()) { res.status(400).json({ error: "Conteúdo da nota é obrigatório" }); return; }
  const [note] = await db.insert(ticketNotesTable).values({ ticketId, userId: userId || null, body: body.trim() }).returning();
  let user = null;
  if (userId) {
    const [u] = await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(eq(usersTable.id, userId));
    user = u || null;
  }
  res.status(201).json({ ...note, user });
});

router.delete("/tickets/:ticketId/notes/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  await db.delete(ticketNotesTable).where(eq(ticketNotesTable.id, id));
  res.sendStatus(204);
});

export default router;
