import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
const credentials = z.object({
  email: z.email().max(254).toLowerCase(),
  password: z.string().min(12).max(128),
});
export const registration = credentials.extend({
  name: z.string().trim().min(1).max(60),
});
export { hash, verify } from "./password.js";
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
