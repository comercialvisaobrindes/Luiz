import { Router, IRouter } from "express";
import { eq, and, sql, desc, inArray } from "drizzle-orm";
import { db, ticketsTable, ticketTagsTable, contactsTable, usersTable, queuesTable, activityTable, messagesTable } from "@workspace/db";
import { authMiddleware, adminMiddleware } from "../middlewares/auth";
import { waManager } from "../lib/whatsapp-manager";
import { broadcast } from "../lib/sse";

const router: IRouter = Router();

async function getTicketFull(ticketId: number) {
  const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, ticketId));
  if (!ticket) return null;

  const [contact] = ticket.contactId
    ? await db.select().from(contactsTable).where(eq(contactsTable.id, ticket.contactId))
    : [null];

  const [user] = ticket.userId
    ? await db.select().from(usersTable).where(eq(usersTable.id, ticket.userId))
    : [null];

  const [queue] = ticket.queueId
    ? await db.select().from(queuesTable).where(eq(queuesTable.id, ticket.queueId))
    : [null];

  const tagRows = await db.select().from(ticketTagsTable).where(eq(ticketTagsTable.ticketId, ticketId));

  return {
    ...ticket,
    contact: contact ? { ...contact, tagIds: [] } : null,
    user: user ? { id: user.id, name: user.name, email: user.email, profile: user.profile, status: user.status, avatar: user.avatar, queueIds: [], createdAt: user.createdAt } : null,
    queue: queue || null,
    tagIds: tagRows.map((r) => r.tagId),
  };
}

router.get("/tickets", authMiddleware, async (req, res): Promise<void> => {
  const { status, queueId, userId, contactId, search, isGroup, unread, page = "1", limit = "20" } = req.query as Record<string, string>;
  const pageNum = parseInt(page, 10);
  const limitNum = parseInt(limit, 10);
  const offset = (pageNum - 1) * limitNum;

  const conditions = [];
  if (status) {
    // Support comma-separated status values, e.g. "open,pending"
    const statusList = status.split(",").map(s => s.trim()).filter(Boolean);
    if (statusList.length === 1) {
      conditions.push(eq(ticketsTable.status, statusList[0]));
    } else if (statusList.length > 1) {
      conditions.push(inArray(ticketsTable.status, statusList));
    }
  }
  if (queueId) conditions.push(eq(ticketsTable.queueId, parseInt(queueId, 10)));
  if (userId) conditions.push(eq(ticketsTable.userId, parseInt(userId, 10)));
  if (contactId) conditions.push(eq(ticketsTable.contactId, parseInt(contactId, 10)));
  // isGroup filter: "true" = group chats only, "false" = individual chats only
  if (isGroup === "true") conditions.push(eq(ticketsTable.isGroup, true));
  else if (isGroup === "false") conditions.push(eq(ticketsTable.isGroup, false));
  // unread filter: "true" = only tickets with unread messages
  if (unread === "true") conditions.push(sql`${ticketsTable.unreadMessages} > 0`);

  const baseQuery = conditions.length > 0
    ? db.select().from(ticketsTable).where(and(...conditions))
    : db.select().from(ticketsTable);

  const tickets = await baseQuery.orderBy(desc(ticketsTable.updatedAt)).limit(limitNum).offset(offset);

  const countCondition = conditions.length > 0 ? and(...conditions) : undefined;
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(ticketsTable).where(countCondition);

  const result = await Promise.all(tickets.map((t) => getTicketFull(t.id)));
  res.json({ tickets: result.filter(Boolean), total: count, hasMore: offset + limitNum < count });
});

router.post("/tickets", authMiddleware, async (req, res): Promise<void> => {
  const userId = (req as any).userId as number;
  const { contactId, queueId, whatsappId, channel } = req.body;

  if (!contactId || !channel) {
    res.status(400).json({ error: "Contato e canal são obrigatórios" });
    return;
  }

  const [ticket] = await db.insert(ticketsTable).values({
    contactId,
    queueId: queueId || null,
    whatsappId: whatsappId || null,
    channel,
    status: "pending",
  }).returning();

  await db.insert(activityTable).values({
    type: "ticket_created",
    description: `Ticket #${ticket.id} criado`,
    userId,
    ticketId: ticket.id,
  });

  const result = await getTicketFull(ticket.id);
  res.status(201).json(result);
});

router.get("/tickets/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const result = await getTicketFull(id);
  if (!result) {
    res.status(404).json({ error: "Ticket não encontrado" });
    return;
  }
  res.json(result);
});

router.patch("/tickets/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { status, userId, queueId, tagIds } = req.body;

  const updates: Record<string, unknown> = {};
  if (status) updates.status = status;
  if (userId !== undefined) updates.userId = userId;
  if (queueId !== undefined) updates.queueId = queueId;

  if (Object.keys(updates).length > 0) {
    await db.update(ticketsTable).set(updates).where(eq(ticketsTable.id, id));
  }

  if (tagIds !== undefined) {
    await db.delete(ticketTagsTable).where(eq(ticketTagsTable.ticketId, id));
    if (tagIds.length > 0) {
      await db.insert(ticketTagsTable).values(tagIds.map((tid: number) => ({ ticketId: id, tagId: tid })));
    }
  }

  const result = await getTicketFull(id);
  if (!result) {
    res.status(404).json({ error: "Ticket não encontrado" });
    return;
  }
  broadcast("ticket_updated", { ticketId: id });
  res.json(result);
});

