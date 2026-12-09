import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Load .env manually so no extra backend packages are required
function loadEnv() {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadEnv();

const PORT = Number(process.env.PORT || 8787);
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(payload));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new Error('Invalid JSON payload'));
      }
    });
    req.on('error', reject);
  });
}

function buildCollaborationPrompt(input) {
  const prefs = input.budgetPreferences || {};
  const req = input.requirements || {};
  return `You are the EVENTMIND AI multi-agent orchestrator. Three specialized agents must collaborate to plan an event and return ONLY valid JSON matching the exact schema below.

Event Input (Use EVERY detail strictly — do not invent unrelated themes or times):
- Event Name: ${input.title}
- Event Type: ${input.type}${input.customTypeName ? ` (${input.customTypeName})` : ''}
- Date: ${input.date}
- Time Window: ${input.startTime || '10:00'} to ${input.endTime || '18:00'}
- Venue: ${input.venue || 'TBD'}
- Number of Guests: ${input.guests}
- Total Budget (${input.currency || 'INR'}): ${input.budget}
- Budget Preferences: Venue=${prefs.venue || 'Auto'}, Food=${prefs.food || 'Auto'}, Decoration=${prefs.decoration || 'Auto'}, Entertainment=${prefs.entertainment || 'Auto'}, Emergency Reserve=${prefs.emergencyReserve || 'Auto'}
- Event Theme: ${req.theme || 'Standard'}
- Food Requirements: ${req.food || 'Standard'}
- Decoration Requirements: ${req.decoration || 'Standard'}
- Entertainment Requirements: ${req.entertainment || 'Standard'}
- Special Activities: ${req.activities || 'None'}
- Additional Instructions: ${req.instructions || 'None'}

Workflow:
1. MASTERMIND creates the strategic plan, key milestones, and initial budget targets.
2. WORKHORSE generates concrete deliverables: an initial schedule, itemized budget lines, and actionable checklist tasks.
3. DEVIL'S ADVOCATE audits Workhorse's deliverables for budget overruns, per-guest catering shortfalls, tight transitions, missing contingency, or lead-time risks.
4. REVISION: If issues are found, Mastermind & Workhorse revise the schedule, budget, and checklist, and Devil's Advocate approves the final plan.

Return JSON with this exact structure:
{
  "agentLogs": [
    {
      "id": "log-1",
      "agent": "mastermind" | "workhorse" | "advocate" | "system",
      "phase": "Initial Strategy" | "Deliverables" | "Audit" | "Revision" | "Final Approval",
      "title": "string",
      "summary": "string",
      "highlights": ["string"],
      "status": "complete" | "flagged" | "approved"
    }
  ],
  "revisions": [
    {
      "id": "rev-1",
      "issue": "string",
      "before": "string",
      "after": "string",
      "agent": "Workhorse & Mastermind"
    }
  ],
  "schedule": [
    {
      "id": "sch-1",
      "startTime": "09:00",
      "endTime": "10:00",
      "title": "string",
      "owner": "string",
      "location": "string",
      "category": "Logistics" | "Program" | "Catering" | "Tech" | "Buffer",
      "notes": "string"
    }
  ],
  "budgetItems": [
    {
      "id": "bud-1",
      "category": "Venue" | "Catering" | "Production & AV" | "Marketing" | "Decor" | "Contingency" | "Operations",
      "item": "string",
      "estimated": 1000,
      "actual": 0,
      "vendor": "string",
      "status": "Planned" | "Quoted" | "Confirmed"
    }
  ],
  "checklist": [
    {
      "id": "chk-1",
      "title": "string",
      "phase": "Pre-Event" | "Event Day" | "Post-Event",
      "priority": "High" | "Medium" | "Low",
      "owner": "string",
      "dueOffsetDays": 14,
      "completed": false
    }
  ],
  "risks": [
    {
      "id": "rsk-1",
      "title": "string",
      "severity": "Critical" | "Warning" | "Low",
      "category": "Budget" | "Schedule" | "Operations" | "Safety",
      "detectedBy": "Devil's Advocate",
      "impact": "string",
      "mitigation": "string",
      "status": "Mitigated" | "Open" | "Accepted"
    }
  ],
  "approvalVerdict": {
    "approved": true,
    "readinessScore": 92,
    "summary": "string"
  }
}`;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    return sendJson(res, 204, {});
  }

  if (req.url === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, {
      ok: true,
      geminiConfigured: Boolean(GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here'),
      model: GEMINI_MODEL,
    });
  }

  if (req.url === '/api/plan' && req.method === 'POST') {
    if (!GEMINI_API_KEY || GEMINI_API_KEY === 'your_gemini_api_key_here') {
      return sendJson(res, 503, {
        error: 'GEMINI_API_KEY is not configured on the backend server.',
      });
    }

    try {
      const body = await readBody(req);
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: buildCollaborationPrompt(body) }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.7,
          },
        }),
      });

      if (!response.ok) {
        const errText = await response.text();
        return sendJson(res, response.status, {
          error: `Gemini API error (${response.status})`,
          details: errText,
        });
      }

      const result = await response.json();
      const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        return sendJson(res, 502, { error: 'Empty response from Gemini API' });
      }

      const parsedPlan = JSON.parse(rawText);
      return sendJson(res, 200, { plan: parsedPlan, source: 'gemini-api', model: GEMINI_MODEL });
    } catch (error) {
      return sendJson(res, 500, { error: error.message || 'Backend orchestration failed' });
    }
  }

  return sendJson(res, 404, { error: 'Not found' });
});

server.listen(PORT, () => {
  console.log(`EVENTMIND AI secure backend listening on http://localhost:${PORT}`);
});
