import { NextResponse } from "next/server";
import { getAgents, getRequests } from "@/src/lib/assign";
import { getDb } from "@/src/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const agents = getAgents(db);
    const requests = getRequests(db);

    return NextResponse.json({ agents, requests });
  } catch (err) {
    console.error("GET /api/state failed:", err);
    return NextResponse.json({ error: "Failed to load Queue State" }, { status: 500 });
  }
}