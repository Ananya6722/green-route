'use strict';

/**
 * Media optimization hook for JSON payloads.
 *
 * @param {*} json - Pruned JSON value
 * @param {{ acceptsWebp?: boolean }} [ctx] - Request context hints
 * @returns {Promise<*>}
 */
async function optimizeMedia(json, ctx = {}) {
  // TODO: Implement WebP image URL/payload conversion here when ctx.acceptsWebp is true.
  void ctx;
  return json;
}

module.exports = {
  optimizeMedia,
};
