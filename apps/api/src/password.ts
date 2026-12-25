import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const salt = () => randomBytes(16).toString("hex");

export async function hash(password: string, passwordSalt = salt()) {
  const value = (await derive(password, passwordSalt, 64)) as Buffer;
  return passwordSalt + ":" + value.toString("hex");
}

export async function verify(password: string, stored?: string) {
  // Reject corrupt or unsupported records without throwing on unequal lengths.
  // Still derive a key for missing/invalid accounts to retain the normal cost.
  const match =
    typeof stored === "string" && stored.length === 161
      ? /^([0-9a-f]{32}):([0-9a-f]{128})$/.exec(stored)
      : null;
  const actual = (await derive(password, match?.[1] ?? salt(), 64)) as Buffer;
  return match !== null && timingSafeEqual(actual, Buffer.from(match[2], "hex"));
}
