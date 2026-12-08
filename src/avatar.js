// User profile photo (avatar).
//
// The photo is processed entirely on this device: it is center-cropped
// to a square, resized, and stored as a small data URL in localStorage
// only. It is never uploaded anywhere — this wallet has no server.
// Removing it falls back to the wallet logo avatar.

export const AVATAR_STORAGE_KEY = "os-noncustodial-wallet:avatar:v1";
export const AVATAR_SIZE = 256; // stored square edge, px
// A 256px JPEG is normally well under this; the cap only guards storage.
export const AVATAR_MAX_DATA_URL_LENGTH = 400_000;

const DATA_URL_RE = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isValidAvatarDataUrl(value) {
  return typeof value === "string"
    && value.length <= AVATAR_MAX_DATA_URL_LENGTH
    && DATA_URL_RE.test(value);
}

export function loadAvatar(storage = globalThis.localStorage) {
  try {
    const value = storage?.getItem(AVATAR_STORAGE_KEY);
    return isValidAvatarDataUrl(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveAvatar(dataUrl, storage = globalThis.localStorage) {
  if (!isValidAvatarDataUrl(dataUrl)) return false;
  try {
    storage?.setItem(AVATAR_STORAGE_KEY, dataUrl);
    return true;
  } catch {
    return false;
  }
}

export function removeAvatar(storage = globalThis.localStorage) {
  try { storage?.removeItem(AVATAR_STORAGE_KEY); } catch { /* ignore */ }
}

/** Center square crop rectangle for a source image of width x height. */
export function centerCropRect(width, height) {
  const size = Math.min(width, height);
  return {
    sx: Math.floor((width - size) / 2),
    sy: Math.floor((height - size) / 2),
    size,
  };
}

/**
 * Turn a picked image File into a square AVATAR_SIZE JPEG data URL,
 * locally via canvas. Rejects non-images and undecodable files.
 */
export async function avatarDataUrlFromFile(file) {
  if (!file || !String(file.type || "").startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    // Fallback for browsers without createImageBitmap(File).
    bitmap = await new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read that image.")); };
      img.src = url;
    });
  }
  const width = bitmap.width;
  const height = bitmap.height;
  if (!width || !height) throw new Error("Could not read that image.");
  const { sx, sy, size } = centerCropRect(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIZE;
  canvas.height = AVATAR_SIZE;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
  bitmap.close?.();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  if (!isValidAvatarDataUrl(dataUrl)) throw new Error("That image is too large.");
  return dataUrl;
}
