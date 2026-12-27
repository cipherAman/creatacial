import { NextRequest, NextResponse } from "next/server";
import { verifySignatureAppRouter } from "@upstash/qstash/nextjs";
import { WorkerService } from "@/lib/services/worker.service";
import { AppError, NotFoundError, ValidationError } from "@/lib/utils/errors";
import type { JobType, PublishJobData, AnalyticsJobData, NotificationJobData } from "@/lib/queues";

const VALID_JOB_TYPES = new Set<JobType>(["publish", "analytics", "notification"]);

function nonRetryableResponse(message: string, status: number = 400) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: { "Upstash-NonRetryable-Error": "true" },
    }
  );
}

async function handler(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") as JobType | null;
  if (!type || !VALID_JOB_TYPES.has(type)) {
    return nonRetryableResponse("Unknown job type", 400);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return nonRetryableResponse("Invalid JSON payload", 400);
  }

  try {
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
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`[QStash] Job failed (${type}):`, message);

    if (error instanceof NotFoundError || error instanceof ValidationError) {
      return nonRetryableResponse(message, error.statusCode);
    }

    const status = error instanceof AppError && error.statusCode >= 500 ? error.statusCode : 500;
    return NextResponse.json({ error: message }, { status }); // 5xx tells QStash to retry
  }
}

export const POST = verifySignatureAppRouter(handler);
