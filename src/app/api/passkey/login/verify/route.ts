import { NextRequest, NextResponse } from "next/server";
import {
  verifyAuthenticationResponse,
  type AuthenticationResponseJSON,
} from "@simplewebauthn/server";
import {
  CHALLENGE_COOKIE_NAME,
  getOwnerServerSupabase,
  PasskeyRow,
  verifyChallengeCookie,
} from "@/lib/passkeyServer";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      response?: AuthenticationResponseJSON;
    };

    if (!body.response) {
      return NextResponse.json(
        { error: "Thiếu dữ liệu phản hồi Face ID." },
        { status: 400 }
      );
    }

    const cookieToken = req.cookies.get(CHALLENGE_COOKIE_NAME)?.value;
    const challengeData = verifyChallengeCookie(cookieToken, "login");
    if (!challengeData) {
      return NextResponse.json(
        { error: "Phiên quét Face ID đã hết hạn. Bạn bấm quét lại nhé." },
        { status: 400 }
      );
    }

    const { client, session } = await getOwnerServerSupabase();

    const { data: row, error } = await client
      .from("owner_passkeys")
      .select("credential_id, user_id, public_key, counter, transports, device_name")
      .eq("credential_id", body.response.id)
      .single();

    if (error || !row) {
      return NextResponse.json(
        { error: "Thiết bị Face ID này không phải của chủ sở hữu." },
        { status: 403 }
      );
    }

    const passkey = row as PasskeyRow;
    const publicKeyBytes = new Uint8Array(
      Buffer.from(passkey.public_key, "base64")
    );

    const verification = await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: challengeData.challenge,
      expectedOrigin: challengeData.origin,
      expectedRPID: challengeData.rpID,
      requireUserVerification: true,
      credential: {
        id: passkey.credential_id,
        publicKey: publicKeyBytes,
        counter: Number(passkey.counter) || 0,
        transports: passkey.transports?.length ? passkey.transports : undefined,
      },
    });

    if (!verification.verified) {
      return NextResponse.json(
        { error: "Xác thực Face ID không hợp lệ." },
        { status: 401 }
      );
    }

    await client
      .from("owner_passkeys")
      .update({
        counter: verification.authenticationInfo.newCounter,
        last_used_at: new Date().toISOString(),
      })
      .eq("credential_id", passkey.credential_id);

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
            : "Không thể xác minh Face ID.",
      },
      { status: 401 }
    );
  }
}
