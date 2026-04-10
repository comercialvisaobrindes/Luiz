import { pgTable, text, serial, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const whatsappConnectionsTable = pgTable("whatsapp_connections", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  status: text("status").notNull().default("DISCONNECTED"), // CONNECTED, DISCONNECTED, CONNECTING, qrcode, TIMEOUT
  qrcode: text("qrcode"),
  battery: text("battery"),
  isDefault: boolean("is_default").notNull().default(false),
  phoneNumber: text("phone_number"),
  session: text("session"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertWhatsappConnectionSchema = createInsertSchema(whatsappConnectionsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertWhatsappConnection = z.infer<typeof insertWhatsappConnectionSchema>;
export type WhatsappConnection = typeof whatsappConnectionsTable.$inferSelect;
