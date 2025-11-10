"use strict";

/**
 * Convert a plaintext string into a Uint8Array for SubtleCrypto functions.
 * @param {string} str
 * @returns {Uint8Array}
 */
export function stringToBuffer(str) {
  return new TextEncoder().encode(str);
}

/**
 * Convert a buffer (ArrayBuffer / Uint8Array) back into a string.
 * @param {BufferSource} buf
 * @returns {string}
 */
export function bufferToString(buf) {
  return new TextDecoder().decode(buf);
}

/**
 * Base64-encode an ArrayBuffer or Uint8Array.
 * Works in both browser and Node.js.
 * @param {ArrayBuffer|Uint8Array} buf
 * @returns {string}
 */
export function encodeBuffer(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (typeof window !== "undefined" && window.btoa) {
    // Browser
    let binary = "";
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return window.btoa(binary);
  } else {
    // Node.js
    return Buffer.from(bytes).toString("base64");
  }
}

/**
 * Decode a Base64 string to an ArrayBuffer.
 * Works in both browser and Node.js.
 * @param {string} base64
 * @returns {ArrayBuffer}
 */
export function decodeBuffer(base64) {
  let bytes;
  if (typeof window !== "undefined" && window.atob) {
    // Browser
    const binary = window.atob(base64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
  } else {
    // Node.js
    bytes = new Uint8Array(Buffer.from(base64, "base64"));
  }
  return bytes.buffer;
}

/**
 * Generate cryptographically secure random bytes (Uint8Array).
 * Works in both browser and Node.js.
 * @param {number} len
 * @returns {Uint8Array}
 */
export function getRandomBytes(len) {
  if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
    return window.crypto.getRandomValues(new Uint8Array(len));
  } else if (typeof globalThis !== "undefined" && globalThis.crypto?.getRandomValues) {
    return globalThis.crypto.getRandomValues(new Uint8Array(len));
  } else {
    // Node.js fallback
    const crypto = require("crypto");
    return crypto.randomBytes(len);
  }
}

/**
 * Concatenate multiple ArrayBuffers / Uint8Arrays into a single ArrayBuffer.
 * @param  {...(ArrayBuffer|Uint8Array)} buffers
 * @returns {ArrayBuffer}
 */
export function concatBuffers(...buffers) {
  const views = buffers.map((b) => (b instanceof Uint8Array ? b : new Uint8Array(b)));
  const totalLength = views.reduce((sum, v) => sum + v.byteLength, 0);
  const out = new Uint8Array(totalLength);
  let offset = 0;
  for (const v of views) {
    out.set(v, offset);
    offset += v.byteLength;
  }
  return out.buffer;
}
