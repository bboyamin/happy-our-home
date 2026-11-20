import { NextRequest, NextResponse } from "next/server";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { memberId, subscription } = body;

    if (
      !memberId ||
      !subscription?.endpoint ||
      !subscription?.keys?.p256dh ||
      !subscription?.keys?.auth
    ) {
      return NextResponse.json(
        { error: "유효한 푸시 구독 정보가 필요합니다." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json(
        { error: "Supabase가 아직 연결되지 않았습니다." },
        { status: 503 }
      );
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase 클라이언트를 초기화할 수 없습니다." },
        { status: 503 }
      );
    }

    const { error } = await supabase.from("push_subscriptions").upsert(
      {
        member_id: memberId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
      { onConflict: "endpoint" }
    );

    if (error) {
      console.error("[/api/push/subscribe db error]", error);
      return NextResponse.json(
        { error: "푸시 구독 DB 저장에 실패했습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[/api/push/subscribe error]", err);
    return NextResponse.json(
      { error: "푸시 구독 저장에 실패했습니다." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json();
    const { endpoint } = body;

    if (!endpoint) {
      return NextResponse.json(
        { error: "삭제할 endpoint가 필요합니다." },
        { status: 400 }
      );
    }

    if (isSupabaseConfigured) {
      const supabase = getSupabaseClient();
      if (supabase) {
        const { error } = await supabase
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", endpoint);
        if (error) {
          console.error("[/api/push/subscribe delete error]", error);
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[/api/push/subscribe delete error]", err);
    return NextResponse.json(
      { error: "푸시 구독 해제에 실패했습니다." },
      { status: 500 }
    );
  }
}
