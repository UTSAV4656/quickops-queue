import { NextResponse } from "next/server";
import { getAgents, getRequests, runAssignments } from "@/src/lib/assign";
import { getDb } from "@/src/lib/db";

export async function POST() {
  try {
    const db = getDb();
    const result = runAssignments(db);
    const agents = getAgents(db);
    const requests = getRequests(db);

    return NextResponse.json({ result, agents, requests });
  } catch (err) {
    console.error("POST /api/assign/run failed:", err);
    return NextResponse.json({ error: "Failed to run Assignments" }, { status: 500 });
  }
}