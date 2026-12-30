export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_EDGE = 1600;

export interface PreparedImage {
  src: string;
  width: number;
  height: number;
  base64: string;
  mimeType: "image/jpeg";
}

/** Returns a message for the user when the file can't be used, otherwise null. */
export function validateImageFile(file: { type: string; size: number }): string | null {
  if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return "That file type isn't supported. Please choose a JPG, PNG or WebP photo.";
  }
  if (file.size === 0) return "That file is empty. Please choose another photo.";
  if (file.size > MAX_FILE_BYTES) {
    return "That photo is larger than 15 MB. Please choose a smaller one.";
  }
  return null;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("decode failed"));
    img.src = url;
  });
}

/** Decodes the photo, shrinks it to at most 1600 px on the long edge and re-encodes as JPEG. */
export async function prepareImage(file: File): Promise<PreparedImage> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("empty image");
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const src = canvas.toDataURL("image/jpeg", 0.85);
    return {
      src,
      width,
      height,
      base64: src.slice(src.indexOf(",") + 1),
      mimeType: "image/jpeg",
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
