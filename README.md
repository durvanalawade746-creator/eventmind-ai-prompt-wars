# EVENTMIND AI — The Power of Three. The Perfect Event.

Built for the **PromptWars x Syntax Squad** Hackathon.

## Overview
EVENTMIND AI is a futuristic, multi-agent event planning SaaS dashboard where three specialized AI agents collaborate to build, stress-test, and certify event plans:
1. **Mastermind** — Creates the strategic blueprint, pillars, and category budget weights.
2. **Workhorse** — Generates editable deliverables (run-of-show schedule, itemized budget, and phase-grouped checklist).
3. **Devil's Advocate** — Audits deliverables for budget overruns, schedule overlaps, catering ratios, and operational blind spots, forcing an automated revision loop before final approval.

## Features
- **10 Complete Interactive Views:** Landing Showcase, Dashboard, Create New Event, AI Agent Collaboration Room, Smart Event Schedule, Intelligent Budget Planner, Smart Checklist, Risk Detection Center, Event Reports, and Settings.
- **6 Supported Formats:** College Fests, Workshops, Birthdays, Weddings, Seminars, and Custom Events.
- **100% Editable & Persistent:** Inline edits to budgets, schedules, checklists, and risks automatically save to `localStorage`.
- **Live Audit & Auto-Revise:** Edit any budget or schedule block into an invalid state and run Devil's Advocate to catch and fix the issue live.
- **Optional Secure Gemini Backend:** Route planning requests through `server/index.js` so `GEMINI_API_KEY` stays server-side, or run offline with the built-in 3-Agent Engine.

## Getting Started

```bash
npm install
npm run dev
```

### Optional Live Gemini API Backend
1. Copy `.env.example` to `.env` and add your `GEMINI_API_KEY`.
2. Start the backend proxy in a separate terminal:
```bash
npm run server
```
3. In **Settings**, switch AI Engine Mode to **Secure Gemini API Backend** and click **Test Backend Connection**.
