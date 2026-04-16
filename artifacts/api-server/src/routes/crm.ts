import { Router, IRouter } from "express";
import { eq, asc, desc, isNotNull } from "drizzle-orm";
import { db, crmColumnsTable, crmDealsTable, crmDealTagsTable, crmDealActivitiesTable, tagsTable, usersTable, appointmentsTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const CRM_TYPE_LABELS: Record<string, string> = {
  lembrete: "Lembrete", reuniao: "Reunião", ligacao: "Ligação", email: "Email", tarefa: "Tarefa",
};

function activityToAppointmentData(act: { id: number; type: string; subject: string; scheduledAt: Date | null; duration: string; assignedUserId: number | null; completedAt: Date | null }, deal: { contactName: string; contactId: number | null }) {
  const typeLabel = CRM_TYPE_LABELS[act.type] || act.type;
  const title = act.subject ? `${typeLabel}: ${act.subject}` : typeLabel;
  const description = `[CRM] ${deal.contactName}${act.duration ? ` · ${act.duration}` : ""}`;
  let date: string;
  let time: string;
  if (act.scheduledAt) {
    const dt = act.scheduledAt;
    date = dt.toISOString().split("T")[0];
    time = dt.toTimeString().slice(0, 5);
  } else {
    date = new Date().toISOString().split("T")[0];
    time = "00:00";
  }
  const status = act.completedAt ? "done" : "pending";
  return { title, description, date, time, status, userId: act.assignedUserId, contactId: deal.contactId, crmActivityId: act.id };
}

async function isAdmin(userId: number): Promise<boolean> {
  const [u] = await db.select({ profile: usersTable.profile }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  return u?.profile === "admin";
}

const router: IRouter = Router();

const DEFAULT_COLUMNS = [
  { title: "Lead Novo", color: "#a855f7", position: 0 },
  { title: "Qualificado", color: "#22c55e", position: 1 },
  { title: "Proposta", color: "#3b82f6", position: 2 },
  { title: "Negociação", color: "#f59e0b", position: 3 },
  { title: "Fechado", color: "#22c55e", position: 4 },
];

async function ensureDefaultColumns() {
  const existing = await db.select().from(crmColumnsTable);
  if (existing.length === 0) {
    await db.insert(crmColumnsTable).values(DEFAULT_COLUMNS);
  }
}

async function getDealWithTags(dealId: number) {
  const [deal] = await db.select().from(crmDealsTable).where(eq(crmDealsTable.id, dealId));
  if (!deal) return null;
  const tagRows = await db.select().from(crmDealTagsTable).where(eq(crmDealTagsTable.dealId, dealId));
  return { ...deal, tagIds: tagRows.map(r => r.tagId), value: Number(deal.value) };
}

// GET /crm/columns – list all columns with their deals
router.get("/crm/columns", authMiddleware, async (_req, res): Promise<void> => {
  await ensureDefaultColumns();
  const columns = await db.select().from(crmColumnsTable).orderBy(asc(crmColumnsTable.position));
  const deals = await db.select().from(crmDealsTable).orderBy(asc(crmDealsTable.position));
  const dealTags = await db.select().from(crmDealTagsTable);

  const colsWithDeals = columns.map(col => ({
    ...col,
    deals: deals
      .filter(d => d.columnId === col.id)
      .map(d => ({
        ...d,
        value: Number(d.value),
        tagIds: dealTags.filter(t => t.dealId === d.id).map(t => t.tagId),
      })),
  }));

  res.json(colsWithDeals);
});

// POST /crm/columns
router.post("/crm/columns", authMiddleware, async (req, res): Promise<void> => {
  const { title, color } = req.body;
  if (!title) { res.status(400).json({ error: "Título é obrigatório" }); return; }
  const existing = await db.select().from(crmColumnsTable).orderBy(desc(crmColumnsTable.position)).limit(1);
  const position = existing.length > 0 ? existing[0].position + 1 : 0;
  const [col] = await db.insert(crmColumnsTable).values({ title, color: color || "#a855f7", position }).returning();
  res.status(201).json({ ...col, deals: [] });
});

// PATCH /crm/columns/:id
router.patch("/crm/columns/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const { title, color, position } = req.body;
  const updates: Record<string, unknown> = {};
  if (title !== undefined) updates.title = title;
  if (color !== undefined) updates.color = color;
  if (position !== undefined) updates.position = position;
  const [col] = await db.update(crmColumnsTable).set(updates).where(eq(crmColumnsTable.id, id)).returning();
  if (!col) { res.status(404).json({ error: "Coluna não encontrada" }); return; }
  res.json(col);
});

// DELETE /crm/columns/:id
router.delete("/crm/columns/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  await db.delete(crmDealsTable).where(eq(crmDealsTable.columnId, id));
  const [deleted] = await db.delete(crmColumnsTable).where(eq(crmColumnsTable.id, id)).returning();
  if (!deleted) { res.status(404).json({ error: "Coluna não encontrada" }); return; }
  res.sendStatus(204);
});

