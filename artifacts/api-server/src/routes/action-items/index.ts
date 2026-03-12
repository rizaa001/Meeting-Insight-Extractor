import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { actionItemsTable, meetingsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { UpdateActionItemBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const { status } = req.query;

  const items = await db
    .select({
      id: actionItemsTable.id,
      meetingId: actionItemsTable.meetingId,
      task: actionItemsTable.task,
      assignedTo: actionItemsTable.assignedTo,
      deadline: actionItemsTable.deadline,
      status: actionItemsTable.status,
      meetingTitle: meetingsTable.title,
    })
    .from(actionItemsTable)
    .leftJoin(meetingsTable, eq(actionItemsTable.meetingId, meetingsTable.id))
    .where(eq(meetingsTable.userId, req.user.id));

  const filtered = status
    ? items.filter((item) => item.status === status)
    : items;

  res.json(
    filtered.map((item) => ({
      id: item.id,
      meetingId: item.meetingId,
      task: item.task,
      assignedTo: item.assignedTo ?? null,
      deadline: item.deadline ?? null,
      status: item.status,
      meetingTitle: item.meetingTitle ?? null,
    }))
  );
});

router.patch("/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(404).json({ error: "Action item not found" });
    return;
  }

  const parsed = UpdateActionItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const [existing] = await db
    .select({ id: actionItemsTable.id, meetingUserId: meetingsTable.userId })
    .from(actionItemsTable)
    .leftJoin(meetingsTable, eq(actionItemsTable.meetingId, meetingsTable.id))
    .where(eq(actionItemsTable.id, id));

  if (!existing || existing.meetingUserId !== req.user.id) {
    res.status(404).json({ error: "Action item not found" });
    return;
  }

  const updates: Partial<typeof actionItemsTable.$inferSelect> = {};
  if (parsed.data.status !== undefined) updates.status = parsed.data.status;
  if (parsed.data.task !== undefined && parsed.data.task !== null) updates.task = parsed.data.task;
  if (parsed.data.assignedTo !== undefined) updates.assignedTo = parsed.data.assignedTo;
  if (parsed.data.deadline !== undefined) updates.deadline = parsed.data.deadline;

  const [updated] = await db
    .update(actionItemsTable)
    .set(updates)
    .where(eq(actionItemsTable.id, id))
    .returning();

  const [meeting] = await db
    .select()
    .from(meetingsTable)
    .where(eq(meetingsTable.id, updated.meetingId));

  res.json({
    id: updated.id,
    meetingId: updated.meetingId,
    task: updated.task,
    assignedTo: updated.assignedTo ?? null,
    deadline: updated.deadline ?? null,
    status: updated.status,
    meetingTitle: meeting?.title ?? null,
  });
});

export default router;
