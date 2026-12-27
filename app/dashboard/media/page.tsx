"use client";

import { useState, useEffect, useRef } from "react";
import { ImageIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { gql } from "@/lib/graphql-client";

interface MediaAsset {
  id: string;
  fileName: string;
  mimeType: string;
  type: string;
  size: number;
  url: string;
  thumbnailUrl?: string;
  width?: number;
  height?: number;
  duration?: number;
  createdAt: string;
}

async function queryMediaAssets(signal?: AbortSignal) {
  return gql<{ mediaAssets: MediaAsset[] }>(
    `query GetMediaAssets {
      mediaAssets(limit: 50) {
        id
        fileName
        mimeType
        type
        size
        url
        thumbnailUrl
        width
        height
        duration
        createdAt
      }
    }`,
    undefined,
    { signal }
  );
}

export default function MediaPage() {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [selectedAsset, setSelectedAsset] = useState<MediaAsset | null>(null);
  const [copySuccess, setCopySuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchAssets = async (signal?: AbortSignal) => {
    try {
      const data = await queryMediaAssets(signal);
      if (!signal?.aborted) {
        setAssets(data.mediaAssets);
      }
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        setError(err.message || "Failed to load media assets");
      }
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    async function init() {
      try {
        const data = await queryMediaAssets(controller.signal);
        if (!controller.signal.aborted) {
          setAssets(data.mediaAssets);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError") {
          setError(err.message || "Failed to load media assets");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }
    void init();
    return () => controller.abort();
  }, []);

  const handleFileUpload = async (file: File) => {
    setUploading(true);
    setError("");
    const formData = new FormData();
    formData.append("file", file);

    try {
      const token = localStorage.getItem("session_token");
      const headers: Record<string, string> = {};
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch("/api/media/upload", {
        method: "POST",
        headers,
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to upload file");
      }

      await fetchAssets();
    } catch (err: any) {
      setError(err.message || "Failed to upload file");
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      void handleFileUpload(e.target.files[0]);
    }
    e.target.value = "";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this media asset?")) return;
    try {
      await gql(`
        mutation DeleteAsset($id: String!) {
          deleteMediaAsset(id: $id)
        }
      `, { id });
      await fetchAssets();
    } catch (err: any) {
      alert(err.message || "Failed to delete asset");
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (isoStr: string) => {
    try {
      const date = new Date(isoStr);
      return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    } catch {
      return "recently";
    }
  };

  if (loading) {
    return (
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", minHeight: 400 }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 15 }}>Loading media library...</div>
      </div>
    );
  }

  return (
    <div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        style={{ display: "none" }}
        accept="image/*,video/*"
      />

      <div className="animate-fade-in" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700, display: "flex", alignItems: "center", gap: 10 }}>
            <ImageIcon size={24} /> Media Library
          </h1>
          <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>
            Upload, organize, and reuse your media assets.
          </p>
        </div>
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="btn btn-primary"
        >
          <PlusIcon size={16} /> {uploading ? "Uploading..." : "Upload"}
        </button>
      </div>

      {error && (
        <div style={{ padding: 14, borderRadius: "var(--radius-md)", background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "var(--error)", marginBottom: 24 }}>
          {error}
        </div>
      )}

      {/* Upload zone */}
      <div
        className="animate-fade-in-up stagger-1"
        onClick={() => fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        style={{
          border: uploading ? "2px dashed var(--primary-500)" : "2px dashed var(--border-strong)",
          borderRadius: "var(--radius-lg)",
          padding: "40px 24px",
          textAlign: "center",
          marginBottom: 24,
          cursor: "pointer",
          background: uploading ? "rgba(99,102,241,0.02)" : "transparent",
          transition: "all var(--transition-base)",
        }}
      >
        <span style={{ color: uploading ? "var(--primary-400)" : "var(--text-muted)" }}>
          <ImageIcon size={32} />
        </span>
        <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 12 }}>
          {uploading ? "Uploading file to storage..." : "Drag & drop files here, or click to browse"}
        </p>
        <p style={{ color: "var(--text-muted)", fontSize: 12, marginTop: 4 }}>
          Supports JPG, PNG, GIF, WEBP, MP4, WebM — Max 50MB
        </p>
      </div>

       {/* Media grid */}
      {assets.length === 0 ? (
        <div className="card text-center" style={{ padding: 48 }}>
          <p style={{ color: "var(--text-secondary)", fontSize: 14 }}>No media assets uploaded yet.</p>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 14 }}>
          {assets.map((item, i) => {
            const isVideo = item.type === "VIDEO" || item.mimeType.startsWith("video/");
            return (
              <div
                key={item.id}
                onClick={() => setSelectedAsset(item)}
                className={`glass-card card-interactive animate-fade-in-up stagger-${Math.min(i + 1, 6)}`}
                style={{ padding: 0, overflow: "hidden", position: "relative", cursor: "pointer" }}
              >
                <div style={{
                  height: 140,
                  position: "relative",
                  background: isVideo ? "linear-gradient(135deg, rgba(6,182,212,0.1), rgba(6,182,212,0.02))" : "linear-gradient(135deg, rgba(99,102,241,0.1), rgba(99,102,241,0.02))",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}>
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.fileName}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : !isVideo && item.url.startsWith("http") ? (
                    <img
                      src={item.url}
                      alt={item.fileName}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <span style={{ fontSize: 32, opacity: 0.4 }}>{isVideo ? "🎬" : "🖼️"}</span>
                  )}

                  {/* Absolute delete button on hover overlay */}
                  <button
                    onClick={(e) => handleDelete(item.id, e)}
                    style={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      width: 28,
                      height: 28,
                      borderRadius: 6,
                      background: "rgba(239,68,68,0.9)",
                      color: "#fff",
                      border: "none",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
                      zIndex: 10
                    }}
                  >
                    <TrashIcon size={14} />
                  </button>
                </div>
                <div style={{ padding: "12px 14px" }}>
                  <div style={{ fontSize: 13, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {item.fileName}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{formatSize(item.size)}</span>
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{formatDate(item.createdAt)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightbox / Preview Modal */}
      {selectedAsset && (
        <div
          onClick={() => {
            setSelectedAsset(null);
            setCopySuccess(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.85)",
            backdropFilter: "blur(8px)",
            zIndex: 9999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
            animation: "fadeIn 0.2s ease-out"
          }}
        >
          <div
            className="media-modal-grid"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-lg)",
              maxWidth: 800,
              width: "100%",
              display: "grid",
              gridTemplateColumns: "minmax(0, 1.2fr) minmax(0, 0.8fr)",
              overflow: "hidden",
              boxShadow: "var(--shadow-lg)",
              maxHeight: "85vh"
            }}
          >
            {/* Left side: Media Preview */}
            <div style={{
              background: "#000",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 300,
              maxHeight: "85vh",
              position: "relative"
            }}>
              {(selectedAsset.type === "VIDEO" || selectedAsset.mimeType.startsWith("video/")) ? (
                <video
                  src={selectedAsset.url}
                  controls
                  autoPlay
                  style={{ maxWidth: "100%", maxHeight: "80vh", objectFit: "contain" }}
                />
              ) : (
                <img
                  src={selectedAsset.url}
                  alt={selectedAsset.fileName}
                  style={{ maxWidth: "100%", maxHeight: "80vh", objectFit: "contain" }}
                />
              )}
            </div>

            {/* Right side: Information & Actions */}
            <div style={{
              padding: 24,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              borderLeft: "1px solid var(--border)",
              background: "var(--bg-surface)"
            }}>
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", wordBreak: "break-all" }}>
                    {selectedAsset.fileName}
                  </h3>
                  <button
                    onClick={() => {
                      setSelectedAsset(null);
                      setCopySuccess(false);
                    }}
                    style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 18 }}
                  >
                    ✕
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 13, marginBottom: 24 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Type</span>
                    <span style={{ fontWeight: 500 }}>{selectedAsset.mimeType}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>
                    <span style={{ color: "var(--text-secondary)" }}>File Size</span>
                    <span style={{ fontWeight: 500 }}>{formatSize(selectedAsset.size)}</span>
                  </div>
                  {selectedAsset.width && selectedAsset.height && (
                    <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>
                      <span style={{ color: "var(--text-secondary)" }}>Dimensions</span>
                      <span style={{ fontWeight: 500 }}>{selectedAsset.width} × {selectedAsset.height} px</span>
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>
                    <span style={{ color: "var(--text-secondary)" }}>Uploaded</span>
                    <span style={{ fontWeight: 500 }}>{formatDate(selectedAsset.createdAt)}</span>
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(selectedAsset.url);
                      setCopySuccess(true);
                      setTimeout(() => setCopySuccess(false), 2000);
                    } catch (err) {
                      console.error("Failed to copy URL", err);
                    }
                  }}
                  className="btn btn-secondary"
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  {copySuccess ? "✓ Copied Link" : "📋 Copy File URL"}
                </button>
                <a
                  href={selectedAsset.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-primary"
                  style={{ width: "100%", justifyContent: "center", textDecoration: "none", display: "inline-flex" }}
                >
                  🌐 Open in New Tab
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
