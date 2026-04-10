import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const quickRepliesTable = pgTable("quick_replies", {
  id: serial("id").primaryKey(),
  shortcut: text("shortcut").notNull().unique(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertQuickReplySchema = createInsertSchema(quickRepliesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertQuickReply = z.infer<typeof insertQuickReplySchema>;
export type QuickReply = typeof quickRepliesTable.$inferSelect;
