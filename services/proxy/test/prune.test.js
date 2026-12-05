'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { pruneJson, pruneWithReport } = require('../src/prune');

test('removes null, empty string, whitespace-only string, empty array, and empty object', () => {
  const input = {
    a: null,
    b: '',
    c: '   \t\n ',
    d: [],
    e: {},
    kept: 'hello',
  };

  assert.deepEqual(pruneJson(input), { kept: 'hello' });
});

test('removes nested objects that become empty after pruning', () => {
  const input = {
    data: {
      contact_info: {
        secondary_phone: null,
        fax: '   ',
      },
    },
    status: 'ok',
  };

  assert.deepEqual(pruneJson(input), { status: 'ok' });
});

test('removes keys starting with _debug, _trace, or _internal', () => {
  const input = {
    id: 1,
    _debug: { sql: 'SELECT 1' },
    _debug_ms: 12,
    _trace_id: 'abc-123',
    _internal_node: 'pod-7',
    normal_debug: true,
  };

  assert.deepEqual(pruneJson(input), {
    id: 1,
    normal_debug: true,
  });
});

test('keeps false, 0, and non-empty values', () => {
  const input = {
    isActive: false,
    count: 0,
    negative: -1,
    text: '0',
    nested: {
      verified: false,
      score: 0,
      empty: null,
    },
  };

  assert.deepEqual(pruneJson(input), {
    isActive: false,
    count: 0,
    negative: -1,
    text: '0',
    nested: {
      verified: false,
      score: 0,
    },
  });
});

test('keepFields preserves null and empty fields with their original values', () => {
  const input = {
    data: {
      contact_info: {
        secondary_phone: null,
        notes: '',
        tags: [],
        meta: {},
        dropped: null,
      },
    },
  };

  const result = pruneJson(input, ['secondary_phone', 'notes', 'tags', 'meta']);

  assert.deepEqual(result, {
    data: {
      contact_info: {
        secondary_phone: null,
        notes: '',
        tags: [],
        meta: {},
      },
    },
  });
});

test('preserves all primitive array items so client array indexes do not shift', () => {
  const input = {
    values: ['first', null, '', '  ', 0, false, 42],
  };

  assert.deepEqual(pruneJson(input), {
    values: ['first', null, '', '  ', 0, false, 42],
  });
});

test('drops object/array items that become empty, and removes array if it becomes empty', () => {
  const input = {
    mixed: [
      { a: null, _debug: 1 },
      { b: 'keep', c: null },
      [],
      [null],
    ],
    allEmptyObjects: [
      { x: null },
      { y: '' },
    ],
    protectedEmptyArray: [
      { z: null },
    ],
  };

  assert.deepEqual(pruneJson(input, ['protectedEmptyArray']), {
    mixed: [
      { b: 'keep' },
      [null],
    ],
    protectedEmptyArray: [],
  });
});

test('never mutates the input object or nested arrays', () => {
  const input = {
    user: {
      name: 'Ada',
      middle: null,
      _trace: 't1',
    },
    list: [{ a: null }, { b: 2, c: '' }],
  };
  const snapshot = structuredClone(input);

  const pruned = pruneJson(input);

  assert.deepEqual(input, snapshot);
  assert.notEqual(pruned, input);
  assert.notEqual(pruned.user, input.user);
  assert.notEqual(pruned.list, input.list);
  assert.deepEqual(pruned, {
    user: { name: 'Ada' },
    list: [{ b: 2 }],
  });
});

test('pruneWithReport returns removedPaths and caps them at 500 entries', () => {
  const input = {
    data: {
      contact_info: {
        secondary_phone: null,
      },
    },
    _debug_info: 'secret',
  };

  const { pruned, removedPaths } = pruneWithReport(input);

  assert.deepEqual(pruned, {});
  assert.ok(removedPaths.includes('data.contact_info.secondary_phone'));
  assert.ok(removedPaths.includes('data.contact_info'));
  assert.ok(removedPaths.includes('data'));
  assert.ok(removedPaths.includes('_debug_info'));

  // Verify the 500-entry cap on large payloads.
  const large = {};
  for (let i = 0; i < 650; i += 1) {
    large[`empty_${i}`] = null;
  }
  const largeReport = pruneWithReport(large);
  assert.deepEqual(largeReport.pruned, {});
  assert.equal(largeReport.removedPaths.length, 500);
});

test('caps recursion depth at 100 and returns deeper nodes unchanged', () => {
  // Build an object nested 105 levels deep with a null value at the bottom.
  const root = {};
  let cursor = root;
  for (let i = 0; i < 105; i += 1) {
    cursor.child = {};
    cursor = cursor.child;
  }
  cursor.deepNull = null;
  cursor.deepVal = 'ok';

  const pruned = pruneJson(root);

  let walk = pruned;
  for (let i = 0; i < 105; i += 1) {
    walk = walk.child;
  }
  assert.equal(walk.deepVal, 'ok');
  assert.equal('deepNull' in walk, true);
});
