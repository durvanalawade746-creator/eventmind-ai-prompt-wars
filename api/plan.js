export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured in Vercel Environment Variables.',
    });
  }

  try {
    const input = req.body || {};
    const prefs = input.budgetPreferences || {};
    const reqs = input.requirements || {};

    const prompt = `You are the EVENTMIND AI multi-agent orchestrator. Three specialized agents (Mastermind, Workhorse, Devil's Advocate) must collaborate to plan an event and return ONLY valid JSON.

Event Input:
- Event Name: ${input.title}
- Event Type: ${input.type}${input.customTypeName ? ` (${input.customTypeName})` : ''}
- Date: ${input.date}
- Time Window: ${input.startTime || '10:00'} to ${input.endTime || '18:00'}
- Venue: ${input.venue || 'TBD'}
- Guests: ${input.guests}
- Total Budget (${input.currency || 'INR'}): ${input.budget}
- Budget Preferences: Venue=${prefs.venue || 'Auto'}, Food=${prefs.food || 'Auto'}, Decoration=${prefs.decoration || 'Auto'}, Entertainment=${prefs.entertainment || 'Auto'}, Emergency Reserve=${prefs.emergencyReserve || 'Auto'}
- Theme: ${reqs.theme || 'Standard'}
- Food: ${reqs.food || 'Standard'}
- Decoration: ${reqs.decoration || 'Standard'}
- Entertainment: ${reqs.entertainment || 'Standard'}
- Activities: ${reqs.activities || 'None'}
- Instructions: ${reqs.instructions || 'None'}`;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.7,
        },
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      return res.status(response.status).json({ error: `Gemini API error (${response.status})`, details });
    }

    const result = await response.json();
    const rawText = result?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return res.status(502).json({ error: 'Empty response from Gemini API' });
    }

    return res.status(200).json({
      plan: JSON.parse(rawText),
      source: 'gemini-api',
      model,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Serverless orchestration failed' });
  }
}
