import * as fs from "fs";
import * as os from "os";
import * as path from "path";

export type LogoKind = "png" | "jpg";

export interface CompanyLogo {
  bytes: Uint8Array;
  kind: LogoKind;
  width: number;
  height: number;
}

export function resolveLogoPath(configPath: string): string | undefined {
  const trimmed = configPath.trim();
  if (!trimmed) {
    return undefined;
  }
  let resolved = trimmed;
  if (resolved.startsWith("~/")) {
    resolved = path.join(os.homedir(), resolved.slice(2));
  }
  return path.resolve(resolved);
}

export function loadCompanyLogo(configPath: string): CompanyLogo | undefined {
  const resolved = resolveLogoPath(configPath);
  if (!resolved || !fs.existsSync(resolved)) {
    return undefined;
  }

  const lower = resolved.toLowerCase();
  let kind: LogoKind | undefined;
  if (lower.endsWith(".png")) {
    kind = "png";
  } else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    kind = "jpg";
  } else {
    return undefined;
  }

  const buffer = fs.readFileSync(resolved);
  const bytes = new Uint8Array(buffer);

  // Read intrinsic dimensions from PNG/JPEG headers (no extra deps)
  const dims = kind === "png" ? readPngDimensions(bytes) : readJpegDimensions(bytes);
  if (!dims) {
    return undefined;
  }

  return { bytes, kind, width: dims.width, height: dims.height };
}

function readPngDimensions(bytes: Uint8Array): { width: number; height: number } | undefined {
  if (bytes.length < 24 || bytes[0] !== 0x89 || bytes[1] !== 0x50) {
    return undefined;
  }
  const width =
    (bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19];
  const height =
    (bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23];
  return width > 0 && height > 0 ? { width, height } : undefined;
}

function readJpegDimensions(bytes: Uint8Array): { width: number; height: number } | undefined {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    return undefined;
  }
  let i = 2;
  while (i < bytes.length - 8) {
    if (bytes[i] !== 0xff) {
      i++;
      continue;
    }
    const marker = bytes[i + 1];
    const len = (bytes[i + 2] << 8) + bytes[i + 3];
    if (marker >= 0xc0 && marker <= 0xc3 && i + 8 < bytes.length) {
      const height = (bytes[i + 5] << 8) + bytes[i + 6];
      const width = (bytes[i + 7] << 8) + bytes[i + 8];
      return width > 0 && height > 0 ? { width, height } : undefined;
    }
    i += 2 + len;
  }
  return undefined;
}

export function fitLogoDimensions(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  const scale = Math.min(maxWidth / width, maxHeight / height, 1);
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}
