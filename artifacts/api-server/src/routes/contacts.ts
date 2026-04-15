import { Router, IRouter } from "express";
import { readFileSync, writeFileSync } from "node:fs";
import { eq, ilike, or, sql, inArray, and, ne, isNull } from "drizzle-orm";
import { db, contactsTable, contactTagsTable, ticketsTable, messagesTable, crmDealsTable } from "@workspace/db";
import { authMiddleware, adminMiddleware } from "../middlewares/auth";
import { broadcast } from "../lib/sse";
import { waManager } from "../lib/whatsapp-manager";

/**
 * Normalize a Brazilian phone number to a canonical form for duplicate detection.
 * Strips non-digits, then removes the extra "9" digit added to 8-digit mobile numbers.
 * Example: "5511987654321" (13 digits) → "551187654321" (12 digits)
 * Example: "11987654321" (11 digits) → "1187654321" (10 digits)
 */
function normalizePhone(num: string): string {
  const digits = num.replace(/\D/g, "");
  // Brazilian number WITH country code: 55 + DDD (2 digits) + 9 + 8 digits = 13 digits
  if (digits.length === 13 && digits.startsWith("55")) {
    const ddd = digits.slice(2, 4);
    const rest = digits.slice(4);
    // If 9th digit exists and the number has 9 digits after DDD, strip the leading 9
    if (rest.length === 9 && rest.startsWith("9")) {
      return "55" + ddd + rest.slice(1);
    }
  }
  // Without country code: DDD (2 digits) + 9 + 8 digits = 11 digits
  if (digits.length === 11) {
    const ddd = digits.slice(0, 2);
    const rest = digits.slice(2);
    if (rest.length === 9 && rest.startsWith("9")) {
      return ddd + rest.slice(1);
    }
  }
  return digits;
}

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

  // Always exclude group contacts — groups are not real contacts (people)
  const baseFilter = eq(contactsTable.isGroup, false);

  let query = db.select().from(contactsTable).where(baseFilter);
  if (search) {
    query = query.where(and(
      baseFilter,
      or(
        ilike(contactsTable.name, `%${search}%`),
        ilike(contactsTable.number, `%${search}%`)
      )
    )) as typeof query;
  }

  const contacts = await query.orderBy(contactsTable.name).limit(limit).offset(offset);
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` })
    .from(contactsTable)
    .where(baseFilter);

  const result = await Promise.all(contacts.map((c) => getContactWithTags(c.id)));
  res.json({ contacts: result.filter(Boolean), total: count, hasMore: offset + limit < count });
});

router.post("/contacts", authMiddleware, async (req, res): Promise<void> => {
  const { name, number, email, extraInfo, tagIds = [] } = req.body;
  if (!name || !number) {
    res.status(400).json({ error: "Nome e número são obrigatórios" });
    return;
  }

  // Duplicate name check (case-insensitive)
  const [existingName] = await db.select({ id: contactsTable.id, name: contactsTable.name })
    .from(contactsTable)
    .where(ilike(contactsTable.name, name.trim()))
    .limit(1);
  if (existingName) {
    res.status(409).json({ error: `Já existe um contato com o nome "${existingName.name}" cadastrado.`, field: "name" });
    return;
  }

  // Duplicate number check (normalize to handle +9 digit variation)
  const normalizedNew = normalizePhone(number);
  const allContacts = await db.select({ id: contactsTable.id, number: contactsTable.number, name: contactsTable.name })
    .from(contactsTable);
  const duplicate = allContacts.find(c => normalizePhone(c.number || "") === normalizedNew);
  if (duplicate) {
    res.status(409).json({ error: `Já existe um contato com este número cadastrado (${duplicate.name}).`, field: "number" });
    return;
  }

  const [contact] = await db.insert(contactsTable).values({ name, number: number.replace(/\D/g, ""), email, extraInfo }).returning();
  if (tagIds.length > 0) {
    await db.insert(contactTagsTable).values(tagIds.map((tid: number) => ({ contactId: contact.id, tagId: tid })));
  }
  const result = await getContactWithTags(contact.id);
  res.status(201).json(result);
});

// List all group contacts — used by the Groups settings panel
router.get("/contacts/groups", authMiddleware, async (req, res): Promise<void> => {
  const groups = await db.select({
    id: contactsTable.id,
    name: contactsTable.name,
    number: contactsTable.number,
    isBlocked: contactsTable.isBlocked,
  })
    .from(contactsTable)
    .where(eq(contactsTable.isGroup, true))
    .orderBy(contactsTable.name);
  res.json(groups);
});

// Bulk delete contacts — admin only (must be before /:id to avoid "bulk" matching as an id)
router.delete("/contacts/bulk", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const { ids } = req.body as { ids: number[] };
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: "Forneça uma lista de IDs" });
    return;
  }
  const validIds = ids.map(Number).filter(n => !isNaN(n));
  if (validIds.length === 0) {
    res.status(400).json({ error: "IDs inválidos" });
    return;
  }
  const tickets = await db.select({ id: ticketsTable.id }).from(ticketsTable).where(inArray(ticketsTable.contactId, validIds));
  if (tickets.length > 0) {
    const ticketIds = tickets.map(t => t.id);
    await db.delete(messagesTable).where(inArray(messagesTable.ticketId, ticketIds));
    await db.delete(ticketsTable).where(inArray(ticketsTable.id, ticketIds));
  }
  // Null out contactId references in tables without cascade
  await db.update(messagesTable).set({ contactId: null }).where(inArray(messagesTable.contactId, validIds));
  await db.update(crmDealsTable).set({ contactId: null }).where(inArray(crmDealsTable.contactId, validIds));
  await db.delete(contactTagsTable).where(inArray(contactTagsTable.contactId, validIds));
  await db.delete(contactsTable).where(inArray(contactsTable.id, validIds));
  res.json({ deleted: validIds.length });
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

  // Duplicate name check (excluding current contact)
  if (name) {
    const [existingName] = await db.select({ id: contactsTable.id, name: contactsTable.name })
      .from(contactsTable)
      .where(and(ilike(contactsTable.name, name.trim()), ne(contactsTable.id, id)))
      .limit(1);
    if (existingName) {
      res.status(409).json({ error: `Já existe um contato com o nome "${existingName.name}" cadastrado.`, field: "name" });
      return;
    }
  }

  // Duplicate number check (excluding current contact, normalize +9 variation)
  if (number) {
    const normalizedNew = normalizePhone(number);
    const otherContacts = await db.select({ id: contactsTable.id, number: contactsTable.number, name: contactsTable.name })
      .from(contactsTable)
      .where(ne(contactsTable.id, id));
    const duplicate = otherContacts.find(c => normalizePhone(c.number || "") === normalizedNew);
    if (duplicate) {
      res.status(409).json({ error: `Já existe um contato com este número cadastrado (${duplicate.name}).`, field: "number" });
      return;
    }
  }

  const updates: Record<string, unknown> = {};
  if (name) updates.name = name;
  if (number) updates.number = number.replace(/\D/g, "");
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

  // 1. Try locally cached file first
  if (waManager.hasFreshProfilePic(id)) {
    try {
      const buf = readFileSync(waManager.profilePicPath(id));
      res.set("Content-Type", "image/jpeg").set("Cache-Control", "max-age=3600").send(buf);
      return;
    } catch { /* fall through */ }
  }

  // 2. Try to fetch from any active WhatsApp session (with 8s hard timeout to avoid hanging requests)
  // Pass the stored JID from extraInfo (if present) so LID-based contacts use their
  // correct @lid JID instead of incorrectly building @s.whatsapp.net from a LID number.
  const extra = contact.extraInfo ? (() => { try { return JSON.parse(contact.extraInfo as string); } catch { return {}; } })() : {};
  const fetched = await Promise.race([
    waManager.refreshProfilePicFromAnySession(id, contact.number, extra?.jid),
    new Promise<false>(r => setTimeout(() => r(false), 8000)),
  ]);
  if (fetched) {
    try {
      const buf = readFileSync(waManager.profilePicPath(id));
      res.set("Content-Type", "image/jpeg").set("Cache-Control", "max-age=3600").send(buf);
      return;
    } catch { /* fall through */ }
  }

  // 3. Fall back to URL stored in DB (reuse `extra` parsed above)
  const picUrl = contact.profilePicUrl || extra?.profilePicUrl || extra?.profilePic;
  if (picUrl) {
    try {
      const resp = await fetch(picUrl, { signal: AbortSignal.timeout(5000) });
      if (resp.ok) {
        const buf = await resp.arrayBuffer();
        const ct = resp.headers.get("content-type") || "image/jpeg";
        // Also cache locally for future requests
        try { writeFileSync(waManager.profilePicPath(id), Buffer.from(buf)); } catch {}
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

  // Delete messages for each ticket
  if (tickets.length > 0) {
    const ticketIds = tickets.map(t => t.id);
    await db.delete(messagesTable).where(inArray(messagesTable.ticketId, ticketIds));
  }

  // Delete tickets (ticket_tags cascade via DB foreign key)
  await db.delete(ticketsTable).where(eq(ticketsTable.contactId, id));

  // Null out contactId references in tables without cascade
  await db.update(messagesTable).set({ contactId: null }).where(eq(messagesTable.contactId, id));
  await db.update(crmDealsTable).set({ contactId: null }).where(eq(crmDealsTable.contactId, id));

  // Delete contact tags
  await db.delete(contactTagsTable).where(eq(contactTagsTable.contactId, id));

  // Finally delete the contact
  await db.delete(contactsTable).where(eq(contactsTable.id, id));

  res.sendStatus(204);
});

export default router;

