import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkCombinedRateLimitAsync } from '../rate-limit';
import { __resetRedisCircuitForTests, __setRedisClientForTests, isRedisTemporarilyUnavailable } from '../redis';

let ipCounter = 0;
/** Unique IP per test so the shared in-memory fallback store never leaks between tests. */
const requestFromNewIp = () => {
  const ip = `198.51.100.${++ipCounter}`;
  return () => new Request('http://localhost/api/orders', { method: 'POST', headers: { 'x-forwarded-for': ip } });
};

/** Minimal in-memory fake of the Upstash pipeline API the limiter uses. */
function fakeRedis() {
  const counts = new Map<string, number>();
  const ttls = new Map<string, number>();
  let calls = 0;
  const client = {
    pipeline() {
      const ops: Array<() => unknown> = [];
      const p = {
        incr(key: string) {
          ops.push(() => {
            const n = (counts.get(key) ?? 0) + 1;
            counts.set(key, n);
            return n;
          });
          return p;
        },
        ttl(key: string) {
          ops.push(() => ttls.get(key) ?? -1);
          return p;
        },
        async exec() {
          calls++;
          return ops.map((op) => op());
        },
      };
      return p;
    },
    async expire(key: string, seconds: number) {
      ttls.set(key, seconds);
      return 1;
    },
  };
  return { client, roundTrips: () => calls };
}

describe('checkCombinedRateLimitAsync', () => {
  const endpoint = { maxRequests: 3, windowSeconds: 60, prefix: 'orders-test' };

  beforeEach(() => __resetRedisCircuitForTests());
  afterEach(() => {
    __setRedisClientForTests(undefined);
    __resetRedisCircuitForTests();
  });

  it('counts through Redis and blocks after the endpoint limit', async () => {
    const redis = fakeRedis();
    __setRedisClientForTests(redis.client as never);
    const req = requestFromNewIp();
    const results = [];
    for (let i = 0; i < 5; i++) results.push((await checkCombinedRateLimitAsync(req(), endpoint)).allowed);
    assert.deepEqual(results, [true, true, true, false, false]);
  });

  it('uses one Redis round-trip per limit check (global + endpoint = 2 per request)', async () => {
    const redis = fakeRedis();
    __setRedisClientForTests(redis.client as never);
    await checkCombinedRateLimitAsync(requestFromNewIp()(), endpoint);
    assert.equal(redis.roundTrips(), 2);
  });

  it('does NOT block customers when Redis returns garbage (quota/hibernation error body)', async () => {
    __setRedisClientForTests({
      pipeline: () => ({ incr() { return this; }, ttl() { return this; }, exec: async () => [undefined, undefined] }),
    } as never);
    const r = await checkCombinedRateLimitAsync(requestFromNewIp()(), endpoint);
    assert.equal(r.allowed, true);
    assert.equal(isRedisTemporarilyUnavailable(), true, 'circuit breaker should open');
  });

  it('falls back to the in-memory limiter when Redis throws — which still enforces the limit', async () => {
    __setRedisClientForTests({
      pipeline: () => ({
        incr() { return this; },
        ttl() { return this; },
        exec: async () => {
          throw new TypeError('res.map is not a function');
        },
      }),
    } as never);
    const req = requestFromNewIp();
    const results = [];
    for (let i = 0; i < 5; i++) results.push((await checkCombinedRateLimitAsync(req(), endpoint)).allowed);
    assert.deepEqual(results, [true, true, true, false, false]);
    assert.equal(isRedisTemporarilyUnavailable(), true);
  });

  it('works with no Redis configured at all', async () => {
    __setRedisClientForTests(null);
    const r = await checkCombinedRateLimitAsync(requestFromNewIp()(), endpoint);
    assert.equal(r.allowed, true);
  });
});
