import { Router, IRouter } from "express";
import { eq, asc } from "drizzle-orm";
import { db, appointmentsTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/appointments", authMiddleware, async (req, res): Promise<void> => {
  const { contactId } = req.query as any;
  let query = db.select().from(appointmentsTable).orderBy(asc(appointmentsTable.date), asc(appointmentsTable.time));
  const rows = contactId
    ? await db.select().from(appointmentsTable).where(eq(appointmentsTable.contactId, parseInt(contactId, 10))).orderBy(asc(appointmentsTable.date), asc(appointmentsTable.time))
    : await query;
  res.json(rows);
});

router.post("/appointments", authMiddleware, async (req, res): Promise<void> => {
  const { title, description, date, time, contactId } = req.body;
  const userId = (req as any).user?.id;
  if (!title || !date || !time) {
    res.status(400).json({ error: "Título, data e hora são obrigatórios" });
    return;
  }
  const [row] = await db.insert(appointmentsTable).values({
    title, description: description || "", date, time,
    contactId: contactId ? parseInt(contactId, 10) : null,
    userId: userId || null,
    status: "pending",
  }).returning();
  res.status(201).json(row);
});

router.patch("/appointments/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const { title, description, date, time, status } = req.body;
  const updates: Record<string, any> = {};
  if (title !== undefined) updates.title = title;
  if (description !== undefined) updates.description = description;
  if (date !== undefined) updates.date = date;
  if (time !== undefined) updates.time = time;
  if (status !== undefined) updates.status = status;
  if (Object.keys(updates).length === 0) { res.status(400).json({ error: "Nada para atualizar" }); return; }
  const [row] = await db.update(appointmentsTable).set(updates).where(eq(appointmentsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Agendamento não encontrado" }); return; }
  res.json(row);
});

router.delete("/appointments/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  await db.delete(appointmentsTable).where(eq(appointmentsTable.id, id));
  res.sendStatus(204);
});

export default router;
