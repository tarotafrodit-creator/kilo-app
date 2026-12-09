const MODEL_FALLBACK_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
  'gemini-3.8-flash',
];

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

// Lightweight per-IP rate limiting (25 requests / 60s per warm instance)
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || now > entry.resetAt) {
    ipHits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 25) return false;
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
    firstBrace !== -1 && lastBrace > firstBrace
      ? cleaned.slice(firstBrace, lastBrace + 1)
      : cleaned
  ).replace(/,\s*([}\]])/g, '$1');
  JSON.parse(jsonSlice);
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request): Promise<Response> {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.VITE_GEMINI_API_KEY ||
    ''
  ).trim();

  if (!apiKey) {
    return Response.json(
      { error: 'Sunucuda GEMINI_API_KEY tanımlı değil.' },
      { status: 500, headers: CORS_HEADERS }
    );
  }

  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!checkRateLimit(clientIp)) {
    return Response.json(
      { error: 'Çok fazla istek gönderildi. Lütfen 1 dakika sonra tekrar deneyin.' },
      { status: 429, headers: CORS_HEADERS }
    );
  }

  let body: { payload?: Record<string, unknown>; expectJson?: boolean };
  try {
    body = (await request.json()) as {
      payload?: Record<string, unknown>;
      expectJson?: boolean;
    };
  } catch {
    return Response.json(
      { error: 'Geçersiz istek gövdesi.' },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  if (!body?.payload || typeof body.payload !== 'object') {
    return Response.json(
      { error: 'Eksik payload.' },
      { status: 400, headers: CORS_HEADERS }
    );
  }

  const expectJson = Boolean(body.expectJson);
  let lastError = 'Gemini API yanıt vermedi.';

  for (const model of MODEL_FALLBACK_CHAIN) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body.payload),
      });

      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const errJson = (await res.json()) as { error?: { message?: string } };
          detail = errJson?.error?.message || detail;
        } catch {
          // ignore
        }
        lastError = detail;
        if (
          res.status === 404 ||
          res.status === 429 ||
          res.status === 503 ||
          res.status === 500
        ) {
          continue;
        }
        return Response.json({ error: detail }, { status: res.status, headers: CORS_HEADERS });
      }

      const data = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      };
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .filter((p) => !p.thought && typeof p.text === 'string')
        .map((p) => p.text || '')
        .join('')
        .trim();

      if (!text) {
        lastError = 'Gemini API boş yanıt döndürdü.';
        continue;
      }

      if (expectJson) {
        try {
          validateJsonText(text);
        } catch (parseErr) {
          lastError =
            parseErr instanceof Error ? parseErr.message : 'Geçersiz JSON yanıtı';
          continue;
        }
      }

      return Response.json({ text, model }, { status: 200, headers: CORS_HEADERS });
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  return Response.json({ error: lastError }, { status: 502, headers: CORS_HEADERS });
}
