import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { SignJWT } from 'jose';
import { NextRequest } from 'next/server';

// Test-only signing keys (never real ones)
const CURRENT_KEY = 'sig_test_current_key_0000000000';
const NEXT_KEY = 'sig_test_next_key_11111111111111';

type WorkerPost = (req: NextRequest) => Promise<Response>;
let POST: WorkerPost;
let workerUrl: string;
const savedEnv = { ...process.env };

async function sign(body: string, key = CURRENT_KEY, url = workerUrl): Promise<string> {
  const bodyHash = createHash('sha256').update(body).digest('base64url');
  return new SignJWT({ body: bodyHash })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuer('Upstash')
    .setSubject(url)
    .setIssuedAt()
    .setNotBefore('0s')
    .setExpirationTime('5m')
    .sign(new TextEncoder().encode(key));
}

function request(body: string, signature?: string): NextRequest {
  return new NextRequest(workerUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(signature ? { 'Upstash-Signature': signature } : {}) },
    body,
  });
}

const validPayload = (overrides: Record<string, unknown> = {}) =>
  JSON.stringify({
    order: { ref: 'ORD-ABC123' },
    ref: 'ORD-ABC123',
    key: 'orders/2026-11/ORD-ABC123.json',
    ...overrides,
  });

describe('POST /api/workers/process-order security', () => {
  before(async () => {
    process.env.QSTASH_CURRENT_SIGNING_KEY = CURRENT_KEY;
    process.env.QSTASH_NEXT_SIGNING_KEY = NEXT_KEY;
    ({ POST } = (await import('../../app/api/workers/process-order/route')) as { POST: WorkerPost });
    workerUrl = (await import('../qstash')).getOrderWorkerUrl();
  });

  after(() => {
    process.env = savedEnv;
  });

  it('rejects requests with no signature (401)', async () => {
    const res = await POST(request(validPayload()));
    assert.equal(res.status, 401);
  });

  it('fails closed when signing keys are not configured (401)', async () => {
    const body = validPayload();
    const sig = await sign(body);
    delete process.env.QSTASH_CURRENT_SIGNING_KEY;
    try {
      const res = await POST(request(body, sig));
      assert.equal(res.status, 401);
    } finally {
      process.env.QSTASH_CURRENT_SIGNING_KEY = CURRENT_KEY;
    }
  });

  it('rejects a signature made with the wrong key (401)', async () => {
    const body = validPayload();
    const res = await POST(request(body, await sign(body, 'attacker-guessed-key-000000000000')));
    assert.equal(res.status, 401);
  });

  it('rejects a valid signature whose body was tampered with (401)', async () => {
    const sig = await sign(validPayload());
    const res = await POST(request(validPayload({ order: { ref: 'ORD-ABC123', status: 'PAID' } }), sig));
    assert.equal(res.status, 401);
  });

  it('rejects a signature issued for a different URL (401)', async () => {
    const body = validPayload();
    const res = await POST(request(body, await sign(body, CURRENT_KEY, 'https://evil.example/api/workers/process-order')));
    assert.equal(res.status, 401);
  });

  it('accepts the next signing key (key rotation) but still validates the payload', async () => {
    const body = validPayload({ key: 'config/shop-settings.json' });
    const res = await POST(request(body, await sign(body, NEXT_KEY)));
    assert.equal(res.status, 400, 'signature OK, payload rejected');
  });

  it('refuses to write anything that is not this order’s own key (400)', async () => {
    for (const bad of [
      { key: 'config/shop-settings.json' }, // overwrite shop config
      { key: 'orders/2026-11/ORD-OTHER1.json' }, // someone else's order
      { key: '../orders/2026-11/ORD-ABC123.json' }, // path tricks
      { order: { ref: 'ORD-OTHER1' } }, // order.ref mismatch
      { ref: 'ORD ABC 123', key: 'orders/2026-11/ORD ABC 123.json' }, // unsafe ref
    ]) {
      const body = validPayload(bad);
      const res = await POST(request(body, await sign(body)));
      assert.equal(res.status, 400, JSON.stringify(bad));
    }
  });
});
