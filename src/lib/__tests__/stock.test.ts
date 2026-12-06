import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  deductCatalogStock,
  deductStockAtomic,
  restoreCatalogStock,
  type StockProduct,
} from '../stock';
import { __resetRedisCircuitForTests, __setRedisClientForTests, isRedisTemporarilyUnavailable } from '../redis';

const catalog = (): StockProduct[] => [
  { id: 'shirt', stock: 5 },
  { id: 'unlimited', stock: null },
  { id: 'no-stock-field' },
  { id: 'negative-unlimited', stock: -1 },
  { id: 'sold-out', stock: 0 },
  {
    id: 'mug',
    variants: [
      { id: 'red', name: 'Red', stock: 2 },
      { id: 'blue', name: 'Blue', stock: null },
    ],
  },
];

describe('deductCatalogStock (fallback when Redis cannot decide)', () => {
  it('deducts tracked stock in place and reports before/after', () => {
    const products = catalog();
    const r = deductCatalogStock(products, 'shirt', 'M', 2);
    assert.deepEqual(r, { ok: true, tracked: true, previous: 5, next: 3 });
    assert.equal(products[0].stock, 3);
  });

  it('allows unlimited products (null / missing / negative stock) without changing them', () => {
    const products = catalog();
    for (const id of ['unlimited', 'no-stock-field', 'negative-unlimited']) {
      assert.deepEqual(deductCatalogStock(products, id, 'FREE', 99), { ok: true, tracked: false }, id);
    }
    assert.equal(products[1].stock, null);
    assert.equal(products[3].stock, -1);
  });

  it('rejects when there is not enough stock, leaving stock untouched', () => {
    const products = catalog();
    assert.deepEqual(deductCatalogStock(products, 'shirt', 'M', 6), { ok: false, reason: 'insufficient' });
    assert.deepEqual(deductCatalogStock(products, 'sold-out', 'M', 1), { ok: false, reason: 'insufficient' });
    assert.equal(products[0].stock, 5);
  });

  it('rejects products that do not exist', () => {
    assert.deepEqual(deductCatalogStock(catalog(), 'ghost', 'M', 1), { ok: false, reason: 'not_found' });
  });

  it('deducts from the matching variant by id or by name', () => {
    const products = catalog();
    assert.deepEqual(deductCatalogStock(products, 'mug', 'red', 1), { ok: true, tracked: true, previous: 2, next: 1 });
    assert.deepEqual(deductCatalogStock(products, 'mug', 'Red', 1), { ok: true, tracked: true, previous: 1, next: 0 });
    assert.deepEqual(deductCatalogStock(products, 'mug', 'red', 1), { ok: false, reason: 'insufficient' });
    assert.deepEqual(deductCatalogStock(products, 'mug', 'blue', 50), { ok: true, tracked: false });
  });

  it('rejects a variant that does not exist (instead of treating it as unlimited)', () => {
    assert.deepEqual(deductCatalogStock(catalog(), 'mug', 'green', 1), { ok: false, reason: 'not_found' });
  });

  it('restoreCatalogStock undoes a deduction (and ignores untracked items)', () => {
    const products = catalog();
    deductCatalogStock(products, 'shirt', 'M', 2);
    deductCatalogStock(products, 'mug', 'red', 2);
    restoreCatalogStock(products, 'shirt', 'M', 2);
    restoreCatalogStock(products, 'mug', 'red', 2);
    restoreCatalogStock(products, 'unlimited', 'FREE', 3);
    restoreCatalogStock(products, 'ghost', 'M', 1);
    assert.equal(products[0].stock, 5);
    assert.equal(products[5].variants![0].stock, 2);
    assert.equal(products[1].stock, null);
  });
});

describe('deductStockAtomic (Redis path)', () => {
  beforeEach(() => __resetRedisCircuitForTests());
  afterEach(() => {
    __setRedisClientForTests(undefined);
    __resetRedisCircuitForTests();
  });

  const fakeEval = (impl: () => Promise<unknown>) =>
    __setRedisClientForTests({ eval: impl } as never);

  it('returns the new stock from Redis', async () => {
    fakeEval(async () => 4);
    assert.equal(await deductStockAtomic('stock:main:shirt:M', 1), 4);
  });

  it('passes through -1 (not enough stock) and -2 (key not tracked → use DB stock)', async () => {
    fakeEval(async () => -1);
    assert.equal(await deductStockAtomic('k', 1), -1);
    fakeEval(async () => -2);
    assert.equal(await deductStockAtomic('k', 1), -2);
  });

  it('throws and opens the circuit breaker when Redis answers with a non-number (e.g. quota error body)', async () => {
    fakeEval(async () => undefined);
    await assert.rejects(() => deductStockAtomic('k', 1), /invalid stock result/);
    assert.equal(isRedisTemporarilyUnavailable(), true);
  });

  it('throws and opens the circuit breaker when the Redis call itself fails', async () => {
    fakeEval(async () => {
      throw new TypeError('res.map is not a function');
    });
    await assert.rejects(() => deductStockAtomic('k', 1), /res\.map/);
    assert.equal(isRedisTemporarilyUnavailable(), true);
  });

  it('throws when Redis is not configured, so the route falls back to DB stock', async () => {
    __setRedisClientForTests(null);
    await assert.rejects(() => deductStockAtomic('k', 1), /not configured/);
  });
});
