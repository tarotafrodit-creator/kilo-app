// Gemini proxy: the API key never leaves the server.
// Hardened: origin allow-list, payload/token caps, per-request timeouts,
// overall deadline and user-friendly (non-leaky) error messages.

const MODEL_FALLBACK_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
  'gemini-3.8-flash',
];

const ALLOWED_ORIGINS = [
  'https://kilo-app-psi.vercel.app',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  'http://localhost:5173',
];

const MAX_BODY_CHARS = 1_500_000; // ~1.1 MB of binary (compressed photo + text)
const MAX_OUTPUT_TOKENS = 2048;
const PER_MODEL_TIMEOUT_MS = 9_000;
const TOTAL_DEADLINE_MS = 25_000;

function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

// Best-effort per-IP limiter (per warm instance). Add a Vercel WAF rate-limit
// rule on /api/gemini for a strict, global limit.
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  if (ipHits.size > 5000) {
    for (const [k, v] of ipHits) if (now > v.resetAt) ipHits.delete(k);
  }
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 15) return false;
  entry.count += 1;
  return true;
}

function validateJsonText(rawText: string): void {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  const jsonSlice = (
    firstBrace !== -1 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned
  ).replace(/,\s*([}\]])/g, '$1');
  JSON.parse(jsonSlice);
}

function friendlyError(status: number, detail: string): string {
  if (detail === 'timeout') return 'Yapay zeka şu an yanıt vermiyor, lütfen tekrar deneyin.';
  if (status === 400 && /api key/i.test(detail)) {
    return 'Servis yapılandırma hatası. Lütfen daha sonra tekrar deneyin.';
  }
  if (status === 401 || status === 403) {
    return 'Servis yetkilendirme hatası. Lütfen daha sonra tekrar deneyin.';
  }
  if (status === 429) return 'Şu an çok yoğunuz, birkaç dakika sonra tekrar deneyin.';
  if (status >= 500) return 'Yapay zeka şu an yanıt vermiyor, lütfen tekrar deneyin.';
  return 'Analiz yapılamadı, lütfen tekrar deneyin.';
}

export async function OPTIONS(request: Request): Promise<Response> {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: Request): Promise<Response> {
  const headers = corsHeaders(request);
  const fail = (status: number, message: string) =>
    Response.json({ error: message }, { status, headers });

  const origin = request.headers.get('origin');
  if (origin && !ALLOWED_ORIGINS.includes(origin)) {
    return fail(403, 'İzin verilmeyen kaynak.');
  }

  const apiKey = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    console.error('GEMINI_API_KEY missing on server');
    return fail(500, 'Servis yapılandırma hatası. Lütfen daha sonra tekrar deneyin.');
  }

  const clientIp = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!checkRateLimit(clientIp)) {
    return fail(429, 'Çok fazla istek gönderildi. Lütfen 1 dakika sonra tekrar deneyin.');
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return fail(400, 'Geçersiz istek gövdesi.');
  }
  if (rawBody.length > MAX_BODY_CHARS) return fail(413, 'İstek çok büyük.');

  let body: { payload?: Record<string, any>; expectJson?: boolean };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return fail(400, 'Geçersiz istek gövdesi.');
  }

  const p = body?.payload;
  if (!p || typeof p !== 'object' || !Array.isArray(p.contents) || p.contents.length === 0) {
    return fail(400, 'Eksik veya geçersiz istek.');
  }

  // Whitelist fields and clamp generation params so the endpoint cannot be
  // abused as a free general-purpose Gemini gateway.
  const reqCfg = (p.generationConfig || {}) as Record<string, unknown>;
  const maxOut = Number(reqCfg.maxOutputTokens);
  const temp = Number(reqCfg.temperature);
  const safePayload: Record<string, unknown> = {
    contents: p.contents,
    generationConfig: {
      maxOutputTokens: Math.min(Number.isFinite(maxOut) && maxOut > 0 ? maxOut : 1024, MAX_OUTPUT_TOKENS),
      temperature: Math.min(Math.max(Number.isFinite(temp) ? temp : 0.3, 0), 1),
      ...(typeof reqCfg.responseMimeType === 'string' &&
      reqCfg.responseMimeType === 'application/json'
        ? { responseMimeType: 'application/json' }
        : {}),
    },
  };
  if (p.system_instruction && typeof p.system_instruction === 'object') {
    safePayload.system_instruction = p.system_instruction;
  }

  const expectJson = Boolean(body.expectJson);
  const deadline = Date.now() + TOTAL_DEADLINE_MS;
  let lastStatus = 502;
  let lastDetail = 'upstream';

  for (const model of MODEL_FALLBACK_CHAIN) {
    if (Date.now() > deadline) {
      lastStatus = 504;
      lastDetail = 'timeout';
      break;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), PER_MODEL_TIMEOUT_MS);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(safePayload),
        signal: ctrl.signal,
      });

      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const errJson = (await res.json()) as { error?: { message?: string } };
          detail = errJson?.error?.message || detail;
        } catch {
          // ignore
        }
        console.error(`Gemini ${model} -> ${res.status}: ${detail}`);
        lastStatus = res.status;
        lastDetail = detail;
        if ([404, 429, 500, 503].includes(res.status)) continue;
        return fail(res.status === 400 && /api key/i.test(detail) ? 502 : res.status, friendlyError(res.status, detail));
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
      };
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .filter((part) => !part.thought && typeof part.text === 'string')
        .map((part) => part.text || '')
        .join('')
        .trim();

      if (!text) {
        lastStatus = 502;
        lastDetail = 'empty';
        continue;
      }

      if (expectJson) {
        try {
          validateJsonText(text);
        } catch {
          lastStatus = 502;
          lastDetail = 'bad-json';
          continue;
        }
      }

      return Response.json({ text, model }, { status: 200, headers });
    } catch (err) {
      lastStatus = (err as Error)?.name === 'AbortError' ? 504 : 502;
      lastDetail = (err as Error)?.name === 'AbortError' ? 'timeout' : 'network';
    } finally {
      clearTimeout(timer);
    }
  }

  return fail(lastStatus >= 400 ? lastStatus : 502, friendlyError(lastStatus, lastDetail));
}
