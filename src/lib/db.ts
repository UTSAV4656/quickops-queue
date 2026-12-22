import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import seedData from "../../data/seed.json";
import type { SeedData } from "./types";

const dbs = new Map<string, Database.Database>();

export function getDbPath() {
  return process.env.QUICKOPS_DB_PATH || path.join(process.cwd(), "data", "ops-queue.db");
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agents (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      skills TEXT NOT NULL,
      capacity_points INTEGER NOT NULL CHECK (capacity_points >= 0)
    );

    CREATE TABLE IF NOT EXISTS requests (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      priority INTEGER NOT NULL CHECK (priority IN (1, 2, 3)),
      created_at TEXT NOT NULL,
      skill TEXT NOT NULL CHECK (skill IN ('api', 'ui', 'data', 'security')),
      effort_points INTEGER NOT NULL CHECK (effort_points BETWEEN 1 AND 5),
      assigned_agent_id TEXT REFERENCES agents(id),
      unassigned_reason TEXT CHECK (unassigned_reason IN ('no_matching_skill', 'no_capacity'))
    );
  `);
}

function seedOnce(db: Database.Database, seed: SeedData) {
  const agentCount = (db.prepare("SELECT COUNT(*) AS n FROM agents").get() as { n: number }).n;
  const requestCount = (db.prepare("SELECT COUNT(*) AS n FROM requests").get() as { n: number }).n;

  const insertAgent = db.prepare(
    "INSERT OR IGNORE INTO agents (id, name, skills, capacity_points) VALUES (?, ?, ?, ?)"
  );
  const insertRequest = db.prepare(
    `INSERT OR IGNORE INTO requests
      (id, title, priority, created_at, skill, effort_points, assigned_agent_id, unassigned_reason)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );

  // Only seed when a table is empty so restarts keep edits and new items.
  db.transaction(() => {
    if (agentCount === 0) {
      for (const a of seed.agents) {
        insertAgent.run(a.id, a.name, JSON.stringify(a.skills), a.capacityPoints);
      }
    }
    if (requestCount === 0) {
      for (const r of seed.requests) {
        insertRequest.run(
          r.id,
          r.title,
          r.priority,
          r.createdAt,
          r.skill,
          r.effortPoints,
          r.assignedAgentId ?? null,
          r.unassignedReason ?? null
        );
      }
    }
  })();
}

export function getDb(dbPath = getDbPath()) {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const cached = dbs.get(dbPath);
  if (cached) return cached;

  const db = new Database(dbPath);
  db.pragma("foreign_keys = ON");
  initSchema(db);
  seedOnce(db, seedData as SeedData);

  dbs.set(dbPath, db);
  return db;
}

export function closeDb(dbPath?: string) {
  if (dbPath) {
    const db = dbs.get(dbPath);
    if (db) {
      db.close();
      dbs.delete(dbPath);
    }
    return;
  }
  for (const db of dbs.values()) db.close();
  dbs.clear();
}