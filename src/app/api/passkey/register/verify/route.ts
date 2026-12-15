import { NextRequest, NextResponse } from "next/server";
import {
  verifyRegistrationResponse,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import {
  CHALLENGE_COOKIE_NAME,
  getOwnerServerSupabase,
  verifyChallengeCookie,
  verifySetupPin,
} from "@/lib/passkeyServer";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      pin?: string;
      response?: RegistrationResponseJSON;
      deviceName?: string;
    };

    if (!verifySetupPin(body.pin || "")) {
      return NextResponse.json(
        { error: "Mã xác nhận chủ nhân không đúng." },
        { status: 401 }
      );
    }

    if (!body.response) {
      return NextResponse.json(
        { error: "Thiếu dữ liệu xác thực Face ID." },
        { status: 400 }
      );
    }

    const cookieToken = req.cookies.get(CHALLENGE_COOKIE_NAME)?.value;
    const challengeData = verifyChallengeCookie(cookieToken, "register");
    if (!challengeData) {
      return NextResponse.json(
        { error: "Phiên kích hoạt Face ID đã hết hạn. Bạn thử lại nhé." },
        { status: 400 }
      );
    }

    const verification = await verifyRegistrationResponse({
      response: body.response,
      expectedChallenge: challengeData.challenge,
      expectedOrigin: challengeData.origin,
      expectedRPID: challengeData.rpID,
      requireUserVerification: true,
    });

    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json(
        { error: "Không thể xác minh chữ ký Face ID." },
        { status: 401 }
      );
    }

    const { credential } = verification.registrationInfo;
    const publicKeyBase64 = Buffer.from(credential.publicKey).toString(
      "base64"
    );

    const { client, session, user } = await getOwnerServerSupabase();

    const { error: upsertErr } = await client.from("owner_passkeys").upsert(
      {
        credential_id: credential.id,
        user_id: user.id,
        public_key: publicKeyBase64,
        counter: credential.counter,
        transports:
          credential.transports || body.response.response.transports || [],
        device_name: (body.deviceName || "iPhone Face ID").slice(0, 80),
        last_used_at: new Date().toISOString(),
      },
      { onConflict: "credential_id" }
    );

    if (upsertErr) {
      return NextResponse.json(
        { error: `Không thể lưu khóa Face ID: ${upsertErr.message}` },
        { status: 500 }
      );
    }

    const res = NextResponse.json({
      verified: true,
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    res.cookies.delete(CHALLENGE_COOKIE_NAME);
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Xác thực kích hoạt Face ID thất bại.",
      },
      { status: 500 }
    );
  }
}
