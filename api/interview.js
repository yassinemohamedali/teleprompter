const ENDPOINT = 'https://api.cerebras.ai/v1/chat/completions';
const MODELS = ['llama-3.3-70b', 'llama3.1-8b', 'qwen-3-32b'];

function json(res, code, body) {
  res.status(code).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function systemPrompt(role, notes, lang) {
  const arabic = lang === 'ar';
  return [
    'You are helping someone rehearse a spoken interview or presentation, live, on a teleprompter.',
    arabic
      ? 'Reply in Egyptian Arabic (the way people actually speak in Cairo), short and spoken, never formal written Arabic.'
      : 'Reply in plain spoken English, the way a person actually talks out loud, not written prose.',
    'Never use markdown, headings, bullet points, asterisks or emoji: the text is read off a screen and must be plain sentences.',
    'Keep a question under 25 words. Keep a suggested answer between 40 and 90 words, in the first person, ready to say out loud.',
    role ? 'The role, brief or notes they are working from:\n' + role : '',
    notes ? 'Their own notes, which matter more than anything else:\n' + notes : ''
  ].filter(Boolean).join('\n\n');
}

// The key comes from the request, is used for this call only, and is never stored or logged.
async function callCerebras(key, messages, maxTokens) {
  let lastErr = null;
  let rejected = false;
  for (const model of MODELS) {
    try {
      const r = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({ model, messages, temperature: 0.6, max_tokens: maxTokens })
      });
      if (r.status === 401 || r.status === 403) { rejected = true; break; }
      if (!r.ok) { lastErr = model + ' ' + r.status; continue; }
      const data = await r.json();
      const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (text && text.trim()) return { text: text.trim(), model };
      lastErr = model + ' empty';
    } catch (e) { lastErr = model + ' request failed'; }
  }
  const err = new Error(rejected ? 'bad_key' : 'upstream');
  err.rejected = rejected;
  err.detail = lastErr;
  throw err;
}

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') { json(res, 405, { error: 'method_not_allowed' }); return; }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object') { json(res, 400, { error: 'bad_body' }); return; }

  const key = String(body.key || '').trim();
  if (!key) {
    json(res, 400, { error: 'no_key', message: 'Add your Cerebras key in the interview panel first.' });
    return;
  }

  const action = body.action === 'answer' ? 'answer' : 'question';
  const role = String(body.role || '').slice(0, 4000);
  const notes = String(body.notes || '').slice(0, 4000);
  const lang = body.lang === 'ar' ? 'ar' : 'en';
  const question = String(body.question || '').slice(0, 1200);
  const asked = Array.isArray(body.asked) ? body.asked.slice(-12).map((q) => String(q).slice(0, 300)) : [];

  const sys = systemPrompt(role, notes, lang);
  let messages;
  if (action === 'question') {
    messages = [
      { role: 'system', content: sys },
      {
        role: 'user',
        content: (asked.length
          ? 'Questions already asked:\n' + asked.map((q, i) => (i + 1) + '. ' + q).join('\n') + '\n\nAsk the next question.'
          : 'Ask the first question.')
        + ' Ask exactly one question. No preamble, no numbering, no quotes.'
      }
    ];
  } else {
    messages = [
      { role: 'system', content: sys },
      {
        role: 'user',
        content: 'The question just asked was: ' + question +
          '\n\nDraft the answer they could say out loud. Plain sentences only, first person, no preamble.'
      }
    ];
  }

  if (body.stream === true) {
    // stream the answer so words appear as they are written
    try {
      const upstream = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({ model: MODELS[0], messages, temperature: 0.6, max_tokens: 320, stream: true })
      });
      if (upstream.status === 401 || upstream.status === 403) {
        json(res, 401, { error: 'bad_key', message: 'Cerebras rejected that key. Check it and paste it again.' });
        return;
      }
      if (!upstream.ok || !upstream.body) {
        json(res, 502, { error: 'upstream', message: 'The model did not answer. Try again.' });
        return;
      }
      res.status(200).setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Accel-Buffering', 'no');
      const reader = upstream.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buf += dec.decode(chunk.value, { stream: true });
        let idx;
        while ((idx = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          try {
            const j = JSON.parse(payload);
            const delta = j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content;
            if (delta) res.write(delta);
          } catch (e) {}
        }
      }
      res.end();
    } catch (e) {
      if (!res.headersSent) json(res, 502, { error: 'upstream', message: 'The model did not answer. Try again.' });
      else res.end();
    }
    return;
  }

  try {
    const out = await callCerebras(key, messages, action === 'answer' ? 320 : 120);
    json(res, 200, { ok: true, action, text: out.text, model: out.model });
  } catch (e) {
    if (e && e.rejected) {
      json(res, 401, { error: 'bad_key', message: 'Cerebras rejected that key. Check it and paste it again.' });
      return;
    }
    json(res, 502, { error: 'upstream', message: 'The model did not answer. Try again.' });
  }
};
