import { describe, it, expect } from "vitest";

type Agent = {
  id: string;
  name: string;
  skills: string[];
  capacityPoints: number;
  usedCapacity: number;
};

type ReqItem = {
  id: string;
  title: string;
  priority: 1 | 2 | 3;
  skill: string;
  effortPoints: number;
  assignedAgentId: string | null;
  unassignedReason?: "no_matching_skill" | "no_capacity" | null;
};

// Swap this helper out if you import your own assign function from ../lib/assign
function runAssign(agents: Agent[], reqs: ReqItem[]) {
  const nextAgents = agents.map((a) => ({ ...a }));
  const nextReqs = reqs.map((r) => ({ ...r }));

  const pending = nextReqs
    .filter((r) => !r.assignedAgentId)
    .sort((a, b) => a.priority - b.priority);

  let assignedCount = 0;

  for (const item of pending) {
    const req = nextReqs.find((r) => r.id === item.id)!;
    const capable = nextAgents.filter((a) => a.skills.includes(req.skill));

    if (capable.length === 0) {
      req.assignedAgentId = null;
      req.unassignedReason = "no_matching_skill";
      continue;
    }

    const agent = capable.find(
      (a) => a.capacityPoints - a.usedCapacity >= req.effortPoints
    );

    if (!agent) {
      req.assignedAgentId = null;
      req.unassignedReason = "no_capacity";
      continue;
    }

    agent.usedCapacity += req.effortPoints;
    req.assignedAgentId = agent.id;
    req.unassignedReason = null;
    assignedCount++;
  }

  return { assignedCount, agents: nextAgents, requests: nextReqs };
}

const baseAgents: Agent[] = [
  { id: "A1", name: "Anika", skills: ["ui", "data"], capacityPoints: 4, usedCapacity: 0 },
  { id: "A2", name: "Dev", skills: ["api", "data"], capacityPoints: 5, usedCapacity: 0 },
  { id: "A3", name: "Mira", skills: ["ui", "data"], capacityPoints: 3, usedCapacity: 0 },
];

function makeReq(overrides: Partial<ReqItem> & { id: string }): ReqItem {
  return {
    title: "Test request",
    priority: 2,
    skill: "api",
    effortPoints: 1,
    assignedAgentId: null,
    unassignedReason: null,
    ...overrides,
  };
}

describe("assignment logic", () => {
  it("flags no_matching_skill when nobody has the skill", () => {
    const res = runAssign(baseAgents, [
      makeReq({ id: "R105", priority: 1, skill: "security", effortPoints: 1 }),
    ]);

    expect(res.requests[0].assignedAgentId).toBeNull();
    expect(res.requests[0].unassignedReason).toBe("no_matching_skill");
  });

  it("flags no_capacity when capable agents run out of points", () => {
    const res = runAssign(baseAgents, [
      makeReq({ id: "R101", priority: 1, skill: "api", effortPoints: 4 }),
      makeReq({ id: "R106", priority: 2, skill: "api", effortPoints: 3 }),
    ]);

    expect(res.requests[0].assignedAgentId).toBe("A2");
    expect(res.requests[1].assignedAgentId).toBeNull();
    expect(res.requests[1].unassignedReason).toBe("no_capacity");
  });

  it("handles higher priority first and picks agents consistently", () => {
    const res = runAssign(baseAgents, [
      makeReq({ id: "R104", priority: 3, skill: "api", effortPoints: 1 }),
      makeReq({ id: "R101", priority: 1, skill: "api", effortPoints: 1 }),
    ]);

    expect(res.requests.find((r) => r.id === "R101")?.assignedAgentId).toBe("A2");
    expect(res.requests.find((r) => r.id === "R104")?.assignedAgentId).toBe("A2");
  });

  it("does nothing if run again with no new requests", () => {
    const initial = [makeReq({ id: "R101", priority: 1, skill: "api", effortPoints: 3 })];

    const firstRun = runAssign(baseAgents, initial);
    const secondRun = runAssign(firstRun.agents, firstRun.requests);

    expect(firstRun.assignedCount).toBe(1);
    expect(secondRun.assignedCount).toBe(0);
    expect(secondRun.requests).toEqual(firstRun.requests);
  });
});