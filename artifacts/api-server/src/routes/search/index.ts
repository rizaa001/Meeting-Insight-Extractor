import { Router, type IRouter, type Request, type Response } from "express";
import { db } from "@workspace/db";
import { meetingsTable, actionItemsTable } from "@workspace/db";
import { or, ilike } from "drizzle-orm";

const router: IRouter = Router();

router.get("/", async (req: Request, res: Response) => {
  const q = req.query.q as string;
  if (!q || q.trim().length === 0) {
    res.json({ meetings: [], actionItems: [] });
    return;
  }

  const searchTerm = `%${q.trim()}%`;

  const meetings = await db
    .select()
    .from(meetingsTable)
    .where(
      or(
        ilike(meetingsTable.title, searchTerm),
        ilike(meetingsTable.transcript, searchTerm),
        ilike(meetingsTable.summary, searchTerm),
      )
    );

  const actionItems = await db
    .select()
    .from(actionItemsTable)
    .where(
      or(
        ilike(actionItemsTable.task, searchTerm),
        ilike(actionItemsTable.assignedTo, searchTerm),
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
