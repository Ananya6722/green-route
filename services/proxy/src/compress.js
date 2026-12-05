'use strict';

const zlib = require('zlib');
const { promisify } = require('util');

const brotliCompressAsync = promisify(zlib.brotliCompress);
const gzipAsync = promisify(zlib.gzip);

const BROTLI_QUALITY = 5;
const GZIP_LEVEL = 6;

/**
 * Parses the client's Accept-Encoding header and picks the best supported
 * encoding in priority order: "br" -> "gzip" -> "identity".
 * Respects q=0 rejections (e.g. "br;q=0, gzip").
 *
 * @param {string | undefined} acceptEncoding
 * @returns {'br' | 'gzip' | 'identity'}
 */
function selectEncoding(acceptEncoding) {
  if (!acceptEncoding || typeof acceptEncoding !== 'string') {
    return 'identity';
  }

  const weights = new Map();

  for (const part of acceptEncoding.split(',')) {
    const [rawName, ...params] = part.trim().toLowerCase().split(';');
    if (!rawName) {
      continue;
    }

    // Default quality factor is 1.0 unless a q= parameter overrides it.
    let q = 1;
    for (const param of params) {
      const [key, val] = param.trim().split('=');
      if (key === 'q') {
        const parsed = Number.parseFloat(val);
        if (!Number.isNaN(parsed)) {
          q = parsed;
        }
      }
    }

    weights.set(rawName, q);
  }

  const supports = (name) => {
    if (weights.has(name)) {
      return weights.get(name) > 0;
    }
    if (weights.has('*')) {
      return weights.get('*') > 0;
    }
    return false;
  };

  if (supports('br')) {
    return 'br';
  }
  if (supports('gzip')) {
    return 'gzip';
  }
  return 'identity';
}

/**
 * Compresses a Buffer using Brotli at quality 5 (fast enough for multi-MB JSON).
 *
 * @param {Buffer} buffer
 * @returns {Promise<Buffer>}
 */
function compressBrotli(buffer) {
  return brotliCompressAsync(buffer, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buffer.length,
    },
  });
}

/**
 * Compresses a Buffer using the chosen encoding ("br", "gzip", or "identity").
 *
 * @param {Buffer} buffer
 * @param {'br' | 'gzip' | 'identity'} encoding
 * @returns {Promise<{ buffer: Buffer, encoding: 'br' | 'gzip' | 'identity' }>}
 */
async function compressBuffer(buffer, encoding) {
  if (encoding === 'br') {
    return {
      buffer: await compressBrotli(buffer),
      encoding: 'br',
    };
  }

  if (encoding === 'gzip') {
    return {
      buffer: await gzipAsync(buffer, { level: GZIP_LEVEL }),
      encoding: 'gzip',
    };
  }

  return {
    buffer,
    encoding: 'identity',
  };
}

/**
 * Computes the plain gzip (level 6) byte size of the ORIGINAL raw response.
 * Used only as the "why not just gzip?" baseline metric.
 *
 * @param {Buffer} rawBuffer
 * @returns {number}
 */
function gzipBaselineSize(rawBuffer) {
  return zlib.gzipSync(rawBuffer, { level: GZIP_LEVEL }).length;
}

module.exports = {
  selectEncoding,
  compressBrotli,
  compressBuffer,
  gzipBaselineSize,
};
