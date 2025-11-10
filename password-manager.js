"use strict";

import {
  stringToBuffer,
  bufferToString,
  encodeBuffer,
  decodeBuffer,
  getRandomBytes,
  concatBuffers,
} from "./lib.js";

// SubtleCrypto setup for Node.js & browsers
let subtle;

function getSubtleCrypto() {
  if (subtle) return subtle; // cache
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    subtle = window.crypto.subtle; // browser
  } else if (typeof globalThis !== "undefined" && globalThis.crypto?.subtle) {
    subtle = globalThis.crypto.subtle; // Node 16+
  } else {
    // Node.js fallback
    const crypto = require("crypto"); // synchronous require
    subtle = crypto.webcrypto.subtle;
  }
  return subtle;
}

const PBKDF2_ITERATIONS = 100000;
const AES_IV_BYTES = 12;
const MAX_PASSWORD_LENGTH = 64;

export class Keychain {
  constructor(kvs = {}, secrets = {}) {
    this.kvs = kvs;
    this.secrets = secrets;
    this.subtle = getSubtleCrypto();
  }

  static _padStringToFixed(str) {
    let s = str.slice(0, MAX_PASSWORD_LENGTH);
    while (s.length < MAX_PASSWORD_LENGTH) s += "\0";
    return s;
  }

  async _encryptString(str) {
    const padded = Keychain._padStringToFixed(str);
    const iv = getRandomBytes(AES_IV_BYTES);
    const encoded = stringToBuffer(padded);
    const ciphertext = await this.subtle.encrypt(
      { name: "AES-GCM", iv },
      this.secrets.aesKey,
      encoded
    );
    return { iv: encodeBuffer(iv), data: encodeBuffer(ciphertext) };
  }

  async _decryptToString({ iv, data }) {
    const decrypted = await this.subtle.decrypt(
      { name: "AES-GCM", iv: decodeBuffer(iv) },
      this.secrets.aesKey,
      decodeBuffer(data)
    );
    return bufferToString(decrypted).replace(/\0+$/, "");
  }

  async _hmacDomain(domain) {
    const sig = await this.subtle.sign("HMAC", this.secrets.hmacKey, stringToBuffer(domain));
    return encodeBuffer(new Uint8Array(sig));
  }

  async set(domain, value) {
    const key = await this._hmacDomain(domain);
    const enc = await this._encryptString(value);
    const entryHashBuf = await this.subtle.digest(
      "SHA-256",
      concatBuffers(decodeBuffer(enc.data), stringToBuffer(key))
    );
    this.kvs[key] = { ...enc, entryHash: encodeBuffer(entryHashBuf) };
  }

  async get(domain) {
    const key = await this._hmacDomain(domain);
    const entry = this.kvs[key];
    if (!entry) return null;
    const checkHash = await this.subtle.digest(
      "SHA-256",
      concatBuffers(decodeBuffer(entry.data), stringToBuffer(key))
    );
    if (encodeBuffer(checkHash) !== entry.entryHash) throw new Error("Swap attack detected!");
    return this._decryptToString(entry);
  }

  async remove(domain) {
    const key = await this._hmacDomain(domain);
    if (this.kvs[key]) {
      delete this.kvs[key];
      return true;
    }
    return false;
  }

  async dump() {
    const repr = JSON.stringify({
      kvs: this.kvs,
      salt: encodeBuffer(this.secrets.salt),
      validation: this.secrets.validation,
    });
    const hashBuf = await this.subtle.digest("SHA-256", stringToBuffer(repr));
    return [repr, encodeBuffer(hashBuf)];
  }

  static async deriveKeys(password, salt) {
    const subtle = getSubtleCrypto();
    const keyMaterial = await subtle.importKey(
      "raw",
      stringToBuffer(password),
      "PBKDF2",
      false,
      ["deriveBits", "deriveKey"]
    );
    const aesKey = await subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      true,
      ["encrypt", "decrypt"]
    );
    const hmacBits = await subtle.deriveBits(
      { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
      keyMaterial,
      256
    );
    const hmacKey = await subtle.importKey(
      "raw",
      hmacBits,
      { name: "HMAC", hash: "SHA-256" },
      true,
      ["sign", "verify"]
    );
    return { aesKey, hmacKey };
  }

  static async init(password) {
    const salt = getRandomBytes(16);
    const secrets = await Keychain.deriveKeys(password, salt);
    secrets.salt = salt;
    const subtle = getSubtleCrypto();
    const validationTag = await subtle.sign("HMAC", secrets.hmacKey, stringToBuffer("validation"));
    secrets.validation = encodeBuffer(new Uint8Array(validationTag));
    return new Keychain({}, secrets);
  }

  static async load(password, repr, trustedHash) {
    const subtle = getSubtleCrypto();
    if (trustedHash) {
      const check = await subtle.digest("SHA-256", stringToBuffer(repr));
      if (encodeBuffer(check) !== trustedHash) throw new Error("Rollback or tampering detected!");
    }
    const parsed = JSON.parse(repr);
    const salt = decodeBuffer(parsed.salt);
    const secrets = await Keychain.deriveKeys(password, salt);
    const validationBytes = await subtle.sign("HMAC", secrets.hmacKey, stringToBuffer("validation"));
    const validationB64 = encodeBuffer(validationBytes);
    if (validationB64 !== parsed.validation) throw new Error("Invalid master password!");
    secrets.validation = parsed.validation;
    return new Keychain(parsed.kvs, secrets);
  }
}