router.delete("/tickets/groups/all", authMiddleware, adminMiddleware, async (_req, res): Promise<void> => {
  const groupTickets = await db.select({ id: ticketsTable.id, contactId: ticketsTable.contactId })
    .from(ticketsTable)
    .where(eq(ticketsTable.isGroup, true));

  if (groupTickets.length === 0) {
    res.json({ deleted: 0, contactsDeleted: 0 });
    return;
  }

  const ticketIds = groupTickets.map((t) => t.id);
  const contactIds = Array.from(new Set(groupTickets.map((t) => t.contactId).filter((id): id is number => id != null)));

  await db.delete(messagesTable).where(inArray(messagesTable.ticketId, ticketIds));
  await db.delete(ticketTagsTable).where(inArray(ticketTagsTable.ticketId, ticketIds));
  await db.delete(activityTable).where(inArray(activityTable.ticketId, ticketIds));
  await db.delete(ticketsTable).where(inArray(ticketsTable.id, ticketIds));

  let contactsDeleted = 0;
  if (contactIds.length > 0) {
    const deletedContacts = await db.delete(contactsTable)
      .where(and(inArray(contactsTable.id, contactIds), eq(contactsTable.isGroup, true)))
      .returning({ id: contactsTable.id });
    contactsDeleted = deletedContacts.length;
  }

  broadcast("tickets_bulk_deleted", { ticketIds, scope: "groups" });
  res.json({ deleted: ticketIds.length, contactsDeleted });
});

router.delete("/tickets/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [deleted] = await db.delete(ticketsTable).where(eq(ticketsTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Ticket não encontrado" });
    return;
  }
  res.sendStatus(204);
});

router.patch("/tickets/:id/close", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const userId = (req as any).userId as number;
  const { closeReason, closeObservation } = req.body || {};

  const desc = closeReason
    ? `Ticket #${id} encerrado — Motivo: ${closeReason}${closeObservation ? ` — Obs: ${closeObservation}` : ""}`
    : `Ticket #${id} encerrado`;

  await db.update(ticketsTable).set({ status: "closed" }).where(eq(ticketsTable.id, id));
  await db.insert(activityTable).values({
    type: "ticket_closed",
    description: desc,
    userId,
    ticketId: id,
  });

  const result = await getTicketFull(id);
  if (!result) {
    res.status(404).json({ error: "Ticket não encontrado" });
    return;
  }
  broadcast("ticket_updated", { ticketId: id, status: "closed" });
  res.json(result);
});

router.patch("/tickets/:id/reopen", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.update(ticketsTable).set({ status: "open" }).where(eq(ticketsTable.id, id));
  const result = await getTicketFull(id);
  if (!result) {
    res.status(404).json({ error: "Ticket não encontrado" });
    return;
  }
  broadcast("ticket_updated", { ticketId: id, status: "open" });
  res.json(result);
});

router.patch("/tickets/:id/accept", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const userId = (req as any).userId as number;

  await db.update(ticketsTable).set({ status: "open", userId }).where(eq(ticketsTable.id, id));

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  await db.insert(activityTable).values({
    type: "user_assigned",
    description: `Ticket #${id} aceito por ${user?.name || "agente"}`,
    userId,
    userName: user?.name,
    ticketId: id,
  });

  const result = await getTicketFull(id);
  if (!result) {
    res.status(404).json({ error: "Ticket não encontrado" });
    return;
  }
  broadcast("ticket_updated", { ticketId: id, status: "open", userId });
  res.json(result);
});

router.patch("/tickets/:id/mark-unread", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
  if (!ticket) { res.status(404).json({ error: "Ticket não encontrado" }); return; }
  await db.update(ticketsTable).set({ unreadMessages: 1 }).where(eq(ticketsTable.id, id));
  res.json({ success: true });
});

router.patch("/tickets/:id/mark-read", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const spy = req.query.spy === "true" || req.body?.spy === true;

  // Always clear unread in DB
  await db.update(ticketsTable).set({ unreadMessages: 0 }).where(eq(ticketsTable.id, id));

  // Only send WhatsApp read receipt if NOT spy mode
  if (!spy) {
    try {
      const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, id));
      if (ticket?.whatsappId && ticket?.contactId && ticket?.channel === "whatsapp" && waManager.isActive(ticket.whatsappId)) {
        const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, ticket.contactId));
        if (contact?.number) {
          // Get all unread incoming messages to mark as read
          const unreadMsgs = await db.select().from(messagesTable)
            .where(and(eq(messagesTable.ticketId, id), eq(messagesTable.fromMe, false), eq(messagesTable.read, false)));

          if (unreadMsgs.length > 0) {
            const jid = contact.number.includes("@") ? contact.number : `${contact.number}@s.whatsapp.net`;
            const msgKeys = unreadMsgs
              .filter(m => m.waMessageId)
              .map(m => ({ remoteJid: jid, id: m.waMessageId!, fromMe: false }));

            if (msgKeys.length > 0) {
              await waManager.sendReadReceipt(ticket.whatsappId, jid, msgKeys);
            }
            // Mark messages as read in DB
            await db.update(messagesTable).set({ read: true })
              .where(and(eq(messagesTable.ticketId, id), eq(messagesTable.fromMe, false)));
          }
        }
      }
    } catch (e: any) {
      console.error(`[MARK-READ] Error sending read receipt:`, e?.message);
    }
  }

  res.json({ success: true });
});

export default router;
