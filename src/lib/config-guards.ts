// src/lib/config-guards.ts
// Pure safety checks applied before the shop config is overwritten.

/**
 * Should a config save be refused because it would wipe every product?
 *
 * Saving an empty product list while the database still has products usually
 * means the admin's copy was stale or never loaded, so it is blocked. The one
 * exception is an intentional delete: the admin names the removed ids in
 * `deletedProductIds`, and those ids must cover every product still stored.
 */
export function shouldBlockEmptyProductSave(
  storedProducts: ReadonlyArray<{ id: string | number }> | null | undefined,
  incomingProducts: ReadonlyArray<unknown> | null | undefined,
  deletedProductIds: unknown,
): boolean {
  const stored = storedProducts ?? [];
  if (stored.length === 0) return false; // nothing to protect
  if (incomingProducts && incomingProducts.length > 0) return false; // not an empty save

  const deleted = new Set(
    Array.isArray(deletedProductIds) ? deletedProductIds.map((id) => String(id)) : [],
  );
  const coversEverything = deleted.size > 0 && stored.every((p) => deleted.has(String(p.id)));
  return !coversEverything;
}
