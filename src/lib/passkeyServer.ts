import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

export const CHALLENGE_COOKIE_NAME = "kyniem_pk_challenge";

export interface PasskeyRow {
  credential_id: string;
  user_id: string;
  public_key: string; // base64
  counter: number;
  transports: string[];
  device_name: string;
}

export interface ChallengePayload {
  challenge: string;
  rpID: string;
  origin: string;
  purpose: "register" | "login";
  exp: number;
}

export function verifySetupPin(inputPin: string): boolean {
  const expected = (process.env.OWNER_SETUP_PIN || "").trim();
  const actual = (inputPin || "").trim();
  if (!expected || !actual) return false;
  const bufA = Buffer.from(expected, "utf-8");
  const bufB = Buffer.from(actual, "utf-8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function resolveRpFromRequest(req: NextRequest): {
  rpID: string;
  origin: string;
} {
  const rawHost =
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    "localhost:3000";
  const host = rawHost.split(",")[0].trim();
  const hostname = host.split(":")[0].toLowerCase();

  // Strictly allow localhost (dev) or *.vercel.app (deployment)
  const isAllowed =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".vercel.app");

  if (!isAllowed) {
    throw new Error("Domain không nằm trong danh sách cho phép.");
  }

  const protoHeader = req.headers.get("x-forwarded-proto");
  const proto = protoHeader
    ? protoHeader.split(",")[0].trim()
    : hostname === "localhost" || hostname === "127.0.0.1"
      ? "http"
      : "https";

  return {
    rpID: hostname,
    origin: `${proto}://${host}`,
  };
}

function getHmacSecret(): string {
  const secret = process.env.PASSKEY_HMAC_SECRET;
  if (!secret) {
    throw new Error("Thiếu cấu hình PASSKEY_HMAC_SECRET trên server.");
  }
  return secret;
}

export function signChallengeCookie(payload: ChallengePayload): string {
  const json = JSON.stringify(payload);
  const b64 = Buffer.from(json, "utf-8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getHmacSecret())
    .update(b64)
    .digest("base64url");
  return `${b64}.${sig}`;
}

export function verifyChallengeCookie(
  token: string | undefined,
  expectedPurpose: "register" | "login",
): ChallengePayload | null {
  if (!token || !token.includes(".")) return null;
  const [b64, sig] = token.split(".");
  if (!b64 || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getHmacSecret())
    .update(b64)
    .digest("base64url");

  const sigBuf = Buffer.from(sig, "utf-8");
  const expBuf = Buffer.from(expectedSig, "utf-8");
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(b64, "base64url").toString("utf-8"),
    ) as ChallengePayload;
    if (parsed.purpose !== expectedPurpose) return null;
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Signs in as the single locked owner on the server side so we can read/write
 * `owner_passkeys` under standard RLS and return a genuine Supabase session
 * ONLY after WebAuthn Face ID cryptographic verification succeeds.
 */
export async function getOwnerServerSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const email = process.env.OWNER_AUTH_EMAIL;
  const password = process.env.OWNER_AUTH_PASSWORD;

  if (!url || !key || !email || !password) {
    throw new Error("Thiếu biến môi trường cấu hình Owner trên server.");
  }

  const client = createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await client.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.session || !data.user) {
    throw new Error("Không thể khởi tạo phiên xác thực chủ nhân.");
  }

  return {
    client,
    session: data.session,
    user: data.user,
  };
}
