// Web Crypto only, so it works in the proxy (edge-compatible) and in route handlers.
export const SESSION_COOKIE = "jp_session";
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 30;

const enc = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hmac(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Token format: "<expiryMs>.<hmac(expiryMs)>", signed with a key derived from the password. */
export async function createSessionToken(password: string, now = Date.now()): Promise<string> {
  const exp = String(now + MAX_AGE_MS);
  return `${exp}.${await hmac("jobpilot:" + password, exp)}`;
}

export async function verifySessionToken(token: string | undefined, password: string, now = Date.now()): Promise<boolean> {
  if (!token || !password) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp)) return false;
  if (Number(exp) < now) return false;
  return safeEqual(sig, await hmac("jobpilot:" + password, exp));
}

export async function passwordMatches(input: string, password: string): Promise<boolean> {
  if (!password) return false;
  // Compare HMACs of both so length is not leaked.
  const a = await hmac("cmp", input);
  const b = await hmac("cmp", password);
  return safeEqual(a, b);
}

export const SESSION_MAX_AGE_SECONDS = MAX_AGE_MS / 1000;
