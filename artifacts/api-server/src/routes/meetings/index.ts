import { Router, type IRouter, type Request, type Response } from "express";
import multer from "multer";
import { db } from "@workspace/db";
import { meetingsTable, actionItemsTable, decisionsTable, topicsTable } from "@workspace/db";
import { eq, desc, and } from "drizzle-orm";
import {
  CreateMeetingBody,
} from "@workspace/api-zod";
import OpenAI from "openai";
import fs from "fs";
import path from "path";
import os from "os";

const router: IRouter = Router();

const openai = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
});

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadDir = path.join(os.tmpdir(), "meeting-uploads");
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["audio/mpeg", "audio/wav", "audio/x-m4a", "audio/mp4", "audio/m4a", "audio/ogg", "audio/webm"];
    if (allowed.includes(file.mimetype) || file.originalname.match(/\.(mp3|wav|m4a|ogg|webm)$/i)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Allowed: mp3, wav, m4a"));
    }
  },
});

function formatMeeting(m: typeof meetingsTable.$inferSelect) {
  return {
    id: m.id,
    title: m.title,
    createdAt: m.createdAt.toISOString(),
    audioFileUrl: m.audioFileUrl ?? null,
    transcript: m.transcript ?? null,
    summary: m.summary ?? null,
    participants: m.participants ?? null,
    status: m.status,
  };
}

router.get("/stats", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const userId = req.user.id;

  const meetings = await db.select().from(meetingsTable).where(eq(meetingsTable.userId, userId));
  const meetingIds = meetings.map((m) => m.id);

  let pendingCount = 0;
  let completedCount = 0;
  let recentDecisions: Array<{ id: number; meetingId: number; decisionText: string }> = [];

  if (meetingIds.length > 0) {
    const actionItems = await db
      .select()
      .from(actionItemsTable)
      .where(
        eq(actionItemsTable.meetingId, meetingIds[0])
      );

    const allActionItems = await Promise.all(
      meetingIds.map((mid) =>
        db.select().from(actionItemsTable).where(eq(actionItemsTable.meetingId, mid))
      )
    ).then((results) => results.flat());

    pendingCount = allActionItems.filter((a) => a.status === "pending").length;
    completedCount = allActionItems.filter((a) => a.status === "completed").length;

    const allDecisions = await Promise.all(
      meetingIds.map((mid) =>
        db.select().from(decisionsTable).where(eq(decisionsTable.meetingId, mid))
      )
    ).then((results) => results.flat());

    recentDecisions = allDecisions
      .sort((a, b) => b.id - a.id)
      .slice(0, 5)
      .map((d) => ({ id: d.id, meetingId: d.meetingId, decisionText: d.decisionText }));
  }

  res.json({
    totalMeetings: meetings.length,
    pendingActionItems: pendingCount,
    completedActionItems: completedCount,
    recentDecisions,
  });
});

router.get("/", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const meetings = await db
    .select()
    .from(meetingsTable)
    .where(eq(meetingsTable.userId, req.user.id))
    .orderBy(desc(meetingsTable.createdAt));
  res.json(meetings.map(formatMeeting));
});

router.post("/", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = CreateMeetingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { title, transcript } = parsed.data;

  const [meeting] = await db
    .insert(meetingsTable)
    .values({ userId: req.user.id, title, transcript: transcript ?? null, status: "pending" })
    .returning();

  res.status(201).json(formatMeeting(meeting));
});

router.get("/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }

  const [meeting] = await db
    .select()
    .from(meetingsTable)
    .where(and(eq(meetingsTable.id, id), eq(meetingsTable.userId, req.user.id)));
  if (!meeting) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }

  const actionItems = await db.select().from(actionItemsTable).where(eq(actionItemsTable.meetingId, id));
  const decisions = await db.select().from(decisionsTable).where(eq(decisionsTable.meetingId, id));
  const topics = await db.select().from(topicsTable).where(eq(topicsTable.meetingId, id));

  res.json({
    ...formatMeeting(meeting),
    actionItems: actionItems.map((a) => ({
      id: a.id,
      meetingId: a.meetingId,
      task: a.task,
      assignedTo: a.assignedTo ?? null,
      deadline: a.deadline ?? null,
      status: a.status,
      meetingTitle: null,
    })),
    decisions: decisions.map((d) => ({
      id: d.id,
      meetingId: d.meetingId,
      decisionText: d.decisionText,
    })),
    topics: topics.map((t) => ({
      id: t.id,
      meetingId: t.meetingId,
      topicName: t.topicName,
    })),
  });
});

router.delete("/:id", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }
  const [existing] = await db
    .select()
    .from(meetingsTable)
    .where(and(eq(meetingsTable.id, id), eq(meetingsTable.userId, req.user.id)));
  if (!existing) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }
  await db.delete(meetingsTable).where(eq(meetingsTable.id, id));
  res.json({ success: true });
});

