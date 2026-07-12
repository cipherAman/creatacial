import { NextRequest, NextResponse } from "next/server";
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { WorkerService } from "@/lib/services/worker.service";
import type { PublishJobData, AnalyticsJobData, NotificationJobData } from "@/lib/queues";

async function handler(req: NextRequest) {
  const url = new URL(req.url);
  const type = url.searchParams.get("type");

  try {
    const body = await req.json();

    switch (type) {
      case "publish":
        await WorkerService.handlePublish(body as PublishJobData);
        break;
      case "analytics":
        await WorkerService.handleAnalytics(body as AnalyticsJobData);
        break;
      case "notification":
        await WorkerService.handleNotification(body as NotificationJobData);
        break;
      default:
        return NextResponse.json({ error: "Unknown job type" }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(`[QStash] Job failed (${type}):`, error.message);
    return NextResponse.json({ error: error.message }, { status: 500 }); // Status 500 tells QStash to retry
  }
}

export const POST = verifySignatureAppRouter(handler);
