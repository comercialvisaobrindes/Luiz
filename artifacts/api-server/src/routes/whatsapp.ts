import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, whatsappConnectionsTable, ticketsTable, contactsTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";
import { waManager } from "../lib/whatsapp-manager";

const router: IRouter = Router();

router.get("/whatsapp", authMiddleware, async (_req, res): Promise<void> => {
  const connections = await db.select().from(whatsappConnectionsTable).orderBy(whatsappConnectionsTable.name);
  res.json(connections);
});

router.post("/whatsapp", authMiddleware, async (req, res): Promise<void> => {
  const { name, isDefault } = req.body;
  if (!name) {
    res.status(400).json({ error: "Nome é obrigatório" });
    return;
  }
  const [conn] = await db.insert(whatsappConnectionsTable).values({
    name,
    isDefault: isDefault || false,
    status: "DISCONNECTED",
  }).returning();
  // Start the Baileys session in background so QR code can be scanned
  waManager.startSession(conn.id).catch((e) => console.error("[WA] startSession error:", e));
  res.status(201).json(conn);
});

router.delete("/whatsapp/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  // Stop the WhatsApp session first
  await waManager.stopSession(id).catch(() => {});

  // Verify connection exists before attempting delete
  const [conn] = await db.select().from(whatsappConnectionsTable).where(eq(whatsappConnectionsTable.id, id));
  if (!conn) {
    res.status(404).json({ error: "Conexão não encontrada" });
    return;
  }

  // Nullify whatsappId on all tickets linked to this connection to avoid FK violation
  await db.update(ticketsTable)
    .set({ whatsappId: null })
    .where(eq(ticketsTable.whatsappId, id));

  await db.delete(whatsappConnectionsTable).where(eq(whatsappConnectionsTable.id, id));
  res.sendStatus(204);
});

/**
 * GET /whatsapp/groups
 * Returns all groups the connected WhatsApp number participates in,
 * merged with their blocked status from the DB (if already known).
 * Groups not yet in DB appear with isBlocked=false by default.
 */
router.get("/whatsapp/groups", authMiddleware, async (_req, res): Promise<void> => {
  // 1. Fetch live groups from Baileys (all sessions)
  const liveGroups = await waManager.fetchAllGroups();

  // 2. Fetch connection names from DB so we can label each group
  const connections = await db.select({
    id: whatsappConnectionsTable.id,
    name: whatsappConnectionsTable.name,
    phoneNumber: whatsappConnectionsTable.phoneNumber,
  }).from(whatsappConnectionsTable);
  const connById = new Map(connections.map(c => [c.id, c]));

  // 3. Fetch known groups from DB (for blocked status)
  const dbGroups = await db.select({
    id: contactsTable.id,
    number: contactsTable.number,
    name: contactsTable.name,
    isBlocked: contactsTable.isBlocked,
  })
    .from(contactsTable)
    .where(eq(contactsTable.isGroup, true));

  const dbByJid = new Map(dbGroups.map(g => [g.number, g]));

  // 4. Merge everything
  const merged = liveGroups.map(g => {
    const dbEntry = dbByJid.get(g.jid);
    const conn = connById.get(g.connectionId);
    return {
      id: dbEntry?.id ?? null,
      jid: g.jid,
      name: dbEntry?.name || g.name,
      participantCount: g.participantCount,
      isBlocked: dbEntry?.isBlocked ?? false,
      connectionId: g.connectionId,
      connectionName: conn?.name ?? `Canal ${g.connectionId}`,
      connectionPhone: conn?.phoneNumber ?? null,
    };
  });

  // Sort: active first, then by connection name, then alphabetically
  merged.sort((a, b) => {
    if (a.isBlocked !== b.isBlocked) return a.isBlocked ? 1 : -1;
    const connCmp = (a.connectionName).localeCompare(b.connectionName, "pt-BR");
    if (connCmp !== 0) return connCmp;
    return a.name.localeCompare(b.name, "pt-BR");
  });

  res.json(merged);
});

/**
 * PATCH /whatsapp/groups
 * Toggle a group's blocked status. Creates the group in DB if it doesn't exist yet.
 */
router.patch("/whatsapp/groups", authMiddleware, async (req, res): Promise<void> => {
  const { jid, name, isBlocked } = req.body as { jid: string; name: string; isBlocked: boolean };
  if (!jid) { res.status(400).json({ error: "jid is required" }); return; }

  // Upsert: if group already in DB, update isBlocked; otherwise create it
  const [existing] = await db.select({ id: contactsTable.id })
    .from(contactsTable)
    .where(eq(contactsTable.number, jid))
    .limit(1);

  if (existing) {
    await db.update(contactsTable)
      .set({ isBlocked })
      .where(eq(contactsTable.id, existing.id));
    res.json({ id: existing.id, jid, isBlocked });
  } else {
    const [created] = await db.insert(contactsTable).values({
      name: name || jid,
      number: jid,
      isGroup: true,
      isBlocked,
    }).returning();
    res.json({ id: created.id, jid, isBlocked });
  }
});

router.get("/whatsapp/:id/qr", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  const [conn] = await db.select().from(whatsappConnectionsTable).where(eq(whatsappConnectionsTable.id, id));
  if (!conn) {
    res.status(404).json({ error: "Conexão não encontrada" });
    return;
  }

  // If already has a QR code stored in DB, return it
  if (conn.qrcode && conn.status === "qrcode") {
    res.json({ qrcode: conn.qrcode, status: conn.status });
    return;
  }

  // If not running, start session to generate QR
  if (!waManager.isActive(id)) {
    waManager.startSession(id).catch((e) => console.error("[WA] startSession error:", e));
  }

  // Return current DB status
  res.json({ qrcode: conn.qrcode || null, status: conn.status });
});

router.post("/whatsapp/:id/reconnect", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);

  // Stop existing session (soft close — do NOT send logout to WA server)
  await waManager.stopSession(id, false);

  // Clear stale auth files so WA generates a fresh QR (avoids immediate "logged out")
  waManager.clearAuth(id);

  await db.update(whatsappConnectionsTable)
    .set({ status: "DISCONNECTED", qrcode: null })
    .where(eq(whatsappConnectionsTable.id, id));

  // Small delay to ensure socket is fully closed before starting new session
  setTimeout(() => {
    waManager.startSession(id).catch((e) => console.error("[WA] reconnect error:", e));
  }, 800);

  res.json({ message: "Reconectando..." });
});

router.post("/whatsapp/:id/disconnect", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  // fullLogout = true: send logout signal to WhatsApp (intentional disconnect)
  await waManager.stopSession(id, true);
  await db.update(whatsappConnectionsTable)
    .set({ status: "DISCONNECTED", qrcode: null, phoneNumber: null })
    .where(eq(whatsappConnectionsTable.id, id));
  res.json({ message: "Desconectado" });
});

export default router;
