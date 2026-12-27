// ─── Media Upload Endpoint ──────────────────────────────
// POST /api/media/upload
// Accepts multipart/form-data with a "file" field

import { NextRequest, NextResponse } from "next/server";
import { MediaService } from "@/lib/services/media.service";
import { authenticateRequest, extractToken } from "@/lib/middleware/auth-guard";
import { AppError } from "@/lib/utils/errors";

export async function POST(request: NextRequest) {
  const token = extractToken(request);
  if (!token) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const auth = await authenticateRequest(token);
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No file provided or invalid file format" }, { status: 400 });
    }

    const result = await MediaService.upload(auth.user.id, file);
    return NextResponse.json(result);
  } catch (error: unknown) {
    console.error("[Upload API] Failed to upload file:", error);
    const status = error instanceof AppError ? error.statusCode : 500;
    const message =
      error instanceof AppError
        ? error.message
        : process.env.NODE_ENV === "development" && error instanceof Error
          ? error.message
          : "Failed to upload file to storage";
    return NextResponse.json({ error: message }, { status });
  }
}
