'use strict';

const MAX_DEPTH = 100;
const MAX_REMOVED_PATHS = 500;
const DEBUG_KEY_PREFIXES = ['_debug', '_trace', '_internal'];

/**
 * Checks whether a value is a plain JSON-like object (not null, not an array).
 */
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Returns true if a key should be stripped because it is internal/debug metadata.
 */
function isDebugKey(key) {
  return DEBUG_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

/**
 * Returns true if a value is considered "empty" for object property pruning.
 * Note: booleans (including false) and numbers (including 0) are NEVER empty.
 */
function isEmptyValue(value) {
  if (value === null || value === undefined) {
    return true;
  }
  if (typeof value === 'string') {
    return value.trim().length === 0;
  }
  if (Array.isArray(value)) {
    return value.length === 0;
  }
  if (isPlainObject(value)) {
    return Object.keys(value).length === 0;
  }
  return false;
}

/**
 * Records a removed path up to the cap of 500 entries.
 */
function recordRemovedPath(removedPaths, path) {
  if (removedPaths && removedPaths.length < MAX_REMOVED_PATHS) {
    removedPaths.push(path);
  }
}

/**
 * Recursively clones and prunes a JSON value without mutating the input.
 */
function pruneNode(node, keepSet, removedPaths, path, depth) {
  // Guard against deeply nested payloads so we never blow the call stack.
  if (depth > MAX_DEPTH) {
    return node;
  }

  if (Array.isArray(node)) {
    const result = [];

    for (let i = 0; i < node.length; i += 1) {
      const item = node[i];
      const itemPath = `${path}[${i}]`;

      // Never remove primitive items (strings, numbers, booleans, null) from arrays,
      // because removing them would shift indexes that clients may rely on.
      if (!Array.isArray(item) && !isPlainObject(item)) {
        result.push(item);
        continue;
      }

      const prunedItem = pruneNode(item, keepSet, removedPaths, itemPath, depth + 1);

      // Only drop array items that are objects or arrays that became empty.
      const itemBecameEmpty = Array.isArray(prunedItem)
        ? prunedItem.length === 0
        : Object.keys(prunedItem).length === 0;

      if (itemBecameEmpty) {
        recordRemovedPath(removedPaths, itemPath);
      } else {
        result.push(prunedItem);
      }
    }

    return result;
  }

  if (isPlainObject(node)) {
    const result = {};

    for (const key of Object.keys(node)) {
      const value = node[key];
      const childPath = path ? `${path}.${key}` : key;
      const isKept = keepSet.has(key);

      // Strip debug/trace/internal keys unless explicitly protected by keepFields.
      if (!isKept && isDebugKey(key)) {
        recordRemovedPath(removedPaths, childPath);
        continue;
      }

      // If protected by keepFields and the value is null or primitive/empty,
      // keep its original value untouched.
      if (isKept && !Array.isArray(value) && !isPlainObject(value)) {
        result[key] = value;
        continue;
      }

      // If protected by keepFields and the value is already empty [] or {}, keep it.
      if (isKept && isEmptyValue(value)) {
        result[key] = Array.isArray(value) ? [] : {};
        continue;
      }

      const prunedValue = pruneNode(value, keepSet, removedPaths, childPath, depth + 1);

      if (!isKept && isEmptyValue(prunedValue)) {
        recordRemovedPath(removedPaths, childPath);
        continue;
      }

      result[key] = prunedValue;
    }

    return result;
  }

  // Primitives (string, number, boolean, null) are returned as-is.
  return node;
}

/**
 * Prunes bloated fields from a JSON value and returns both the pruned copy
 * and up to 500 dot/bracket paths that were removed.
 *
 * @param {*} node - Parsed JSON value
 * @param {string[]} [keepFields=[]] - Field names that must never be removed
 * @returns {{ pruned: *, removedPaths: string[] }}
 */
function pruneWithReport(node, keepFields = []) {
  const keepSet = keepFields instanceof Set
    ? keepFields
    : new Set(Array.isArray(keepFields) ? keepFields : []);
  const removedPaths = [];
  const pruned = pruneNode(node, keepSet, removedPaths, '', 0);

  return { pruned, removedPaths };
}

/**
 * Prunes bloated fields from a JSON value and returns the new pruned copy.
 *
 * @param {*} node - Parsed JSON value
 * @param {string[]} [keepFields=[]] - Field names that must never be removed
 * @returns {*}
 */
function pruneJson(node, keepFields = []) {
  const keepSet = keepFields instanceof Set
    ? keepFields
    : new Set(Array.isArray(keepFields) ? keepFields : []);

  return pruneNode(node, keepSet, null, '', 0);
}

module.exports = {
  pruneJson,
  pruneWithReport,
};
