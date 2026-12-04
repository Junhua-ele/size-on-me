import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const cookieName = 'som_try_on_session';
const sessionSeconds = 8 * 60 * 60;
const minute = 60_000;
const day = 24 * 60 * minute;

function equals(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function previewAccess(key) {
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(key ?? '')) return null;
  const sign = value => createHmac('sha256', key).update(value).digest('base64url');
  let failedAttempts = [];

  return {
    open(candidate) {
      const now = Date.now();
      failedAttempts = failedAttempts.filter(attempt => attempt > now - minute);
      if (failedAttempts.length >= 5) return { status: 429, error: 'Too many unlock attempts. Try again in a minute.' };
      if (!equals(candidate, key)) {
        failedAttempts.push(now);
        return { status: 401, error: 'The preview access key is incorrect.' };
      }
      const ticket = Math.floor(now / 1000 + sessionSeconds) + '.' + randomBytes(16).toString('base64url');
      return { cookie: `${cookieName}=${ticket}.${sign(ticket)}; Path=/ai-try-on/api/; HttpOnly; SameSite=Strict; Max-Age=${sessionSeconds}` };
    },
    authorized(request) {
      const value = request.headers.cookie?.match(new RegExp('(?:^|;\\s*)' + cookieName + '=([^;]+)'))?.[1] ?? '';
      if (!/^\d{10}\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/.test(value)) return false;
      const [expires, nonce, signature] = value.split('.');
      return Number(expires) > Date.now() / 1000 && equals(signature, sign(expires + '.' + nonce));
    },
  };
}

export function previewQuota(path) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA busy_timeout = 3000; CREATE TABLE IF NOT EXISTS attempts (started INTEGER NOT NULL);');
  const prune = db.prepare('DELETE FROM attempts WHERE started <= ?');
  const count = db.prepare('SELECT count(*) AS total FROM attempts WHERE started > ?');
  const reserve = db.prepare('INSERT INTO attempts(started) VALUES(?)');

  return () => {
    const now = Date.now();
    db.exec('BEGIN IMMEDIATE');
    try {
      prune.run(now - day);
      let retry;
      if (count.get(now - day).total >= 20) retry = 3600;
      else if (count.get(now - minute).total >= 3) retry = 60;
      else reserve.run(now);
      db.exec('COMMIT');
      return retry;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  };
}
