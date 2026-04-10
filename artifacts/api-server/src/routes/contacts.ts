import { Router, IRouter } from "express";
import { eq, ilike, or, sql } from "drizzle-orm";
import { db, contactsTable, contactTagsTable, ticketsTable, messagesTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";
import { broadcast } from "../lib/sse";

const router: IRouter = Router();

async function getContactWithTags(contactId: number) {
  const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, contactId));
  if (!contact) return null;
  const tagRows = await db.select().from(contactTagsTable).where(eq(contactTagsTable.contactId, contactId));
  return { ...contact, tagIds: tagRows.map((r) => r.tagId) };
}

router.get("/contacts", authMiddleware, async (req, res): Promise<void> => {
  const search = req.query.search as string | undefined;
  const page = parseInt((req.query.page as string) || "1", 10);
  const limit = parseInt((req.query.limit as string) || "20", 10);
  const offset = (page - 1) * limit;

  let query = db.select().from(contactsTable);
  if (search) {
    query = query.where(or(
      ilike(contactsTable.name, `%${search}%`),
      ilike(contactsTable.number, `%${search}%`)
    )) as typeof query;
  }

  const contacts = await query.orderBy(contactsTable.name).limit(limit).offset(offset);
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(contactsTable);

  const result = await Promise.all(contacts.map((c) => getContactWithTags(c.id)));
  res.json({ contacts: result.filter(Boolean), total: count, hasMore: offset + limit < count });
});

router.post("/contacts", authMiddleware, async (req, res): Promise<void> => {
  const { name, number, email, extraInfo, tagIds = [] } = req.body;
  if (!name || !number) {
    res.status(400).json({ error: "Nome e número são obrigatórios" });
    return;
  }
  const [contact] = await db.insert(contactsTable).values({ name, number, email, extraInfo }).returning();
  if (tagIds.length > 0) {
    await db.insert(contactTagsTable).values(tagIds.map((tid: number) => ({ contactId: contact.id, tagId: tid })));
  }
  const result = await getContactWithTags(contact.id);
  res.status(201).json(result);
});

router.get("/contacts/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const result = await getContactWithTags(id);
  if (!result) {
    res.status(404).json({ error: "Contato não encontrado" });
    return;
  }
  res.json(result);
});

router.patch("/contacts/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { name, number, email, isBlocked, extraInfo, tagIds } = req.body;

  const updates: Record<string, unknown> = {};
  if (name) updates.name = name;
  if (number) updates.number = number;
  if (email !== undefined) updates.email = email;
  if (isBlocked !== undefined) updates.isBlocked = isBlocked;
  if (extraInfo !== undefined) updates.extraInfo = extraInfo;

  if (Object.keys(updates).length > 0) {
    await db.update(contactsTable).set(updates).where(eq(contactsTable.id, id));
  }

  if (tagIds !== undefined) {
    await db.delete(contactTagsTable).where(eq(contactTagsTable.contactId, id));
    if (tagIds.length > 0) {
      await db.insert(contactTagsTable).values(tagIds.map((tid: number) => ({ contactId: id, tagId: tid })));
    }
  }

  const result = await getContactWithTags(id);
  if (!result) {
    res.status(404).json({ error: "Contato não encontrado" });
    return;
  }
  broadcast("contact_updated", { contactId: id, name: result.name, number: result.number });
  res.json(result);
});

router.get("/contacts/:id/profile-picture", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, id));
  if (!contact) { res.status(404).end(); return; }

  // Try profilePicUrl from schema column first, then extraInfo
  const extra = contact.extraInfo ? (() => { try { return JSON.parse(contact.extraInfo as string); } catch { return {}; } })() : {};
  const picUrl = contact.profilePicUrl || extra?.profilePicUrl || extra?.profilePic;
  if (picUrl) {
    try {
      const resp = await fetch(picUrl);
      if (resp.ok) {
        const buf = await resp.arrayBuffer();
        const ct = resp.headers.get("content-type") || "image/jpeg";
        res.set("Content-Type", ct).set("Cache-Control", "max-age=3600").send(Buffer.from(buf));
        return;
      }
    } catch { /* fall through */ }
  }
  res.status(404).end();
});

router.delete("/contacts/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  // Check contact exists
  const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, id));
  if (!contact) {
    res.status(404).json({ error: "Contato não encontrado" });
    return;
  }

  // Find all tickets for this contact
  const tickets = await db.select({ id: ticketsTable.id }).from(ticketsTable).where(eq(ticketsTable.contactId, id));

  // Delete messages for each ticket (messages don't always cascade at DB level in some setups)
  for (const ticket of tickets) {
    await db.delete(messagesTable).where(eq(messagesTable.ticketId, ticket.id));
  }

  // Delete tickets (ticket_tags cascade via DB foreign key)
  await db.delete(ticketsTable).where(eq(ticketsTable.contactId, id));

  // Delete contact tags
  await db.delete(contactTagsTable).where(eq(contactTagsTable.contactId, id));

  // Finally delete the contact
  await db.delete(contactsTable).where(eq(contactsTable.id, id));

  res.sendStatus(204);
});

export default router;
