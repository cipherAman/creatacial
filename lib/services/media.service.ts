// ─── Media Service ──────────────────────────────────────
// Manages media uploads to Cloudinary/S3 and asset tracking

import { prisma } from "@/lib/prisma";
import { MediaError } from "@/lib/utils/errors";
import { MEDIA } from "@/lib/constants";

import { v2 as cloudinary } from "cloudinary";

// Initialize Cloudinary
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

export class MediaService {
  private static cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";

  static async upload(userId: string, file: File): Promise<UploadResult> {
    // Validate file
    if (file.size > MEDIA.MAX_FILE_SIZE) {
      throw new MediaError(`File too large. Max size: ${MEDIA.MAX_FILE_SIZE / 1024 / 1024}MB`);
    }

    const isImage = (MEDIA.ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type);
    const isVideo = (MEDIA.ALLOWED_VIDEO_TYPES as readonly string[]).includes(file.type);
    if (!isImage && !isVideo) {
      throw new MediaError(`Unsupported file type: ${file.type}`);
    }

    // Upload to Cloudinary
    const uploadResult = await this._uploadToCloudinary(file);

    // Save asset record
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

    // Delete from Cloudinary
    if (asset.publicId) {
      const resourceType = asset.type === "VIDEO" ? "video" : "image";
      await this._deleteFromCloudinary(asset.publicId, resourceType);
    }

    await prisma.mediaAsset.delete({ where: { id: assetId } });
  }

  // ─── Cloudinary Integration ─────────────────────────────

  private static async _uploadToCloudinary(file: File): Promise<{
    secure_url: string;
    thumbnail_url?: string;
    public_id: string;
    width?: number;
    height?: number;
    duration?: number;
  }> {
    if (!this.cloudName) {
      // Fallback: store locally (development mode)
      return {
        secure_url: `/uploads/${Date.now()}-${file.name}`,
        public_id: `local_${Date.now()}`,
      };
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      return new Promise((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          { resource_type: "auto", folder: "creatacial" },
          (error, result) => {
            if (error || !result) {
              reject(error || new Error("Cloudinary upload failed"));
            } else {
              resolve({
                secure_url: result.secure_url,
                thumbnail_url: result.secure_url.replace(/\/upload\//, "/upload/w_200,h_200,c_fill/"),
                public_id: result.public_id,
                width: result.width,
                height: result.height,
                duration: result.duration,
              });
            }
          }
        ).end(buffer);
      });
    } catch (err: any) {
      throw new MediaError(`Cloudinary upload failed: ${err.message}`);
    }
  }

  private static async _deleteFromCloudinary(publicId: string, resourceType: string = "image"): Promise<void> {
    if (!this.cloudName) return;
    try {
      await new Promise((resolve, reject) => {
        cloudinary.uploader.destroy(
          publicId,
          { resource_type: resourceType },
          (error, result) => {
            if (error) reject(error);
            else resolve(result);
          }
        );
      });
    } catch (err) {
      console.error("[MediaService] Failed to delete from Cloudinary:", err);
    }
  }
}
