import { NextRequest, NextResponse } from "next/server";
import { generateAuthenticationOptions } from "@simplewebauthn/server";
import {
  CHALLENGE_COOKIE_NAME,
  getOwnerServerSupabase,
  PasskeyRow,
  resolveRpFromRequest,
  signChallengeCookie,
} from "@/lib/passkeyServer";

export async function POST(req: NextRequest) {
  try {
    const { rpID, origin } = resolveRpFromRequest(req);
    const { client } = await getOwnerServerSupabase();

    const { data: rows, error } = await client
      .from("owner_passkeys")
      .select("credential_id, transports");

    if (error || !rows || rows.length === 0) {
      return NextResponse.json(
        { error: "Chưa có Face ID nào được kích hoạt trên hệ thống." },
        { status: 404 }
      );
    }

    const passkeys = rows as Pick<PasskeyRow, "credential_id" | "transports">[];

    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: "required",
      allowCredentials: passkeys.map((pk) => ({
        id: pk.credential_id,
        transports: pk.transports?.length ? pk.transports : undefined,
      })),
    });

    const signedCookie = signChallengeCookie({
      challenge: options.challenge,
      rpID,
      origin,
      purpose: "login",
      exp: Date.now() + 120_000,
    });

    const res = NextResponse.json(options);
    res.cookies.set(CHALLENGE_COOKIE_NAME, signedCookie, {
      httpOnly: true,
      secure: origin.startsWith("https://"),
      sameSite: "lax",
      path: "/",
      maxAge: 120,
    });
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Không thể khởi tạo đăng nhập Face ID.",
      },
      { status: 500 }
    );
  }
}
