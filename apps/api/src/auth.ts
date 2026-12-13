import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
const derive = promisify(scrypt);
const credentials = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(12).max(128),
});
export const registration = credentials.extend({
  name: z.string().trim().min(1).max(60),
});
export async function hash(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  const value = (await derive(password, salt, 64)) as Buffer;
  return salt + ":" + value.toString("hex");
}
export async function verify(password: string, stored?: string) {
  const actual = await hash(password, stored?.split(":")[0]);
  return !!stored && timingSafeEqual(Buffer.from(actual), Buffer.from(stored));
}
export function sessions(secret: string) {
  const key = new TextEncoder().encode(secret);
  return {
    issue: (id: string) =>
      new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(id)
        .setIssuer("finsight")
        .setAudience("web")
        .setIssuedAt()
        .setExpirationTime("2h")
        .sign(key),
    async read(token: string) {
      try {
        return (
          await jwtVerify(token, key, {
            algorithms: ["HS256"],
            issuer: "finsight",
            audience: "web",
          })
        ).payload.sub;
      } catch {
        return undefined;
      }
    },
  };
}
export { credentials };
