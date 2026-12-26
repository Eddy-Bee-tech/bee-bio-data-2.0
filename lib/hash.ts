import jpeg from "jpeg-js";

import { dHashFromPixels } from "@/shared/phash";
import { createHashSource } from "./image";

/** Decode a small JPEG and hash it with the shared dHash implementation. */
export async function computeImageHash(uri: string): Promise<string> {
  const bytes = await createHashSource(uri);
  const decoded = jpeg.decode(bytes, { useTArray: true });
  return dHashFromPixels(decoded.data as Uint8Array, decoded.width, decoded.height);
}
