import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberId, subscription } = body;

    if (!memberId || !subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return NextResponse.json({ error: "유효한 푸시 구독 정보가 필요합니다." }, { status: 400 });
    }

    if (isSupabaseConfigured) {
      const supabase = getSupabaseClient();
      if (supabase) {
        await supabase.from("push_subscriptions").upsert(
          {
            member_id: memberId,
            endpoint: subscription.endpoint,
            p256dh: subscription.keys.p256dh,
            auth: subscription.keys.auth,
          },
          { onConflict: "endpoint" }
        );
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[/api/push/subscribe error]", err);
    return NextResponse.json({ error: "푸시 구독 저장에 실패했습니다." }, { status: 500 });
  }
}
