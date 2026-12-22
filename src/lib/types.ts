export type Skill = "api" | "ui" | "data" | "security";
export type Priority = 1 | 2 | 3;
export type UnassignedReason = "no_matching_skill" | "no_capacity";

export interface SeedAgent {
  id: string;
  name: string;
  skills: Skill[];
  capacityPoints: number;
}

export interface SeedRequest {
  id: string;
  title: string;
  priority: Priority;
  createdAt: string;
  skill: Skill;
  effortPoints: number;
  assignedAgentId?: string | null;
  unassignedReason?: UnassignedReason | null;
}

export interface SeedData {
  agents: SeedAgent[];
  requests: SeedRequest[];
}

export interface AgentWithCapacity {
  id: string;
  name: string;
  skills: Skill[];
  capacityPoints: number;
  usedCapacity: number;
  remainingCapacity: number;
}

export interface QueueRequest {
  id: string;
  title: string;
  priority: Priority;
  createdAt: string;
  skill: Skill;
  effortPoints: number;
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  unassignedReason: UnassignedReason | null;
}

export interface AssignmentRunResult {
  assignedCount: number;
  unassignedIds: string[];
  unassignedDetails: Array<{
    id: string;
    reason: UnassignedReason;
  }>;
}