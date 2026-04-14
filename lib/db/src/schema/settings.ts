import { pgTable, text, serial, boolean, integer, real, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: serial("id").primaryKey(),
  companyName: text("company_name").notNull().default("Visão CRM"),
  timezone: text("timezone").notNull().default("America/Sao_Paulo"),
  language: text("language").notNull().default("pt-BR"),
  allowSignup: boolean("allow_signup").notNull().default(false),
  maxUsers: integer("max_users").notNull().default(100),
  maxConnections: integer("max_connections").notNull().default(10),
  userCreationLimit: integer("user_creation_limit"),
  // AI
  chatbotEnabled: boolean("chatbot_enabled").notNull().default(false),
  aiModel: text("ai_model").notNull().default("gpt-4"),
  openAiKey: text("open_ai_key"),
  geminiKey: text("gemini_key"),
  aiPrompt: text("ai_prompt"),
  // WhatsApp behavior
  hoursCloseTickets: real("hours_close_tickets").notNull().default(24),
  ignoreGroups: boolean("ignore_groups").notNull().default(false),
  // Business hours
  businessHoursEnabled: boolean("business_hours_enabled").notNull().default(false),
  businessHours: jsonb("business_hours"),
  absenceMessage: text("absence_message"),
});

export const insertSettingsSchema = createInsertSchema(settingsTable).omit({ id: true });
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;
