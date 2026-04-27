import { Router, IRouter } from "express";
import { eq, sql, count, and } from "drizzle-orm";
import { db, ticketsTable, contactsTable, usersTable, messagesTable, queuesTable, activityTable } from "@workspace/db";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/dashboard/stats", authMiddleware, async (_req, res): Promise<void> => {
  const notGroupTicket = eq(ticketsTable.isGroup, false);
  const notGroupContact = eq(contactsTable.isGroup, false);

  const [totalTickets] = await db.select({ count: sql<number>`count(*)::int` }).from(ticketsTable).where(notGroupTicket);
  const [openTickets] = await db.select({ count: sql<number>`count(*)::int` }).from(ticketsTable).where(and(notGroupTicket, eq(ticketsTable.status, "open")));
  const [pendingTickets] = await db.select({ count: sql<number>`count(*)::int` }).from(ticketsTable).where(and(notGroupTicket, eq(ticketsTable.status, "pending")));
  const [closedTickets] = await db.select({ count: sql<number>`count(*)::int` }).from(ticketsTable).where(and(notGroupTicket, eq(ticketsTable.status, "closed")));
  const [totalContacts] = await db.select({ count: sql<number>`count(*)::int` }).from(contactsTable).where(notGroupContact);
  const [totalUsers] = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable);
  const [totalMessages] = await db.select({ count: sql<number>`count(*)::int` }).from(messagesTable);
  const [closedTodayTickets] = await db.select({ count: sql<number>`count(*)::int` }).from(ticketsTable)
    .where(and(notGroupTicket, eq(ticketsTable.status, "closed"), sql`date(updated_at) = current_date`));

  res.json({
    totalTickets: totalTickets.count,
    openTickets: openTickets.count,
    pendingTickets: pendingTickets.count,
    closedTickets: closedTickets.count,
    totalContacts: totalContacts.count,
    totalUsers: totalUsers.count,
    avgResponseTime: 4.5,
    ticketsToday: closedTodayTickets.count,
    messagesTotal: totalMessages.count,
  });
});

router.get("/dashboard/tickets-by-status", authMiddleware, async (_req, res): Promise<void> => {
  const result = await db.select({
    status: ticketsTable.status,
    count: sql<number>`count(*)::int`,
  }).from(ticketsTable).groupBy(ticketsTable.status);

  res.json(result);
});

router.get("/dashboard/tickets-by-queue", authMiddleware, async (_req, res): Promise<void> => {
  const allQueues = await db.select().from(queuesTable);
  const result = await db.select({
    queueId: ticketsTable.queueId,
    count: sql<number>`count(*)::int`,
  }).from(ticketsTable).groupBy(ticketsTable.queueId);

  const mapped = result.map((r) => {
    const queue = allQueues.find((q) => q.id === r.queueId);
    return {
      queueId: r.queueId,
      queueName: queue?.name || "Sem fila",
      count: r.count,
    };
  });

  res.json(mapped);
});

router.get("/dashboard/agents-performance", authMiddleware, async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable);

  const performance = await Promise.all(users.map(async (user) => {
    const [open] = await db.select({ count: sql<number>`count(*)::int` })
      .from(ticketsTable)
      .where(eq(ticketsTable.userId, user.id));
    const [closed] = await db.select({ count: sql<number>`count(*)::int` })
      .from(ticketsTable)
      .where(sql`user_id = ${user.id} AND status = 'closed'`);

    return {
      userId: user.id,
      userName: user.name,
      openTickets: open.count,
      closedTickets: closed.count,
      avgResponseTime: 0,
      rating: 0,
    };
  }));

  res.json(performance);
});

router.get("/dashboard/recent-activity", authMiddleware, async (_req, res): Promise<void> => {
  const activity = await db.select().from(activityTable).orderBy(sql`created_at desc`).limit(20);
  res.json(activity);
});

export default router;
