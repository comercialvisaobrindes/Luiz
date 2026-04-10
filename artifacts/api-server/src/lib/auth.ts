import crypto from "crypto";

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "visaocrm_salt").digest("hex");
}

export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

export function generateToken(userId: number): string {
  const payload = { userId, iat: Date.now() };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64");
  const sig = crypto.createHmac("sha256", process.env.SESSION_SECRET || "default_secret").update(encoded).digest("hex");
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string): { userId: number } | null {
  try {
    const [encoded, sig] = token.split(".");
    if (!encoded || !sig) return null;
    const expected = crypto.createHmac("sha256", process.env.SESSION_SECRET || "default_secret").update(encoded).digest("hex");
    if (sig !== expected) return null;
    const payload = JSON.parse(Buffer.from(encoded, "base64").toString());
    return { userId: payload.userId };
  } catch {
    return null;
  }
}
