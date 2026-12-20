# Bubble v2.0 — plan (agreed 20 Dec 2026, before build)

North Star: Bubble is your agent that does things for you, locally. It finishes the task in the conversation wherever a company's agent allows it.

## Rules carried forward (audit of everything agreed)
- On-device: the LLM, memory, preferences and results stay on the device. No server compute, sessions or storage. Free, OS-agnostic, one link, no install.
- The on-device LLM stays at the core; code is the harness (memory, guardrails, rules, evals) that checks and executes what the LLM proposes. Model picked by device capability, never by OS name. No public claim of "Bubble's own model" until fine-tuned.
- Fulfilment only through companies' agents over MCP / A2A. Never a browser session driven on the user's behalf. Never a session in remote infra.
- Bubble knows no domain. It does not encode insurance, retail, travel or banking knowledge; it reads each agent's tools and acts through them.
- Nothing about the user leaves the device except details the user types for a booking, sent to that company's agent after an explicit Confirm.
- Money: Bubble never holds or moves money. The user pays on the company's own page. No spend permissions.
- Sign-in: only when the company's agent requires it, at the last possible step (only first when the agent answers nothing without it, and then only when the user names that company). Bubble never sees or types passwords; the company's own sign-in page opens, Bubble keeps only the resulting key on the device. A short note explains why sign-in is needed and that Bubble stores nothing on any server.
- Every redirect lands on the exact item, never a home page.
- Discovery of open agents is exhaustive and verified (sweep of 20 Dec: 98,513 registry servers, 69,215 tested; 5,759 A2A agents).
- Unknown-operator agents: search only, source labelled, no bookings until the operator is verified.
- User-facing language says "agents", not "MCPs". Terminology: vertical agents evolve from MCP (tools) to A2A (goal-taking agents).
- Before going live: full scenario matrix (Chromium + iPhone engine, with and without intelligence), unit tests, run300; then GitHub, CHANGELOG, thesis doc + PDF. Report live test opens. Counter excludes testers (?t=1).

## v2.0 scope
1. Generic agent runtime: read any agent's tool list; the LLM proposes a tool call; the harness validates it against the tool's schema; read-only tools run freely; any tool not marked read-only needs the user's Confirm, showing exactly what will be sent.
2. Completed tasks first where open: AbhiBus (search, seats, quote, hold, pay link, ticket); Shop (search, checkout prefilled, pay on store page).
3. New open agents: Kiwi.com (flights, exact-itinerary links), plus the verified open India agents from the sweep.
4. Optional sign-in flow (standard OAuth with PKCE, from the phone) for agents that need it, e.g. Zomato, offered only when the user names it.
5. Exact-item links everywhere, including the train Book link.

## Open decision (needs Swapnil)
Existing hand-built flows (flows.js) encode domain knowledge, which conflicts with "Bubble knows no domain". Proposal: new agents go only through the generic runtime; the hand-built flows stay as-is until the generic runtime matches them on the scenario matrix, then retire.