router.post("/:id/analyze", async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }

  const [meeting] = await db
    .select()
    .from(meetingsTable)
    .where(and(eq(meetingsTable.id, id), eq(meetingsTable.userId, req.user.id)));
  if (!meeting) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }
  if (!meeting.transcript) {
    res.status(400).json({ error: "Meeting has no transcript to analyze" });
    return;
  }

  await db.update(meetingsTable).set({ status: "analyzing" }).where(eq(meetingsTable.id, id));

  try {
    const prompt = `You are an expert meeting analyst. Analyze the following meeting transcript and extract structured insights.

Transcript:
${meeting.transcript}

Respond with a JSON object in exactly this format:
{
  "summary": "A concise 2-3 paragraph summary of the meeting",
  "participants": "Comma-separated list of participant names mentioned (or 'Not mentioned' if none)",
  "action_items": [
    {
      "task": "Description of the task",
      "assigned_to": "Person responsible or null",
      "deadline": "Deadline if mentioned or null"
    }
  ],
  "decisions": [
    "Decision text 1",
    "Decision text 2"
  ],
  "topics": [
    "Topic 1",
    "Topic 2"
  ]
}

Only respond with valid JSON. No markdown code blocks. No explanations.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4o",
      max_completion_tokens: 8192,
      messages: [{ role: "user", content: prompt }],
    });

    const content = completion.choices[0]?.message?.content ?? "{}";
    let analysis: {
      summary?: string;
      participants?: string;
      action_items?: Array<{ task: string; assigned_to?: string | null; deadline?: string | null }>;
      decisions?: string[];
      topics?: string[];
    };
    try {
      analysis = JSON.parse(content);
    } catch {
      analysis = {};
    }

    await db
      .update(meetingsTable)
      .set({
        summary: analysis.summary ?? null,
        participants: analysis.participants ?? null,
        status: "completed",
      })
      .where(eq(meetingsTable.id, id));

    await db.delete(actionItemsTable).where(eq(actionItemsTable.meetingId, id));
    await db.delete(decisionsTable).where(eq(decisionsTable.meetingId, id));
    await db.delete(topicsTable).where(eq(topicsTable.meetingId, id));

    if (analysis.action_items && analysis.action_items.length > 0) {
      await db.insert(actionItemsTable).values(
        analysis.action_items.map((item) => ({
          meetingId: id,
          task: item.task,
          assignedTo: item.assigned_to ?? null,
          deadline: item.deadline ?? null,
          status: "pending",
        }))
      );
    }

    if (analysis.decisions && analysis.decisions.length > 0) {
      await db.insert(decisionsTable).values(
        analysis.decisions.map((d) => ({ meetingId: id, decisionText: d }))
      );
    }

    if (analysis.topics && analysis.topics.length > 0) {
      await db.insert(topicsTable).values(
        analysis.topics.map((t) => ({ meetingId: id, topicName: t }))
      );
    }

    const [updatedMeeting] = await db.select().from(meetingsTable).where(eq(meetingsTable.id, id));
    const actionItems = await db.select().from(actionItemsTable).where(eq(actionItemsTable.meetingId, id));
    const decisions = await db.select().from(decisionsTable).where(eq(decisionsTable.meetingId, id));
    const topics = await db.select().from(topicsTable).where(eq(topicsTable.meetingId, id));

    res.json({
      ...formatMeeting(updatedMeeting),
      actionItems: actionItems.map((a) => ({
        id: a.id,
        meetingId: a.meetingId,
        task: a.task,
        assignedTo: a.assignedTo ?? null,
        deadline: a.deadline ?? null,
        status: a.status,
        meetingTitle: null,
      })),
      decisions: decisions.map((d) => ({ id: d.id, meetingId: d.meetingId, decisionText: d.decisionText })),
      topics: topics.map((t) => ({ id: t.id, meetingId: t.meetingId, topicName: t.topicName })),
    });
  } catch (err) {
    await db.update(meetingsTable).set({ status: "failed" }).where(eq(meetingsTable.id, id));
    console.error("Analysis failed:", err);
    res.status(500).json({ error: "AI analysis failed" });
  }
});

router.post("/:id/transcribe", upload.single("audio"), async (req: Request, res: Response) => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const id = parseInt(req.params.id);
  if (isNaN(id)) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }

  const [meeting] = await db
    .select()
    .from(meetingsTable)
    .where(and(eq(meetingsTable.id, id), eq(meetingsTable.userId, req.user.id)));
  if (!meeting) {
    res.status(404).json({ error: "Meeting not found" });
    return;
  }

  if (!req.file) {
    res.status(400).json({ error: "No audio file uploaded" });
    return;
  }

  await db.update(meetingsTable).set({ status: "transcribing" }).where(eq(meetingsTable.id, id));

  try {
    const fileStream = fs.createReadStream(req.file.path);
    const transcription = await openai.audio.transcriptions.create({
      file: fileStream,
      model: "gpt-4o-mini-transcribe",
      response_format: "json",
    });

    const transcript = transcription.text;

    await db
      .update(meetingsTable)
      .set({ transcript, audioFileUrl: req.file.originalname, status: "pending" })
      .where(eq(meetingsTable.id, id));

    fs.unlink(req.file.path, () => {});

    const [updated] = await db.select().from(meetingsTable).where(eq(meetingsTable.id, id));
    res.json(formatMeeting(updated));
  } catch (err) {
    await db.update(meetingsTable).set({ status: "failed" }).where(eq(meetingsTable.id, id));
    if (req.file) fs.unlink(req.file.path, () => {});
    console.error("Transcription failed:", err);
    res.status(500).json({ error: "Audio transcription failed" });
  }
});

export default router;
