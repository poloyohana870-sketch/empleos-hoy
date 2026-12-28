const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const SCRYPT_PREFIX = 'scrypt';
const SCRYPT_KEY_LEN = 64;
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;

function scryptAsync(password, salt, keyLen, options) {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keyLen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

async function hashPassword(plainPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(String(plainPassword), salt, SCRYPT_KEY_LEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `${SCRYPT_PREFIX}$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString('hex')}`;
}

async function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash) return false;
  const hashStr = String(storedHash);

  if (hashStr.startsWith(`${SCRYPT_PREFIX}$`)) {
    const parts = hashStr.split('$');
    if (parts.length !== 6) return false;
    const [, nStr, rStr, pStr, salt, expectedHex] = parts;
    const N = Number(nStr);
    const r = Number(rStr);
    const p = Number(pStr);
    if (!N || !r || !p || !salt || !expectedHex) return false;

    try {
      const expected = Buffer.from(expectedHex, 'hex');
      if (expected.length === 0) return false;
      const derived = await scryptAsync(String(plainPassword), salt, expected.length, { N, r, p });
      return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  // Backward compatibility for existing bcrypt ($2a$/$2b$) password hashes
  try {
    return await bcrypt.compare(String(plainPassword), hashStr);
  } catch {
    return false;
  }
}

function needsRehash(storedHash) {
  return !String(storedHash || '').startsWith(`${SCRYPT_PREFIX}$`);
}

module.exports = {
  hashPassword,
  verifyPassword,
  needsRehash,
};
