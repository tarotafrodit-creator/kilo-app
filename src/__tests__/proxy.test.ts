import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../api/gemini';

const ORIGIN = 'https://kilo-app-psi.vercel.app';
let ipCounter = 0;

function req(body: unknown, opts: { origin?: string; raw?: string; ip?: string } = {}) {
  return new Request('https://x.test/api/gemini', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      origin: opts.origin ?? ORIGIN,
      'x-forwarded-for': opts.ip ?? `10.0.0.${++ipCounter}`,
    },
    body: opts.raw ?? JSON.stringify(body),
  });
}

const goodPayload = { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] };
const okUpstream = (text: string) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
const errUpstream = (status: number, message: string) =>
  new Response(JSON.stringify({ error: { message } }), { status });

beforeEach(() => {
  process.env.GEMINI_API_KEY = 'test-key';
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('api/gemini proxy', () => {
  it('returns friendly error and no key leak when server key is missing', async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.VITE_GEMINI_API_KEY;
    const res = await POST(req({ payload: goodPayload }));
    expect(res.status).toBe(500);
    const j = await res.json();
    expect(JSON.stringify(j)).not.toMatch(/GEMINI_API_KEY/);
  });

  it('rejects foreign origins', async () => {
    const res = await POST(req({ payload: goodPayload }, { origin: 'https://evil.example' }));
    expect(res.status).toBe(403);
  });

  it('rejects oversized bodies (413) and invalid JSON / payloads (400)', async () => {
    const big = { payload: { contents: [{ parts: [{ text: 'x'.repeat(1_600_000) }] }] } };
    expect((await POST(req(big))).status).toBe(413);
    expect((await POST(req(null, { raw: '{not json' }))).status).toBe(400);
    expect((await POST(req({ payload: { contents: [] } }))).status).toBe(400);
    expect((await POST(req({}))).status).toBe(400);
  });

  it('clamps maxOutputTokens/temperature and drops unknown fields', async () => {
    const fetchMock = vi.fn().mockResolvedValue(okUpstream('{"a":1}'));
    vi.stubGlobal('fetch', fetchMock);
    await POST(
      req({
        payload: {
          ...goodPayload,
          tools: [{ googleSearch: {} }],
          generationConfig: { maxOutputTokens: 999999, temperature: 9, responseMimeType: 'application/json' },
        },
        expectJson: true,
      })
    );
    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.tools).toBeUndefined();
    expect(sent.generationConfig.maxOutputTokens).toBe(2048);
    expect(sent.generationConfig.temperature).toBe(1);
  });

  it('falls back to next model on 429 and succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(errUpstream(429, 'quota'))
      .mockResolvedValueOnce(okUpstream('{"ok":true}'));
    vi.stubGlobal('fetch', fetchMock);
    const res = await POST(req({ payload: goodPayload, expectJson: true }));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('skips truncated / invalid JSON responses and tries next model', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(okUpstream('{"mealTitle":"X","items":['))
      .mockResolvedValueOnce(okUpstream('{"mealTitle":"X","items":[]}'));
    vi.stubGlobal('fetch', fetchMock);
    const res = await POST(req({ payload: goodPayload, expectJson: true }));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('maps invalid API key (400) to a friendly message without upstream text', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(errUpstream(400, 'API key not valid. Please pass a valid API key.')));
    const res = await POST(req({ payload: goodPayload }));
    const j = await res.json();
    expect(res.ok).toBe(false);
    expect(j.error).not.toMatch(/API key not valid/i);
    expect(j.error).toMatch(/yapılandırma/i);
  });

  it('returns friendly 429 after all models are exhausted', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => errUpstream(429, 'RESOURCE_EXHAUSTED')));
    const res = await POST(req({ payload: goodPayload }));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/yoğun/i);
  });

  it('returns a timeout message when upstream hangs (abort)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => {
        const e = new Error('aborted');
        e.name = 'AbortError';
        throw e;
      })
    );
    const res = await POST(req({ payload: goodPayload }));
    expect(res.status).toBe(504);
    expect((await res.json()).error).toMatch(/yanıt vermiyor/i);
  });

  it('rate limits a single IP (16th request in a minute -> 429)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => okUpstream('hello')));
    const ip = '203.0.113.9';
    let last = 200;
    for (let i = 0; i < 16; i++) last = (await POST(req({ payload: goodPayload }, { ip }))).status;
    expect(last).toBe(429);
  });
});
