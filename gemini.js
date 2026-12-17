module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Usa POST.' });

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(500).json({ error: 'Falta GEMINI_API_KEY en Vercel.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { contents, generationConfig } = body || {};
    if (!Array.isArray(contents) || !contents.length) {
      return res.status(400).json({ error: 'Falta contents.' });
    }

    const models = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];
    let lastStatus = 502;
    let lastError = 'Error al conectar con Gemini.';

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const upstream = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents, ...(generationConfig ? { generationConfig } : {}) })
      });
      const data = await upstream.json().catch(() => ({}));
      if (upstream.ok) return res.status(200).json(data);
      lastStatus = upstream.status;
      lastError = data?.error?.message || `Error ${upstream.status} en ${model}`;
      if ([400, 401, 403].includes(upstream.status)) break;
    }

    return res.status(lastStatus).json({ error: lastError });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error interno' });
  }
};