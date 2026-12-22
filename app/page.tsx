"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type {
  AgentWithCapacity,
  AssignmentRunResult,
  Priority,
  QueueRequest,
  Skill,
} from "@/src/lib/types";

type AssignmentFilter = "all" | "assigned" | "unassigned";
type PriorityFilter = "all" | "1" | "2" | "3";

const SKILLS: Skill[] = ["api", "ui", "data", "security"];

function priorityLabel(p: Priority) {
  if (p === 1) return "P1 · High";
  if (p === 2) return "P2 · Medium";
  return "P3 · Low";
}

export default function HomePage() {
  const [agents, setAgents] = useState<AgentWithCapacity[]>([]);
  const [requests, setRequests] = useState<QueueRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("all");
  const [assignmentFilter, setAssignmentFilter] = useState<AssignmentFilter>("all");

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>(2);
  const [skill, setSkill] = useState<Skill>("api");
  const [effortPoints, setEffortPoints] = useState(2);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [runningAssignment, setRunningAssignment] = useState(false);
  const [runSummary, setRunSummary] = useState<AssignmentRunResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    setPageError(null);
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not load queue");
      }
      setAgents(data.agents ?? []);
      setRequests(data.requests ?? []);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : "Could not load queue");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const filteredRequests = useMemo(() => {
    return requests.filter((req) => {
      if (priorityFilter !== "all" && String(req.priority) !== priorityFilter) {
        return false;
      }
      if (assignmentFilter === "assigned" && !req.assignedAgentId) {
        return false;
      }
      if (assignmentFilter === "unassigned" && req.assignedAgentId) {
        return false;
      }
      return true;
    });
  }, [requests, priorityFilter, assignmentFilter]);

  async function handleCreateRequest(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      setFormError("Title must be 3 to 120 characters.");
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/req", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          priority,
          skill,
          effortPoints,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to add request.");
        return;
      }

      setTitle("");
      setFormSuccess(`Added ${data.request.id}: ${data.request.title}`);
      await loadState();
    } catch {
      setFormError("Network error while adding request.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRunAssignment() {
    setRunError(null);
    setRunningAssignment(true);
    try {
      const res = await fetch("/api/assign/run", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setRunError(data.error || "Failed to run assignment.");
        return;
      }
      setRunSummary(data.result);
      setAgents(data.agents ?? []);
      setRequests(data.requests ?? []);
    } catch {
      setRunError("Network error while running assignment.");
    } finally {
      setRunningAssignment(false);
    }
  }

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">QuickOps Queue</h1>
            <p className="text-sm text-zinc-600">
              Request triage and deterministic agent assignment
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunAssignment}
            disabled={runningAssignment || loading}
            className="w-full rounded-md bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            {runningAssignment ? "Running assignment..." : "Run assignment"}
          </button>
        </header>

        {runError && (
          <div className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
            {runError}
          </div>
        )}

        {runSummary && (
          <section className="rounded-md border border-zinc-200 bg-white p-4 text-sm">
            <p className="font-medium">
              Assignment run finished: {runSummary.assignedCount} assigned,{" "}
              {runSummary.unassignedDetails.length} unassigned.
            </p>
            {runSummary.unassignedDetails.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-zinc-700">
                {runSummary.unassignedDetails.map((item) => (
                  <li key={item.id}>
                    <span className="font-mono font-medium">{item.id}</span>:{" "}
                    <span className="font-mono">{item.reason}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="rounded-lg border border-zinc-200 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-baseline justify-between">
                <h2 className="font-semibold">
                  {agent.name} <span className="font-mono text-xs text-zinc-500">({agent.id})</span>
                </h2>
                <span className="text-xs font-medium text-zinc-700">
                  {agent.remainingCapacity} / {agent.capacityPoints} pts left
                </span>
              </div>
              <p className="mt-2 text-xs text-zinc-600">
                Skills: {agent.skills.join(", ")} · Used: {agent.usedCapacity} pts
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 sm:p-5">
          <h2 className="text-base font-semibold">Add Request</h2>
          <form onSubmit={handleCreateRequest} className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label htmlFor="title" className="block text-xs font-medium text-zinc-700">
                Title
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Fix webhook timeout"
                required
                minLength={3}
                maxLength={120}
                className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="priority" className="block text-xs font-medium text-zinc-700">
                Priority
              </label>
              <select
                id="priority"
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value) as Priority)}
                className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
              >
                <option value={1}>1 (High)</option>
                <option value={2}>2 (Medium)</option>
                <option value={3}>3 (Low)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="skill" className="block text-xs font-medium text-zinc-700">
                Skill
              </label>
              <select
                id="skill"
                value={skill}
                onChange={(e) => setSkill(e.target.value as Skill)}
                className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-zinc-900 focus:outline-none"
              >
                {SKILLS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-1">
              <label htmlFor="effort" className="block text-xs font-medium text-zinc-700">
                Effort
              </label>
              <input
                id="effort"
                type="number"
                min={1}
                max={5}
                value={effortPoints}
                onChange={(e) => setEffortPoints(Number(e.target.value))}
                required
                className="mt-1 w-full rounded-md border border-zinc-300 px-2.5 py-2 text-sm focus:border-zinc-900 focus:outline-none"
              />
            </div>

            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                disabled={creating}
                className="w-full rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                {creating ? "Adding..." : "Add request"}
              </button>
            </div>
          </form>

          {formError && <p className="mt-2 text-xs text-red-700">{formError}</p>}
          {formSuccess && <p className="mt-2 text-xs text-emerald-700">{formSuccess}</p>}
        </section>

        <section className="rounded-lg border border-zinc-200 bg-white p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-semibold">
              Requests ({filteredRequests.length}
              {filteredRequests.length !== requests.length ? ` of ${requests.length}` : ""})
            </h2>

            <div className="flex flex-wrap gap-2">
              <label className="flex items-center gap-1.5 text-xs text-zinc-700">
                <span>Priority:</span>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
                  className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All</option>
                  <option value="1">P1 (High)</option>
                  <option value="2">P2 (Medium)</option>
                  <option value="3">P3 (Low)</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5 text-xs text-zinc-700">
                <span>Status:</span>
                <select
                  value={assignmentFilter}
                  onChange={(e) => setAssignmentFilter(e.target.value as AssignmentFilter)}
                  className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  <option value="all">All</option>
                  <option value="assigned">Assigned</option>
                  <option value="unassigned">Unassigned</option>
                </select>
              </label>
            </div>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-zinc-500">Loading queue...</p>
          ) : pageError ? (
            <p className="mt-4 text-sm text-red-700">{pageError}</p>
          ) : filteredRequests.length === 0 ? (
            <p className="mt-4 text-sm text-zinc-500">No requests match the current filters.</p>
          ) : (
            <>
              {/* Cards for narrow screens so text never squeezes horizontally */}
              <div className="mt-4 space-y-3 md:hidden">
                {filteredRequests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-md border border-zinc-200 p-3 text-sm space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-zinc-600">{req.id}</span>
                      <span className="text-xs font-medium">{priorityLabel(req.priority)}</span>
                    </div>
                    <p className="font-medium text-zinc-900">{req.title}</p>
                    <p className="text-xs text-zinc-600">
                      Skill: <span className="font-mono">{req.skill}</span> · Effort:{" "}
                      {req.effortPoints} pts
                    </p>
                    <div className="pt-1 text-xs">
                      {req.assignedAgentId ? (
                        <span className="font-medium text-emerald-800">
                          Assigned: {req.assignedAgentName ?? req.assignedAgentId} ({req.assignedAgentId})
                        </span>
                      ) : req.unassignedReason ? (
                        <span className="font-mono text-amber-800">
                          Unassigned ({req.unassignedReason})
                        </span>
                      ) : (
                        <span className="text-zinc-500">Unassigned (pending run)</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Table for desktop screens */}
              <div className="mt-4 hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                      <th className="py-2 pr-3 font-medium">ID</th>
                      <th className="py-2 pr-3 font-medium">Title</th>
                      <th className="py-2 pr-3 font-medium">Priority</th>
                      <th className="py-2 pr-3 font-medium">Skill</th>
                      <th className="py-2 pr-3 font-medium">Effort</th>
                      <th className="py-2 font-medium">Assignment / Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredRequests.map((req) => (
                      <tr key={req.id} className="align-top">
                        <td className="py-2.5 pr-3 font-mono text-xs text-zinc-600">{req.id}</td>
                        <td className="py-2.5 pr-3 font-medium">{req.title}</td>
                        <td className="py-2.5 pr-3 text-xs">{priorityLabel(req.priority)}</td>
                        <td className="py-2.5 pr-3 font-mono text-xs">{req.skill}</td>
                        <td className="py-2.5 pr-3 text-xs">{req.effortPoints}</td>
                        <td className="py-2.5 text-xs">
                          {req.assignedAgentId ? (
                            <span className="font-medium text-emerald-800">
                              {req.assignedAgentName ?? req.assignedAgentId} ({req.assignedAgentId})
                            </span>
                          ) : req.unassignedReason ? (
                            <span className="font-mono text-amber-800">
                              unassigned: {req.unassignedReason}
                            </span>
                          ) : (
                            <span className="text-zinc-500">unassigned</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}