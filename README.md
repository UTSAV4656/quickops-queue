# QuickOps Queue

Small request triage and assignment queue built with Next.js (App Router), TypeScript, and SQLite (`better-sqlite3`).

# Setup and Running Locally

1. Install dependencies:
```bash
    npm install

2. Start the dev server:
```bash
    npm run dev

3. Open http://localhost:3000 in your browser.

On first run, the SQLite database is created and seeded from data/seed.json (A1–A3 agents and R101–R109 requests). Seed loading is idempotent so restarting the server keeps existing data and assignments.

# API Endpoints
GET /api/state — Returns current agents (with used and remaining Capacity) and all requests.

POST /api/req — Validates and Creates a new request (title, priority, skill, effortPoints).

POST /api/assign/run — Runs deterministic assignment for unassigned requests and returns a summary along with updated agents and requests.

# Running Tests

```bash
    npm test

## Design Notes
Deterministic & idempotent assignment: Unassigned requests are processed in priority order (1 before 2 before 3), then creation order. Only agents with the required skill and enough remaining capacity (usedCapacity + effortPoints <= capacityPoints) are eligible, breaking ties deterministically by agent order/ID. Re-running assignment without new requests leaves existing assignments untouched.

Unassigned reasons: Requests that cannot be placed stay unassigned with no_matching_skill when no agent has the required skill, or no_capacity when matching-skill agents don't have enough points left.

Persistence: SQLite stores agents and requests on disk so additions and assignments survive server restarts.