// POST /crm/deals
router.post("/crm/deals", authMiddleware, async (req, res): Promise<void> => {
  const { contactName, phone, email, value, origin, notes, columnId, tagIds = [], contactId } = req.body;
  if (!contactName || !columnId) {
    res.status(400).json({ error: "contactName e columnId são obrigatórios" });
    return;
  }
  const existing = await db.select().from(crmDealsTable)
    .where(eq(crmDealsTable.columnId, columnId))
    .orderBy(desc(crmDealsTable.position))
    .limit(1);
  const position = existing.length > 0 ? existing[0].position + 1 : 0;

  const [deal] = await db.insert(crmDealsTable).values({
    contactName,
    phone: phone || "",
    email: email || "",
    value: String(value || 0),
    origin: origin || "Manual",
    notes: notes || "",
    columnId,
    contactId: contactId || null,
    position,
  }).returning();

  if (tagIds.length > 0) {
    await db.insert(crmDealTagsTable).values(tagIds.map((tid: number) => ({ dealId: deal.id, tagId: tid })));
  }

  const result = await getDealWithTags(deal.id);
  res.status(201).json(result);
});

// PATCH /crm/deals/:id
router.patch("/crm/deals/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const { contactName, phone, email, value, origin, notes, columnId, position, tagIds } = req.body;
  const updates: Record<string, unknown> = {};
  if (contactName !== undefined) updates.contactName = contactName;
  if (phone !== undefined) updates.phone = phone;
  if (email !== undefined) updates.email = email;
  if (value !== undefined) updates.value = String(value);
  if (origin !== undefined) updates.origin = origin;
  if (notes !== undefined) updates.notes = notes;
  if (columnId !== undefined) updates.columnId = columnId;
  if (position !== undefined) updates.position = position;

  if (Object.keys(updates).length > 0) {
    await db.update(crmDealsTable).set(updates).where(eq(crmDealsTable.id, id));
  }

  if (tagIds !== undefined) {
    await db.delete(crmDealTagsTable).where(eq(crmDealTagsTable.dealId, id));
    if (tagIds.length > 0) {
      await db.insert(crmDealTagsTable).values(tagIds.map((tid: number) => ({ dealId: id, tagId: tid })));
    }
  }

  const result = await getDealWithTags(id);
  if (!result) { res.status(404).json({ error: "Negócio não encontrado" }); return; }
  res.json(result);
});

// DELETE /crm/deals/:id
router.delete("/crm/deals/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  await db.delete(crmDealTagsTable).where(eq(crmDealTagsTable.dealId, id));
  await db.delete(crmDealActivitiesTable).where(eq(crmDealActivitiesTable.dealId, id));
  const [deleted] = await db.delete(crmDealsTable).where(eq(crmDealsTable.id, id)).returning();
  if (!deleted) { res.status(404).json({ error: "Negócio não encontrado" }); return; }
  res.sendStatus(204);
});

// ── Deal Activities ────────────────────────────────────────────────────────────

// GET /crm/deals/:id/activities
router.get("/crm/deals/:id/activities", authMiddleware, async (req, res): Promise<void> => {
  const dealId = parseInt(req.params.id, 10);
  const activities = await db.select().from(crmDealActivitiesTable)
    .where(eq(crmDealActivitiesTable.dealId, dealId))
    .orderBy(desc(crmDealActivitiesTable.createdAt));
  res.json(activities);
});

// GET /crm/activities/scheduled — activities with scheduledAt for current user (for Agenda)
router.get("/crm/activities/scheduled", authMiddleware, async (req, res): Promise<void> => {
  const userId = (req as any).userId;
  const admin = await isAdmin(userId);
  const targetUserId = req.query.userId ? parseInt(req.query.userId as string, 10) : null;
  let rows;
  if (admin && targetUserId) {
    rows = await db.select().from(crmDealActivitiesTable)
      .where(eq(crmDealActivitiesTable.assignedUserId, targetUserId))
      .orderBy(asc(crmDealActivitiesTable.scheduledAt));
  } else if (admin && !targetUserId) {
    rows = await db.select().from(crmDealActivitiesTable)
      .where(isNotNull(crmDealActivitiesTable.scheduledAt))
      .orderBy(asc(crmDealActivitiesTable.scheduledAt));
  } else {
    rows = await db.select().from(crmDealActivitiesTable)
      .where(eq(crmDealActivitiesTable.assignedUserId, userId))
      .orderBy(asc(crmDealActivitiesTable.scheduledAt));
  }
  res.json(rows);
});

