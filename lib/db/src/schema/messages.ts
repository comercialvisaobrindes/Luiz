import { pgTable, text, serial, timestamp, boolean, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { ticketsTable } from "./tickets";
import { contactsTable } from "./contacts";

export const messagesTable = pgTable("messages", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull().references(() => ticketsTable.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  fromMe: boolean("from_me").notNull().default(false),
  mediaType: text("media_type").notNull().default("chat"), // chat, image, audio, video, document, sticker, location
  mediaUrl: text("media_url"),
  isDeleted: boolean("is_deleted").notNull().default(false),
  read: boolean("read").notNull().default(false),
  contactId: integer("contact_id").references(() => contactsTable.id),
  quotedMsgId: integer("quoted_msg_id"),
  waMessageId: text("wa_message_id"), // WhatsApp message ID for deduplication
  transcription: text("transcription"), // Auto-transcription of audio messages (Whisper)
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertMessageSchema = createInsertSchema(messagesTable).omit({ id: true, createdAt: true });
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messagesTable.$inferSelect;
