import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const commitSha = process.env.VERCEL_GIT_COMMIT_SHA || "";
  const deploymentId = process.env.VERCEL_DEPLOYMENT_ID || "";
  const buildId = commitSha ? commitSha.slice(0, 7) : deploymentId || "local";

  return NextResponse.json(
    {
      version: "1.0.0",
      buildId,
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    }
  );
}
