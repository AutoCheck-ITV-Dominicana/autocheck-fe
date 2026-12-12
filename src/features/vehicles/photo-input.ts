import "server-only";
import sharp from "sharp";
import { z } from "zod";

const MAX_IMAGE_BYTES = 650 * 1024;
const MAX_BASE64_LENGTH = 4 * Math.ceil(MAX_IMAGE_BYTES / 3);
export const MAX_PHOTO_REQUEST_BYTES = MAX_BASE64_LENGTH + 128;
const imageDataUrl = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const vehiclePhotoInput = z.strictObject({ dataUrl: z.string().max(MAX_BASE64_LENGTH + 23) });

const formats = {
  jpeg: (bytes: Buffer) => bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  png: (bytes: Buffer) => bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  webp: (bytes: Buffer) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP",
};

export async function normalizeVehiclePhoto(body: unknown): Promise<string | null> {
  const input = vehiclePhotoInput.safeParse(body);
  if (!input.success) return null;
  const match = imageDataUrl.exec(input.data.dataUrl);
  if (!match) return null;
  const format = match[1] as keyof typeof formats;
  const encoded = match[2];
  const bytes = Buffer.from(encoded, "base64");
  if (bytes.length > MAX_IMAGE_BYTES || bytes.toString("base64") !== encoded || !formats[format](bytes)) return null;

  try {
    const image = await sharp(bytes, { failOn: "warning", limitInputPixels: 16_000_000 })
      .timeout({ seconds: 2 })
      .autoOrient()
      .resize(720, 720, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85 })
      .toBuffer();
    if (image.length > MAX_IMAGE_BYTES) return null;
    return `data:image/webp;base64,${image.toString("base64")}`;
  } catch {
    return null;
  }
}
