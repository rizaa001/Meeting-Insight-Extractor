import { pgTable, text, serial, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { meetingsTable } from "./meetings";

export const actionItemsTable = pgTable("action_items", {
  id: serial("id").primaryKey(),
  meetingId: integer("meeting_id").notNull().references(() => meetingsTable.id, { onDelete: "cascade" }),
  task: text("task").notNull(),
  assignedTo: text("assigned_to"),
  deadline: text("deadline"),
  status: text("status").notNull().default("pending"),
});

export const insertActionItemSchema = createInsertSchema(actionItemsTable).omit({ id: true });
export type InsertActionItem = z.infer<typeof insertActionItemSchema>;
export type ActionItem = typeof actionItemsTable.$inferSelect;
