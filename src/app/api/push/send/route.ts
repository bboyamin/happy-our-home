import { NextRequest, NextResponse } from "next/server";
import webpush from "web-push";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  try {
    const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
    const vapidSubject = process.env.VAPID_SUBJECT || "mailto:family@happyhome.local";

    if (!vapidPublic || !vapidPrivate || !isSupabaseConfigured) {
      return NextResponse.json({ success: true, sent: 0, skipped: true });
    }

    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

    const body = await req.json();
    const { title, message, targetMemberId, excludeMemberId, url = "/" } = body;

    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ success: true, sent: 0, skipped: true });
    }

    let query = supabase.from("push_subscriptions").select("*");
    if (targetMemberId && targetMemberId !== "all") {
      query = query.eq("member_id", targetMemberId);
    } else if (excludeMemberId) {
      query = query.neq("member_id", excludeMemberId);
    }

    const { data: subs } = await query;
    if (!subs || subs.length === 0) {
      return NextResponse.json({ success: true, sent: 0 });
    }

    const payload = JSON.stringify({
      title: title || "행복우리집 🏡",
      body: message || "가족에게서 따뜻한 소식이 도착했어요!",
      url,
    });

    let sent = 0;
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        );
        sent++;
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        }
      }
    }

    return NextResponse.json({ success: true, sent });
  } catch (err) {
    console.error("[/api/push/send error]", err);
    return NextResponse.json({ success: false, sent: 0 });
  }
}
