import { NextResponse } from "next/server";
import { isDriveConfigured } from "@/lib/googleDrive";
import { isSupabaseConfigured } from "@/lib/supabase";

export async function GET() {
  return NextResponse.json({
    supabase: isSupabaseConfigured,
    googleDrive: isDriveConfigured(),
    upstageAi: Boolean(process.env.SOLAR_API_KEY),
    webPush: Boolean(
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY
    ),
    solarModel: process.env.SOLAR_MODEL || "solar-pro4",
  });
}
