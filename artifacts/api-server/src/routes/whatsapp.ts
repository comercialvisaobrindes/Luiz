import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, whatsappConnectionsTable, ticketsTable } from "@workspace/db";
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
