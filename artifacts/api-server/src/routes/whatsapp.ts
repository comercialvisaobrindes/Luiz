import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, whatsappConnectionsTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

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
  res.status(201).json(conn);
});

router.delete("/whatsapp/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [deleted] = await db.delete(whatsappConnectionsTable).where(eq(whatsappConnectionsTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Conexão não encontrada" });
    return;
  }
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
  // Simulate QR code - in production this connects to Baileys
  await db.update(whatsappConnectionsTable).set({ status: "qrcode" }).where(eq(whatsappConnectionsTable.id, id));
  res.json({
    qrcode: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    status: "qrcode",
  });
});

router.post("/whatsapp/:id/disconnect", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  await db.update(whatsappConnectionsTable).set({ status: "DISCONNECTED", qrcode: null, phoneNumber: null }).where(eq(whatsappConnectionsTable.id, id));
  res.json({ message: "Desconectado" });
});

export default router;
