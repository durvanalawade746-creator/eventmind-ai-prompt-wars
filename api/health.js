export default function handler(req, res) {
  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  res.status(200).json({
    ok: true,
    geminiConfigured: Boolean(apiKey && apiKey !== 'your_gemini_api_key_here'),
    model,
    runtime: 'vercel-serverless',
  });
}
