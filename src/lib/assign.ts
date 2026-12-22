import type Database from "better-sqlite3";
import type {
  AgentWithCapacity,
  AssignmentRunResult,
  Priority,
  QueueRequest,
  Skill,
  UnassignedReason,
} from "./types";

interface AgentRow {
  id: string;
  name: string;
  skills: string;
  capacity_points: number;
}

interface RequestRow {
  id: string;
  title: string;
  priority: number;
  created_at: string;
  skill: string;
  effort_points: number;
  assigned_agent_id: string | null;
  unassigned_reason: string | null;
  assigned_agent_name?: string | null;
}

export function getAgents(db: Database.Database): AgentWithCapacity[] {
  const rows = db
    .prepare("SELECT id, name, skills, capacity_points FROM agents ORDER BY id ASC")
    .all() as AgentRow[];

  const usedRows = db
    .prepare(
      `SELECT assigned_agent_id AS agent_id, COALESCE(SUM(effort_points), 0) AS used
       FROM requests
       WHERE assigned_agent_id IS NOT NULL
       GROUP BY assigned_agent_id`
    )
    .all() as Array<{ agent_id: string; used: number }>;

  const usedMap = new Map(usedRows.map((row) => [row.agent_id, Number(row.used)]));

  return rows.map((row) => {
    const usedCapacity = usedMap.get(row.id) ?? 0;
    return {
      id: row.id,
      name: row.name,
      skills: JSON.parse(row.skills) as Skill[],
      capacityPoints: row.capacity_points,
      usedCapacity,
      remainingCapacity: row.capacity_points - usedCapacity,
    };
  });
}

export function getRequests(db: Database.Database): QueueRequest[] {
  const rows = db
    .prepare(
      `SELECT
         r.id,
         r.title,
         r.priority,
         r.created_at,
         r.skill,
         r.effort_points,
         r.assigned_agent_id,
         r.unassigned_reason,
         a.name AS assigned_agent_name
       FROM requests r
       LEFT JOIN agents a ON a.id = r.assigned_agent_id
       ORDER BY r.priority ASC, r.created_at ASC, r.id ASC`
    )
    .all() as RequestRow[];

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    priority: row.priority as Priority,
    createdAt: row.created_at,
    skill: row.skill as Skill,
    effortPoints: row.effort_points,
    assignedAgentId: row.assigned_agent_id,
    assignedAgentName: row.assigned_agent_name ?? null,
    unassignedReason: row.unassigned_reason as UnassignedReason | null,
  }));
}

export function runAssignments(db: Database.Database): AssignmentRunResult {
  return db.transaction((): AssignmentRunResult => {
    const agents = getAgents(db);
    // Track live remaining points across already-assigned work plus picks made in this run.
    const remainingCapacity = new Map<string, number>();
    const availableSkills = new Set<Skill>();

    for (const agent of agents) {
      remainingCapacity.set(agent.id, agent.remainingCapacity);
      for (const skill of agent.skills) availableSkills.add(skill);
    }

    const pending = db
      .prepare(
        `SELECT id, title, priority, created_at, skill, effort_points
         FROM requests
         WHERE assigned_agent_id IS NULL
         ORDER BY priority ASC, created_at ASC, id ASC`
      )
      .all() as RequestRow[];

    const assignStmt = db.prepare(
      "UPDATE requests SET assigned_agent_id = ?, unassigned_reason = NULL WHERE id = ?"
    );
    const failStmt = db.prepare(
      "UPDATE requests SET assigned_agent_id = NULL, unassigned_reason = ? WHERE id = ?"
    );

    let assignedCount = 0;
    const unassignedDetails: Array<{ id: string; reason: UnassignedReason }> = [];

    for (const req of pending) {
      const skill = req.skill as Skill;
      const candidates = agents
        .filter((agent) => {
          const rem = remainingCapacity.get(agent.id) ?? 0;
          return agent.skills.includes(skill) && rem >= req.effort_points;
        })
        .map((agent) => ({
          agent,
          leftAfter: (remainingCapacity.get(agent.id) ?? 0) - req.effort_points,
        }))
        .sort((a, b) => {
          if (b.leftAfter !== a.leftAfter) return b.leftAfter - a.leftAfter;
          return a.agent.id.localeCompare(b.agent.id);
        });

      if (candidates.length > 0) {
        const picked = candidates[0];
        remainingCapacity.set(picked.agent.id, picked.leftAfter);
        assignStmt.run(picked.agent.id, req.id);
        assignedCount += 1;
      } else {
        const unassignedReason: UnassignedReason = availableSkills.has(skill)
          ? "no_capacity"
          : "no_matching_skill";
        failStmt.run(unassignedReason, req.id);
        unassignedDetails.push({ id: req.id, reason: unassignedReason });
      }
    }

    return {
      assignedCount,
      unassignedIds: unassignedDetails.map((item) => item.id),
      unassignedDetails,
    };
  })();
}