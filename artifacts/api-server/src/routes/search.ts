import { Router, IRouter } from "express";
import { ilike, or, eq, desc } from "drizzle-orm";
import { db, contactsTable, ticketsTable, messagesTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/search", authMiddleware, async (req, res): Promise<void> => {
  const { q } = req.query as Record<string, string>;

  if (!q || q.trim().length < 2) {
    res.json({ contacts: [], tickets: [] });
    return;
  }

  const term = `%${q.trim()}%`;

  const [contacts, ticketMessages] = await Promise.all([
    db.select({
      id: contactsTable.id,
      name: contactsTable.name,
      number: contactsTable.number,
      profilePicUrl: contactsTable.profilePicUrl,
    }).from(contactsTable)
      .where(or(
        ilike(contactsTable.name, term),
        ilike(contactsTable.number, term)
      ))
      .limit(10),

    db.select({
      id: messagesTable.id,
      body: messagesTable.body,
      ticketId: messagesTable.ticketId,
      createdAt: messagesTable.createdAt,
      fromMe: messagesTable.fromMe,
    }).from(messagesTable)
      .where(ilike(messagesTable.body, term))
      .orderBy(desc(messagesTable.createdAt))
      .limit(10),
  ]);

  const ticketIds = [...new Set(ticketMessages.map(m => m.ticketId))];
  let tickets: any[] = [];
  if (ticketIds.length > 0) {
    const rawTickets = await db.select({
      id: ticketsTable.id,
      status: ticketsTable.status,
      lastMessage: ticketsTable.lastMessage,
      contactId: ticketsTable.contactId,
      updatedAt: ticketsTable.updatedAt,
    }).from(ticketsTable)
      .where(or(...ticketIds.map(id => eq(ticketsTable.id, id))));

    const contactIds = [...new Set(rawTickets.map(t => t.contactId))];
    const contactsMap = new Map<number, any>();
    if (contactIds.length > 0) {
      const contactsRows = await db.select().from(contactsTable)
        .where(or(...contactIds.map(id => eq(contactsTable.id, id))));
      contactsRows.forEach(c => contactsMap.set(c.id, c));
    }

    tickets = rawTickets.map(t => ({
      ...t,
      contact: contactsMap.get(t.contactId) || null,
      matchingMessage: ticketMessages.find(m => m.ticketId === t.id)?.body,
    }));
  }

  res.json({ contacts, tickets });
});

export default router;
