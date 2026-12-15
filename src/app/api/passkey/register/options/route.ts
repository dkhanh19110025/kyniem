import { NextRequest, NextResponse } from "next/server";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import {
  CHALLENGE_COOKIE_NAME,
  getOwnerServerSupabase,
  PasskeyRow,
  resolveRpFromRequest,
  signChallengeCookie,
  verifySetupPin,
} from "@/lib/passkeyServer";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { pin?: string };
    if (!verifySetupPin(body.pin || "")) {
      return NextResponse.json(
        { error: "Mã xác nhận chủ nhân không đúng." },
        { status: 401 }
      );
    }

    const { rpID, origin } = resolveRpFromRequest(req);
    const { client } = await getOwnerServerSupabase();

    const { data: existing } = await client
      .from("owner_passkeys")
      .select("credential_id, transports");

    const existingRows = (existing || []) as Pick<
      PasskeyRow,
      "credential_id" | "transports"
    >[];

    const options = await generateRegistrationOptions({
      rpName: "Kỷ Niệm",
      rpID,
      userName: "Chủ nhân Kỷ Niệm",
      userDisplayName: "Kỷ Niệm Cá Nhân",
      userID: new Uint8Array(Buffer.from("kyniem-owner-faceid-v1", "utf-8")),
      attestationType: "none",
      excludeCredentials: existingRows.map((row) => ({
        id: row.credential_id,
        transports: row.transports,
      })),
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "required",
      },
      preferredAuthenticatorType: "localDevice",
    });

    const signedCookie = signChallengeCookie({
      challenge: options.challenge,
      rpID,
      origin,
      purpose: "register",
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
            : "Không thể khởi tạo thiết lập Face ID.",
      },
      { status: 500 }
    );
  }
}