// POST /crm/deals/:id/activities
router.post("/crm/deals/:id/activities", authMiddleware, async (req, res): Promise<void> => {
  const dealId = parseInt(req.params.id, 10);
  const currentUserId = (req as any).userId;
  const { type, subject, assignedTo, scheduledAt, duration, assignedUserId } = req.body;
  if (!type) { res.status(400).json({ error: "Tipo é obrigatório" }); return; }
  const admin = await isAdmin(currentUserId);
  const resolvedUserId: number | null = admin
    ? (assignedUserId ? Number(assignedUserId) : null)
    : currentUserId;
  let resolvedName = assignedTo || "";
  if (resolvedUserId && !resolvedName) {
    const [u] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, resolvedUserId)).limit(1);
    resolvedName = u?.name || "";
  }
  const [activity] = await db.insert(crmDealActivitiesTable).values({
    dealId,
    type,
    subject: subject || "",
    assignedTo: resolvedName,
    assignedUserId: resolvedUserId,
    scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
    duration: duration || "",
  }).returning();

  // Auto-create Agenda appointment for the assigned user
  if (resolvedUserId) {
    const [deal] = await db.select({ contactName: crmDealsTable.contactName, contactId: crmDealsTable.contactId }).from(crmDealsTable).where(eq(crmDealsTable.id, dealId));
    if (deal) {
      const apptData = activityToAppointmentData({ ...activity, scheduledAt: activity.scheduledAt ? new Date(activity.scheduledAt as any) : null, completedAt: null }, deal);
      await db.insert(appointmentsTable).values(apptData).onConflictDoNothing();
    }
  }

  res.status(201).json(activity);
});

// PATCH /crm/activities/:id — mark complete / edit
router.patch("/crm/activities/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const currentUserId = (req as any).userId;
  const { type, subject, assignedTo, assignedUserId, scheduledAt, duration, completedAt } = req.body;
  const admin = await isAdmin(currentUserId);
  const updates: Record<string, unknown> = {};
  if (type !== undefined) updates.type = type;
  if (subject !== undefined) updates.subject = subject;
  if (scheduledAt !== undefined) updates.scheduledAt = scheduledAt ? new Date(scheduledAt) : null;
  if (duration !== undefined) updates.duration = duration;
  if (completedAt !== undefined) updates.completedAt = completedAt ? new Date(completedAt) : null;
  if (assignedUserId !== undefined) {
    const resolvedUserId = admin ? (assignedUserId ? Number(assignedUserId) : null) : currentUserId;
    updates.assignedUserId = resolvedUserId;
    if (assignedTo !== undefined) {
      updates.assignedTo = assignedTo;
    } else if (resolvedUserId) {
      const [u] = await db.select({ name: usersTable.name }).from(usersTable).where(eq(usersTable.id, resolvedUserId)).limit(1);
      updates.assignedTo = u?.name || "";
    }
  } else if (assignedTo !== undefined) {
    updates.assignedTo = assignedTo;
  }
  const [updated] = await db.update(crmDealActivitiesTable).set(updates).where(eq(crmDealActivitiesTable.id, id)).returning();
  if (!updated) { res.status(404).json({ error: "Atividade não encontrada" }); return; }

  // Sync linked appointment
  try {
    const [deal] = await db.select({ contactName: crmDealsTable.contactName, contactId: crmDealsTable.contactId }).from(crmDealsTable).where(eq(crmDealsTable.id, updated.dealId));
    if (deal) {
      const apptData = activityToAppointmentData({ ...updated, scheduledAt: updated.scheduledAt ? new Date(updated.scheduledAt as any) : null, completedAt: updated.completedAt ? new Date(updated.completedAt as any) : null }, deal);
      const { crmActivityId: _, ...apptUpdates } = apptData;
      await db.update(appointmentsTable).set(apptUpdates).where(eq(appointmentsTable.crmActivityId, id));
    }
  } catch { /* non-critical */ }

  res.json(updated);
});

// DELETE /crm/activities/:id
router.delete("/crm/activities/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  // Remove linked appointment first
  await db.delete(appointmentsTable).where(eq(appointmentsTable.crmActivityId, id));
  const [deleted] = await db.delete(crmDealActivitiesTable).where(eq(crmDealActivitiesTable.id, id)).returning();
  if (!deleted) { res.status(404).json({ error: "Atividade não encontrada" }); return; }
  res.sendStatus(204);
});

export default router;
