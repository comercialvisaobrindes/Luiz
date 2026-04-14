import { Router, IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, messagesTable, ticketsTable, activityTable, contactsTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";
import { waManager } from "../lib/whatsapp-manager";
import { broadcast } from "../lib/sse";
import multer from "multer";
import path from "path";
import { mkdirSync } from "fs";

const MEDIA_DIR = path.join(process.cwd(), "uploads", "media");
mkdirSync(MEDIA_DIR, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
});

const router: IRouter = Router();

router.get("/tickets/:ticketId/messages", authMiddleware, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.ticketId) ? req.params.ticketId[0] : req.params.ticketId;
  const ticketId = parseInt(rawId, 10);
  const limit = 100;

  // Get last 100 messages ordered chronologically
  const messages = await db.select().from(messagesTable)
    .where(eq(messagesTable.ticketId, ticketId))
    .orderBy(messagesTable.createdAt)
    .limit(limit)
    .offset(0);

  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(messagesTable).where(eq(messagesTable.ticketId, ticketId));

  res.json({ messages, total: count, hasMore: count > limit });
});

router.post("/tickets/:ticketId/messages", authMiddleware, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.ticketId) ? req.params.ticketId[0] : req.params.ticketId;
  const ticketId = parseInt(rawId, 10);
  const userId = (req as any).userId as number;
  const { body, mediaType, mediaUrl, quotedMsgId } = req.body;

  if (!body || (typeof body === "string" && body.trim() === "")) {
    res.status(400).json({ error: "Corpo da mensagem é obrigatório" });
    return;
  }

  const [message] = await db.insert(messagesTable).values({
    ticketId,
    body,
    fromMe: true,
    mediaType: mediaType || "chat",
    mediaUrl: mediaUrl || null,
    quotedMsgId: quotedMsgId || null,
    read: true,
  }).returning();

  // Update ticket last message and mark as open
  // Reset lastCustomerMessageAt so "sem resposta" badge disappears after reply
  await db.update(ticketsTable).set({
    lastMessage: body,
    status: "open",
    updatedAt: new Date(),
    unreadMessages: 0,
    lastCustomerMessageAt: null,
  }).where(eq(ticketsTable.id, ticketId));

  await db.insert(activityTable).values({
    type: "message_sent",
    description: `Mensagem enviada no ticket #${ticketId}`,
    userId,
    ticketId,
  });

  broadcast("ticket_message", { ticketId, body, fromMe: true });

  // Send via WhatsApp and capture the waMessageId for deduplication
  try {
    const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, ticketId));
    console.log(`[MSG] ticket=${ticketId} channel=${ticket?.channel} waId=${ticket?.whatsappId} contactId=${ticket?.contactId} isActive=${ticket?.whatsappId ? waManager.isActive(ticket.whatsappId) : false}`);

    if (ticket?.whatsappId && ticket?.contactId && ticket?.channel === "whatsapp") {
      const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, ticket.contactId));
      if (contact?.number) {
        if (waManager.isActive(ticket.whatsappId)) {
          const jid = contact.number.includes("@") ? contact.number : `${contact.number}@s.whatsapp.net`;
          console.log(`[MSG] Sending WA message to jid=${jid} via connection ${ticket.whatsappId}`);
          const waMessageId = await waManager.sendTextMessage(ticket.whatsappId, jid, body);
          if (waMessageId) {
            // Update our DB record with the real WA message ID so deduplication works
            await db.update(messagesTable).set({ waMessageId }).where(eq(messagesTable.id, message.id));
            console.log(`[MSG] WA message sent OK to ${jid}, waMessageId=${waMessageId}`);
          } else {
            console.log(`[MSG] WA message sent to ${jid} (no waMessageId returned)`);
          }
        } else {
          console.warn(`[MSG] WhatsApp session ${ticket.whatsappId} is NOT active — message saved to DB only`);
        }
      } else {
        console.warn(`[MSG] Contact has no number — message saved to DB only`);
      }
    }
  } catch (e: any) {
    console.error(`[MSG] Failed to send WhatsApp message:`, e?.message, e?.stack?.split("\n")[1]);
  }

  res.status(201).json(message);
});

// ─── Send Media ──────────────────────────────────────────────────────────────
router.post("/tickets/:ticketId/send-media", authMiddleware, upload.single("file"), async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.ticketId) ? req.params.ticketId[0] : req.params.ticketId;
  const ticketId = parseInt(rawId, 10);
  const userId = (req as any).userId as number;
  const file = (req as any).file;

  if (!file) {
    res.status(400).json({ error: "Arquivo é obrigatório" });
    return;
  }

  const mimeType: string = file.mimetype || "application/octet-stream";
  const filename: string = file.originalname || "file";

  // Determine mediaType for DB
  let mediaType = "document";
  if (mimeType.startsWith("image/")) mediaType = "image";
  else if (mimeType.startsWith("audio/")) mediaType = "audio";
  else if (mimeType.startsWith("video/")) mediaType = "video";

  // Save file to disk for serving via /api/media/
  const ext = path.extname(filename) || "";
  const savedName = `${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`;
  const savedPath = path.join(MEDIA_DIR, savedName);
  require("fs").writeFileSync(savedPath, file.buffer);
  const mediaUrl = `/api/media/${savedName}`;

  const [message] = await db.insert(messagesTable).values({
    ticketId,
    body: filename,
    fromMe: true,
    mediaType,
    mediaUrl,
    read: true,
  }).returning();

  await db.update(ticketsTable).set({
    lastMessage: `[${mediaType}] ${filename}`,
    status: "open",
    updatedAt: new Date(),
    unreadMessages: 0,
    lastCustomerMessageAt: null,
  }).where(eq(ticketsTable.id, ticketId));

  await db.insert(activityTable).values({
    type: "media_sent",
    description: `Mídia enviada (${mediaType}) no ticket #${ticketId}`,
    userId,
    ticketId,
  });

  broadcast("ticket_message", { ticketId, body: filename, fromMe: true, mediaType });

  // Try to send via WhatsApp
  try {
    const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, ticketId));
    if (ticket?.whatsappId && ticket?.contactId && ticket?.channel === "whatsapp") {
      const [contact] = await db.select().from(contactsTable).where(eq(contactsTable.id, ticket.contactId));
      if (contact?.number && waManager.isActive(ticket.whatsappId)) {
        const jid = contact.number.includes("@") ? contact.number : `${contact.number}@s.whatsapp.net`;
        const waMessageId = await waManager.sendMediaMessage(ticket.whatsappId, jid, file.buffer, mimeType, filename);
        if (waMessageId) {
          await db.update(messagesTable).set({ waMessageId }).where(eq(messagesTable.id, message.id));
        }
      }
    }
  } catch (e: any) {
    console.error(`[MEDIA] Failed to send media via WhatsApp:`, e?.message);
  }

  res.status(201).json({ ...message, mediaUrl });
});

// ─── Serve media files ────────────────────────────────────────────────────────
router.get("/media/:filename", async (req, res): Promise<void> => {
  const filename = req.params.filename.replace(/\.\./g, "");
  const filepath = path.join(MEDIA_DIR, filename);
  if (!require("fs").existsSync(filepath)) {
    res.status(404).json({ error: "Arquivo não encontrado" });
    return;
  }
  res.sendFile(filepath);
});

export default router;
