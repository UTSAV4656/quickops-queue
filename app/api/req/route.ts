import { NextResponse } from "next/server";
import { getDb } from "@/src/lib/db";
import type { Priority, QueueRequest, Skill } from "@/src/lib/types";

const VALID_SKILLS = new Set<Skill>(["api", "ui", "data", "security"]);
const VALID_PRIORITIES = new Set<number>([1, 2, 3]);

function nextRequestId(db: ReturnType<typeof getDb>): string {
  const rows = db.prepare("SELECT id FROM requests").all() as Array<{ id: string }>;
  let maxNum = 109;

  for (const row of rows) {
    const match = /^R(\d+)$/.exec(row.id);
    if (match) {
      const n = Number(match[1]);
      if (n > maxNum) maxNum = n;
    }
  }

  return `R${maxNum + 1}`;
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Request body Must be an Object" }, { status: 400 });
  }

  const raw = body as Record<string, unknown>;
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const priority = raw.priority;
  const skill = raw.skill;
  const effortPoints = raw.effortPoints;

  if (title.length < 3 || title.length > 120) {
    return NextResponse.json(
      { error: "Title must be Between 3 and 120 Characters" },
      { status: 400 }
    );
  }

  if (typeof priority !== "number" || !Number.isInteger(priority) || !VALID_PRIORITIES.has(priority)) {
    return NextResponse.json({ error: "Priority must be 1, 2, or 3" }, { status: 400 });
  }

  if (typeof skill !== "string" || !VALID_SKILLS.has(skill as Skill)) {
    return NextResponse.json(
      { error: "Skill must be One of: api, ui, data, security" },
      { status: 400 }
    );
  }

  if (
    typeof effortPoints !== "number" ||
    !Number.isInteger(effortPoints) ||
    effortPoints < 1 ||
    effortPoints > 5
  ) {
    return NextResponse.json(
      { error: "Effort Points must be an Integer between 1 and 5" },
      { status: 400 }
    );
  }

  try {
    const db = getDb();
    const id = nextRequestId(db);
    const createdAt = new Date().toISOString();

    db.prepare(
      `INSERT INTO requests
        (id, title, priority, created_at, skill, effort_points, assigned_agent_id, unassigned_reason)
       VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)`
    ).run(id, title, priority, createdAt, skill, effortPoints);

    const created: QueueRequest = {
      id,
      title,
      priority: priority as Priority,
      createdAt,
      skill: skill as Skill,
      effortPoints,
      assignedAgentId: null,
      assignedAgentName: null,
      unassignedReason: null,
    };

    return NextResponse.json({ request: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/requests failed:", err);
    return NextResponse.json({ error: "Failed to Create Request" }, { status: 500 });
  }
}