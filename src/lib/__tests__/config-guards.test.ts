import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { shouldBlockEmptyProductSave } from '../config-guards';

const stored = [{ id: 'shirt' }, { id: 'mug' }];

describe('shouldBlockEmptyProductSave (anti-wipe guard on /api/config)', () => {
  it('allows normal saves that still contain products', () => {
    assert.equal(shouldBlockEmptyProductSave(stored, [{ id: 'shirt' }], undefined), false);
  });

  it('allows saving an empty list when nothing is stored yet', () => {
    assert.equal(shouldBlockEmptyProductSave([], [], undefined), false);
    assert.equal(shouldBlockEmptyProductSave(undefined, undefined, undefined), false);
  });

  it('blocks an empty save from a stale/unloaded admin (no deletedProductIds)', () => {
    assert.equal(shouldBlockEmptyProductSave(stored, [], undefined), true);
    assert.equal(shouldBlockEmptyProductSave(stored, undefined, undefined), true);
  });

  it('allows deleting the last product(s) when the ids cover everything stored', () => {
    assert.equal(shouldBlockEmptyProductSave([{ id: 'shirt' }], [], ['shirt']), false);
    assert.equal(shouldBlockEmptyProductSave(stored, [], ['mug', 'shirt']), false);
  });

  it('still blocks when the named ids do not cover every stored product', () => {
    // e.g. admin deleted one product but their copy had lost the other one
    assert.equal(shouldBlockEmptyProductSave(stored, [], ['shirt']), true);
  });

  it('ignores malformed deletedProductIds and compares ids as strings', () => {
    assert.equal(shouldBlockEmptyProductSave(stored, [], 'shirt,mug'), true);
    assert.equal(shouldBlockEmptyProductSave([{ id: 42 }], [], [42]), false);
    assert.equal(shouldBlockEmptyProductSave([{ id: 42 }], [], ['42']), false);
  });
});
