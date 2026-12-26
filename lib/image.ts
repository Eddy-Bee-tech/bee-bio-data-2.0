import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return globalThis.btoa(binary);
}

export function base64ToUint8(b64: string): Uint8Array {
  const binary = globalThis.atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

async function readUriBytes(uri: string): Promise<Uint8Array> {
  if (uri.startsWith("data:")) {
    return base64ToUint8(uri.split(",")[1] ?? "");
  }
  if (Platform.OS === "web") {
    const res = await fetch(uri);
    const buf = await res.arrayBuffer();
    return new Uint8Array(buf);
  }
  return new File(uri).bytes();
}

/** Read any image URI (file, blob: or data:) as a base64 string. */
export async function readUriAsBase64(uri: string): Promise<string> {
  if (uri.startsWith("data:")) return uri.split(",")[1] ?? "";
  return uint8ToBase64(await readUriBytes(uri));
}

export async function uriMimeType(uri: string): Promise<"image/png" | "image/jpeg"> {
  const lower = uri.toLowerCase();
  if (lower.startsWith("data:image/png") || lower.endsWith(".png")) return "image/png";
  if (Platform.OS === "web" && lower.startsWith("blob:")) {
    const blob = await (await fetch(uri)).blob();
    return blob.type === "image/png" ? "image/png" : "image/jpeg";
  }
  return "image/jpeg";
}

/**
 * Shrink an image for upload (max width 1280, JPEG 0.72) and keep a copy in
 * the app's document directory so the local record survives cache cleanup.
 * Returns the local persistent uri plus base64 for sync.
 */
export async function preparePhotoForUpload(
  uri: string,
  localId: string,
): Promise<{ localUri: string; base64: string; contentType: "image/jpeg" }> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: 1280 });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.72, base64: true });
  const base64 = saved.base64 ?? "";

  if (Platform.OS === "web") {
    return { localUri: saved.uri, base64, contentType: "image/jpeg" };
  }

  let localUri = saved.uri;
  try {
    const dir = new File(Paths.document, "photos");
    if (!dir.exists) dir.create({ intermediates: true });
    const target = new File(dir, `${localId}.jpg`);
    if (!target.exists) await new File(saved.uri).copy(target);
    localUri = target.uri;
  } catch {
    // Fall back to the manipulated file uri (cache directory) when copying fails.
  }
  return { localUri, base64, contentType: "image/jpeg" };
}

/** Small 9x8 JPEG used for perceptual hashing. */
export async function createHashSource(uri: string): Promise<Uint8Array> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: 9, height: 8 });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9, base64: true });
  return base64ToUint8(saved.base64 ?? "");
}
