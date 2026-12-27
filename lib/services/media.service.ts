// ─── Media Service ──────────────────────────────────────
// Manages media uploads to Cloudinary/S3 and asset tracking

import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { MediaError } from "@/lib/utils/errors";
import { MEDIA } from "@/lib/constants";

import { v2 as cloudinary } from "cloudinary";

if (process.env.CLOUDINARY_CLOUD_NAME) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}

export interface UploadResult {
  id: string;
  url: string;
  thumbnailUrl?: string;
  publicId?: string;
  mimeType: string;
  size: number;
}

function buildThumbnailUrl(secureUrl: string, isVideo: boolean): string {
  const transformed = secureUrl.replace(
    /\/upload\//,
    isVideo ? "/upload/w_200,h_200,c_fill,so_auto/" : "/upload/w_200,h_200,c_fill/"
  );
  return isVideo ? transformed.replace(/\.(mp4|mov|webm|mkv)(\?.*)?$/i, ".jpg$2") : transformed;
}

export class MediaService {
  private static cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";

  static async upload(userId: string, file: File): Promise<UploadResult> {
    if (file.size > MEDIA.MAX_FILE_SIZE) {
      throw new MediaError(`File too large. Max size: ${MEDIA.MAX_FILE_SIZE / 1024 / 1024}MB`);
    }

    const isImage = (MEDIA.ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type);
    const isVideo = (MEDIA.ALLOWED_VIDEO_TYPES as readonly string[]).includes(file.type);
    if (!isImage && !isVideo) {
      throw new MediaError(`Unsupported file type: ${file.type}`);
    }

    const uploadResult = await this._uploadToCloudinary(file, isVideo);

    const asset = await prisma.mediaAsset.create({
      data: {
        userId,
        type: isVideo ? "VIDEO" : "IMAGE",
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        url: uploadResult.secure_url,
        thumbnailUrl: uploadResult.thumbnail_url,
        publicId: uploadResult.public_id,
        width: uploadResult.width,
        height: uploadResult.height,
        duration: uploadResult.duration,
      },
    });

    return {
      id: asset.id,
      url: asset.url,
      thumbnailUrl: asset.thumbnailUrl ?? undefined,
      publicId: asset.publicId ?? undefined,
      mimeType: asset.mimeType,
      size: asset.size,
    };
  }

  static async getUserAssets(userId: string, opts: { limit?: number; offset?: number } = {}) {
    const { limit = 30, offset = 0 } = opts;
    return prisma.mediaAsset.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    });
  }

  static async delete(userId: string, assetId: string) {
    const asset = await prisma.mediaAsset.findFirst({ where: { id: assetId, userId } });
    if (!asset) throw new MediaError("Asset not found");

    if (asset.publicId?.startsWith("local_") && asset.url.startsWith("/uploads/")) {
      const uploadsDir = path.resolve(process.cwd(), "public", "uploads");
      const filePath = path.resolve(process.cwd(), "public", asset.url.replace(/^\/+/, ""));
      if (filePath.startsWith(uploadsDir + path.sep)) {
        await unlink(filePath).catch(() => {});
      }
    } else if (asset.publicId) {
      const resourceType = asset.type === "VIDEO" ? "video" : "image";
      await this._deleteFromCloudinary(asset.publicId, resourceType);
    }

    await prisma.mediaAsset.delete({ where: { id: assetId } });
  }

  // ─── Cloudinary Integration ─────────────────────────────

  private static async _uploadToCloudinary(file: File, isVideo: boolean): Promise<{
    secure_url: string;
    thumbnail_url?: string;
    public_id: string;
    width?: number;
    height?: number;
    duration?: number;
  }> {
    if (!this.cloudName) {
      if (process.env.NODE_ENV === "production") {
        throw new MediaError("Media storage is not configured (CLOUDINARY_CLOUD_NAME missing)");
      }
      const ext = path.extname(file.name).replace(/[^a-zA-Z0-9.]/g, "").slice(0, 10);
      const filename = `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`;
      const uploadsDir = path.resolve(process.cwd(), "public", "uploads");
      await mkdir(uploadsDir, { recursive: true });
      const buffer = Buffer.from(await file.arrayBuffer());
      await writeFile(path.join(uploadsDir, filename), buffer);

      const url = `/uploads/${filename}`;
      return {
        secure_url: url,
        thumbnail_url: isVideo ? undefined : url,
        public_id: `local_${filename}`,
      };
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      return await new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          { resource_type: "auto", folder: "creatacial" },
          (error, result) => {
            if (error || !result) {
              reject(error || new Error("Cloudinary upload failed"));
            } else {
              resolve({
                secure_url: result.secure_url,
                thumbnail_url: buildThumbnailUrl(result.secure_url, isVideo),
                public_id: result.public_id,
                width: result.width,
                height: result.height,
                duration: result.duration,
              });
            }
          }
        ).end(buffer);
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown upload error";
      throw new MediaError(`Cloudinary upload failed: ${message}`);
    }
  }

  private static async _deleteFromCloudinary(publicId: string, resourceType: string = "image"): Promise<void> {
    if (!this.cloudName) return;
    await new Promise<void>((resolve, reject) => {
      cloudinary.uploader.destroy(
        publicId,
        { resource_type: resourceType },
        (error, result) => {
          if (error) {
            reject(new MediaError(`Failed to delete remote media: ${error.message}`));
            return;
          }
          if (result?.result && result.result !== "ok" && result.result !== "not found") {
            reject(new MediaError(`Failed to delete remote media: ${result.result}`));
            return;
          }
          resolve();
        }
      );
    });
  }
}
