import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { meetingsTable, actionItemsTable } from "@workspace/db";
import { or, ilike, and, eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const q = req.query.q as string;
  if (!q || q.trim().length === 0) {
    res.json({ meetings: [], actionItems: [] });
    return;
  }

  const userId = req.user.id;
  const searchTerm = `%${q.trim()}%`;

  const meetings = await db
    .select()
    .from(meetingsTable)
    .where(
      and(
        eq(meetingsTable.userId, userId),
        or(
          ilike(meetingsTable.title, searchTerm),
          ilike(meetingsTable.transcript, searchTerm),
          ilike(meetingsTable.summary, searchTerm),
        )
      )
    );

  const actionItems = await db
    .select({
      id: actionItemsTable.id,
      meetingId: actionItemsTable.meetingId,
      task: actionItemsTable.task,
      assignedTo: actionItemsTable.assignedTo,
      deadline: actionItemsTable.deadline,
      status: actionItemsTable.status,
    })
    .from(actionItemsTable)
    .leftJoin(meetingsTable, eq(actionItemsTable.meetingId, meetingsTable.id))
    .where(
      and(
        eq(meetingsTable.userId, userId),
        or(
          ilike(actionItemsTable.task, searchTerm),
          ilike(actionItemsTable.assignedTo, searchTerm),
        )
      )
    );

  res.json({
    meetings: meetings.map((m) => ({
      id: m.id,
      title: m.title,
      createdAt: m.createdAt.toISOString(),
      audioFileUrl: m.audioFileUrl ?? null,
      transcript: m.transcript ?? null,
      summary: m.summary ?? null,
      participants: m.participants ?? null,
      status: m.status,
    })),
    actionItems: actionItems.map((a) => ({
      id: a.id,
      meetingId: a.meetingId,
      task: a.task,
      assignedTo: a.assignedTo ?? null,
      deadline: a.deadline ?? null,
      status: a.status,
      meetingTitle: null,
    })),
  });
});

export default router;
