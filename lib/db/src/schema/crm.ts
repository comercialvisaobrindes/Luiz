import { pgTable, text, serial, timestamp, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { contactsTable } from "./contacts";
import { usersTable } from "./users";

export const crmColumnsTable = pgTable("crm_columns", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  color: text("color").notNull().default("#a855f7"),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const crmDealsTable = pgTable("crm_deals", {
  id: serial("id").primaryKey(),
  contactName: text("contact_name").notNull(),
  phone: text("phone").notNull().default(""),
  email: text("email").notNull().default(""),
  value: numeric("value", { precision: 14, scale: 2 }).notNull().default("0"),
  origin: text("origin").notNull().default("Manual"),
  notes: text("notes").notNull().default(""),
  columnId: integer("column_id").notNull().references(() => crmColumnsTable.id, { onDelete: "cascade" }),
  contactId: integer("contact_id").references(() => contactsTable.id),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const crmDealTagsTable = pgTable("crm_deal_tags", {
  id: serial("id").primaryKey(),
  dealId: integer("deal_id").notNull().references(() => crmDealsTable.id, { onDelete: "cascade" }),
  tagId: integer("tag_id").notNull(),
});

export const crmDealActivitiesTable = pgTable("crm_deal_activities", {
  id: serial("id").primaryKey(),
  dealId: integer("deal_id").notNull().references(() => crmDealsTable.id, { onDelete: "cascade" }),
  type: text("type").notNull().default("lembrete"), // lembrete, reuniao, ligacao, email, tarefa
  subject: text("subject").notNull().default(""),
  assignedTo: text("assigned_to").notNull().default(""),
  assignedUserId: integer("assigned_user_id").references(() => usersTable.id, { onDelete: "set null" }),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  duration: text("duration").notNull().default(""),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertCrmColumnSchema = createInsertSchema(crmColumnsTable).omit({ id: true, createdAt: true });
export const insertCrmDealSchema = createInsertSchema(crmDealsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCrmColumn = z.infer<typeof insertCrmColumnSchema>;
export type InsertCrmDeal = z.infer<typeof insertCrmDealSchema>;
export type CrmColumn = typeof crmColumnsTable.$inferSelect;
export type CrmDeal = typeof crmDealsTable.$inferSelect;
