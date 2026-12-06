import { getRedisClient, markRedisUnavailable } from './redis';

/**
 * Returns the new stock, -1 when there is not enough stock, or -2 when the key
 * does not exist (stock not tracked in Redis: unlimited / not seeded yet).
 * -2 makes the caller use the DB/JSON stock instead of rejecting the order —
 * previously a missing key returned -1 and blocked every unlimited-stock item.
 */
const ATOMIC_DEDUCT_SCRIPT = `
  local raw = redis.call('get', KEYS[1])
  if not raw then
    return -2 -- ไม่มีข้อมูลสต็อกใน Redis → ใช้สต็อกจากฐานข้อมูลแทน
  end
  local stock = tonumber(raw)
  if stock == nil or stock < tonumber(ARGV[1]) then
    return -1 -- สต็อกไม่พอ
  end
  return redis.call('decrby', KEYS[1], ARGV[1])
`;

const ATOMIC_RESTORE_SCRIPT = `
  if redis.call('exists', KEYS[1]) == 1 then
    return redis.call('incrby', KEYS[1], ARGV[1])
  end
  return 0
`;

export async function deductStockAtomic(stockKey: string, quantity: number): Promise<number> {
  const redis = getRedisClient();
  if (!redis) {
    throw new Error('Redis not configured for Atomic Stock');
  }

  // EVAL script 1 key args...
  let result: unknown;
  try {
    result = await redis.eval(ATOMIC_DEDUCT_SCRIPT, [stockKey], [quantity]);
  } catch (error) {
    markRedisUnavailable(error instanceof Error ? error.message : error);
    throw error;
  }
  if (typeof result !== 'number') {
    // Upstash error body (e.g. quota) instead of a number — let the caller fall back
    markRedisUnavailable('stock deduct: invalid EVAL result');
    throw new Error('Redis returned an invalid stock result');
  }
  return result;
}

export async function restoreStockAtomic(stockKey: string, quantity: number): Promise<number> {
  const redis = getRedisClient();
  if (!redis) {
    throw new Error('Redis not configured for Atomic Stock');
  }
  const result = await redis.eval(ATOMIC_RESTORE_SCRIPT, [stockKey], [quantity]);
  return result as number;
}

// ───────────── Catalog (DB/JSON) stock — used when Redis can't decide ─────────────

/** Minimal product shape the stock fallback needs (works for shop + sub-shop products). */
export interface StockProduct {
  id: string;
  stock?: number | null;
  variants?: Array<{ id?: string; name?: string; stock?: number | null }> | null;
}

export type CatalogStockResult =
  /** Order may proceed; stock is not tracked (null/undefined/negative = unlimited) */
  | { ok: true; tracked: false }
  /** Order may proceed; stock was decreased in place */
  | { ok: true; tracked: true; previous: number; next: number }
  /** Order must be rejected */
  | { ok: false; reason: 'not_found' | 'insufficient' };

function findStockSlot(product: StockProduct, size: string) {
  if (product.variants && product.variants.length > 0) {
    const variant = product.variants.find((v) => v.id === size || v.name === size);
    return { holder: variant ?? null, stock: variant?.stock, unknownVariant: !variant };
  }
  return { holder: product, stock: product.stock, unknownVariant: false };
}

/**
 * Deduct `qty` from the catalog stock of `prodId`/`size`, mutating `products` in place.
 * Mirrors the order route's fallback when Redis is unavailable or has no key (-2).
 */
export function deductCatalogStock(
  products: StockProduct[],
  prodId: string,
  size: string,
  qty: number,
): CatalogStockResult {
  const product = products.find((p) => p.id === prodId);
  if (!product) return { ok: false, reason: 'not_found' };

  const { holder, stock, unknownVariant } = findStockSlot(product, size);
  // A variant that doesn't exist can't be sold (previously it slipped through as "unlimited")
  if (unknownVariant) return { ok: false, reason: 'not_found' };
  if (stock === null || stock === undefined || stock < 0 || !holder) {
    return { ok: true, tracked: false };
  }
  if (stock < qty) return { ok: false, reason: 'insufficient' };

  holder.stock = stock - qty;
  return { ok: true, tracked: true, previous: stock, next: stock - qty };
}

/** Undo a deductCatalogStock() (used when a later cart item fails). */
export function restoreCatalogStock(products: StockProduct[], prodId: string, size: string, qty: number): void {
  const product = products.find((p) => p.id === prodId);
  if (!product) return;
  const { holder, stock } = findStockSlot(product, size);
  if (holder && typeof stock === 'number' && stock >= 0) {
    holder.stock = stock + qty;
  }
}
