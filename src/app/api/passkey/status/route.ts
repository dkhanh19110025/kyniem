import { NextResponse } from "next/server";
import { getOwnerServerSupabase } from "@/lib/passkeyServer";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { client } = await getOwnerServerSupabase();
    const { count, error } = await client
      .from("owner_passkeys")
      .select("credential_id", { count: "exact", head: true });

    if (error) {
      return NextResponse.json({ enrolled: false, deviceCount: 0 });
    }

    const deviceCount = count ?? 0;
    return NextResponse.json({
      enrolled: deviceCount > 0,
      deviceCount,
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể kiểm tra trạng thái Face ID." },
      { status: 500 }
    );
  }
}
