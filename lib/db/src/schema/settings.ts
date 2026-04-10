import { pgTable, text, serial, boolean, integer, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  companyName: text("company_name").notNull().default("Visão CRM"),
  allowSignup: boolean("allow_signup").notNull().default(false),
  maxUsers: integer("max_users").notNull().default(100),
  maxConnections: integer("max_connections").notNull().default(10),
  userCreationLimit: integer("user_creation_limit"),
  chatbotEnabled: boolean("chatbot_enabled").notNull().default(true),
  openAiKey: text("open_ai_key"),
  hoursCloseTickets: real("hours_close_tickets").notNull().default(24),
  ignoreGroups: boolean("ignore_groups").notNull().default(false),
});

export const insertSettingsSchema = createInsertSchema(settingsTable).omit({ id: true });
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;
