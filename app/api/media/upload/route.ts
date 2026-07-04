// ─── Media Upload Endpoint ──────────────────────────────
// POST /api/media/upload
// Accepts multipart/form-data with a "file" field

import { NextRequest, NextResponse } from "next/server";
import { MediaService } from "@/lib/services/media.service";
import { authenticateRequest, extractToken } from "@/lib/middleware/auth-guard";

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

    // Call media service upload
    const result = await MediaService.upload(auth.user.id, file);
    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[Upload API] Failed to upload file:", error);
    return NextResponse.json(
      { error: error.message || "Failed to upload file to storage" },
      { status: error.status || 500 }
    );
  }
}
