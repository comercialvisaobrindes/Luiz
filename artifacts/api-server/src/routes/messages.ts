import { Router, IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, messagesTable, ticketsTable, activityTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/tickets/:ticketId/messages", authMiddleware, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.ticketId) ? req.params.ticketId[0] : req.params.ticketId;
  const ticketId = parseInt(rawId, 10);
  const page = parseInt((req.query.page as string) || "1", 10);
  const limit = 50;
  const offset = (page - 1) * limit;

  const messages = await db.select().from(messagesTable)
    .where(eq(messagesTable.ticketId, ticketId))
    .orderBy(messagesTable.createdAt)
    .limit(limit)
    .offset(offset);

  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(messagesTable).where(eq(messagesTable.ticketId, ticketId));

  res.json({ messages, total: count, hasMore: offset + limit < count });
});

router.post("/tickets/:ticketId/messages", authMiddleware, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.ticketId) ? req.params.ticketId[0] : req.params.ticketId;
  const ticketId = parseInt(rawId, 10);
  const userId = (req as any).userId as number;
  const { body, mediaType, mediaUrl, quotedMsgId } = req.body;

  if (body == null) {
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
  await db.update(ticketsTable).set({
    lastMessage: body,
    status: "open",
    unreadMessages: 0,
  }).where(eq(ticketsTable.id, ticketId));

  await db.insert(activityTable).values({
    type: "message_sent",
    description: `Mensagem enviada no ticket #${ticketId}`,
    userId,
    ticketId,
  });

  res.status(201).json(message);
});

export default router;
