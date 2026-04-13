import { Router, IRouter } from "express";
import { eq, and, sql, lt, desc } from "drizzle-orm";
import { db, scheduledMessagesTable, ticketsTable, messagesTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";
import { waManager } from "../lib/whatsapp-manager";
import { broadcast } from "../lib/sse";

const router: IRouter = Router();

// List scheduled messages for a ticket
router.get("/tickets/:ticketId/scheduled-messages", authMiddleware, async (req, res): Promise<void> => {
  const ticketId = parseInt(req.params.ticketId, 10);
  const messages = await db.select()
    .from(scheduledMessagesTable)
    .where(eq(scheduledMessagesTable.ticketId, ticketId))
    .orderBy(desc(scheduledMessagesTable.scheduledAt));
  res.json(messages);
});

// Create a scheduled message
router.post("/tickets/:ticketId/scheduled-messages", authMiddleware, async (req, res): Promise<void> => {
  const ticketId = parseInt(req.params.ticketId, 10);
  const userId = (req as any).userId as number;
  const { body, scheduledAt, mediaType, mediaUrl } = req.body;

  if (!body || !scheduledAt) {
    res.status(400).json({ error: "Mensagem e data/hora são obrigatórios" });
    return;
  }

  const scheduledDate = new Date(scheduledAt);
  if (scheduledDate <= new Date()) {
    res.status(400).json({ error: "Data/hora deve ser no futuro" });
    return;
  }

  const [msg] = await db.insert(scheduledMessagesTable).values({
    ticketId,
    body,
    scheduledAt: scheduledDate,
    mediaType: mediaType || "chat",
    mediaUrl: mediaUrl || null,
    status: "pending",
    createdBy: userId,
  }).returning();

  res.status(201).json(msg);
});

// Cancel a scheduled message
router.delete("/scheduled-messages/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const [updated] = await db.update(scheduledMessagesTable)
    .set({ status: "cancelled" })
    .where(and(eq(scheduledMessagesTable.id, id), eq(scheduledMessagesTable.status, "pending")))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "Mensagem não encontrada ou já enviada" });
    return;
  }
  res.json(updated);
});

// Internal scheduler — run every 30 seconds
async function runScheduler() {
  try {
    const now = new Date();
    const due = await db.select()
      .from(scheduledMessagesTable)
      .where(and(
        eq(scheduledMessagesTable.status, "pending"),
        lt(scheduledMessagesTable.scheduledAt, now)
      ));

    for (const scheduled of due) {
      try {
        const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, scheduled.ticketId));
        if (!ticket || !ticket.whatsappId) {
          await db.update(scheduledMessagesTable)
            .set({ status: "failed", errorMessage: "Ticket sem conexão WhatsApp" })
            .where(eq(scheduledMessagesTable.id, scheduled.id));
          continue;
        }

        const session = waManager.getSession(ticket.whatsappId);
        if (!session) {
          await db.update(scheduledMessagesTable)
            .set({ status: "failed", errorMessage: "Sessão WhatsApp não encontrada" })
            .where(eq(scheduledMessagesTable.id, scheduled.id));
          continue;
        }

        await session.sendMessage(scheduled.body);

        const [savedMsg] = await db.insert(messagesTable).values({
          ticketId: scheduled.ticketId,
          body: scheduled.body,
          fromMe: true,
          mediaType: scheduled.mediaType || "chat",
          mediaUrl: scheduled.mediaUrl || null,
          read: true,
        }).returning();

        await db.update(ticketsTable).set({
          lastMessage: scheduled.body,
          status: ticket.status === "pending" ? "open" : ticket.status,
        }).where(eq(ticketsTable.id, scheduled.ticketId));

        await db.update(scheduledMessagesTable)
          .set({ status: "sent", sentAt: new Date() })
          .where(eq(scheduledMessagesTable.id, scheduled.id));

        broadcast({ type: "new_message", ticketId: scheduled.ticketId, message: savedMsg });
      } catch (err: any) {
        await db.update(scheduledMessagesTable)
          .set({ status: "failed", errorMessage: err?.message || "Erro desconhecido" })
          .where(eq(scheduledMessagesTable.id, scheduled.id));
      }
    }
  } catch (err) {
    // silent
  }
}

setInterval(runScheduler, 30_000);
setTimeout(runScheduler, 5_000);

export default router;
