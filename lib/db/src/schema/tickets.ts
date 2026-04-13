import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { contactsTable } from "./contacts";
import { usersTable } from "./users";
import { queuesTable } from "./queues";
import { whatsappConnectionsTable } from "./whatsapp";

export const ticketsTable = pgTable("tickets", {
  id: serial("id").primaryKey(),
  status: text("status").notNull().default("pending"), // open, pending, closed
  lastMessage: text("last_message"),
  unreadMessages: integer("unread_messages").notNull().default(0),
  contactId: integer("contact_id").notNull().references(() => contactsTable.id),
  userId: integer("user_id").references(() => usersTable.id),
  queueId: integer("queue_id").references(() => queuesTable.id),
  whatsappId: integer("whatsapp_id").references(() => whatsappConnectionsTable.id),
  isGroup: boolean("is_group").notNull().default(false),
  channel: text("channel").notNull().default("whatsapp"), // whatsapp, instagram, facebook, email
  lastCustomerMessageAt: timestamp("last_customer_message_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const ticketTagsTable = pgTable("ticket_tags", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull().references(() => ticketsTable.id, { onDelete: "cascade" }),
  tagId: integer("tag_id").notNull(),
});

export const insertTicketSchema = createInsertSchema(ticketsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTicket = z.infer<typeof insertTicketSchema>;
export type Ticket = typeof ticketsTable.$inferSelect;
