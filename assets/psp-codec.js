/*
 * Browser-side encoder for PICO Space Pro (B3110 / swan) prescription-lens
 * QR codes.
 *
 * Plaintext layout:
 *   1,<left sphere>,<left cylinder>,<left axis>,
 *   <right sphere>,<right cylinder>,<right axis>,<serial>\0
 *
 * Sphere and cylinder are signed quarter-diopter integers.  The record is
 * padded with PKCS#7, encrypted with AES-128-ECB, and Base64-encoded.
 *
 * The AES key is a compatibility key recovered from the crypto_keys.enc
 * white-box configuration in PICO OS 6.3.3 firmware.  It is not a per-user
 * secret and is intentionally public in this interoperability project.
 */

const AES_KEY_HEX = "5a6b497a4f337974535835426265355a";
const ZERO_IV = new Uint8Array(16);
const TEXT_ENCODER = new TextEncoder();
let aesKeyPromise;

export const LIMITS = Object.freeze({
  sphere: Object.freeze({ min: -20, max: 20 }),
  cylinder: Object.freeze({ min: -10, max: 0 }),
  axis: Object.freeze({ min: 1, max: 180 }),
});

export const DEFAULTS = Object.freeze({
  leftSph: "-1.50",
  leftCyl: "0.00",
  leftAxis: "0",
  rightSph: "-1.00",
  rightCyl: "0.00",
  rightAxis: "0",
  serial: "AZC1LC000000",
});

export class PrescriptionError extends Error {
  constructor(message) {
    super(message);
    this.name = "PrescriptionError";
  }
}

function normalizeNumberText(text) {
  return String(text)
    .trim()
    .replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[−－﹣]/g, "-")
    .replace(/＋/g, "+")
    .replace(/[。．，]/g, ".")
    .replace(/[,\s]/g, "");
}

function formatBound(value) {
  if (value > 0) return `+${value.toFixed(2)}D`;
  return `${value.toFixed(2)}D`;
}

export function parseDiopter(text, label, minimum, maximum) {
  const raw = normalizeNumberText(text);
  if (!raw) throw new PrescriptionError(`${label}不能为空`);
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) {
    throw new PrescriptionError(`${label}格式无效，例如 -1.50`);
  }

  const value = Number(raw);
  const quarters = value * 4;
  if (!Number.isFinite(value) || !Number.isInteger(quarters)) {
    throw new PrescriptionError(`${label}必须以 0.25D 为步进`);
  }
  if (value < minimum || value > maximum) {
    if (maximum === 0 && value > 0) {
      throw new PrescriptionError(`${label}仅支持 0 或负值（负柱镜格式）`);
    }
    throw new PrescriptionError(
      `${label}需在 ${formatBound(minimum)} 至 ${formatBound(maximum)} 之间`,
    );
  }
  return Object.is(quarters, -0) ? 0 : quarters;
}

export function parseAxis(text, cylinderQuarters, eyeName) {
  if (cylinderQuarters === 0) {
    const value = normalizeNumberText(text);
    if (value === "" || /^[+-]?0+(?:\.0*)?$/.test(value)) return 0;
    throw new PrescriptionError(`${eyeName}柱镜为 0 时，轴位应为 0 或留空`);
  }

  const raw = normalizeNumberText(text);
  if (!/^[+-]?\d+$/.test(raw)) {
    throw new PrescriptionError(`${eyeName}轴位必须为 1–180 的整数`);
  }
  const axis = Number(raw);
  if (axis < LIMITS.axis.min || axis > LIMITS.axis.max) {
    throw new PrescriptionError(`${eyeName}轴位必须为 1–180 的整数`);
  }
  return axis;
}

export function parseSerial(text) {
  const serial = String(text).trim().toUpperCase();
  if (!/^AZC1LC\d{6}$/.test(serial)) {
    throw new PrescriptionError("镜片序列号需为 AZC1LC 后接 6 位数字");
  }
  return serial;
}

/** Validate raw text inputs and convert them to the device's quarter-diopter form. */
export function validatePrescription(input) {
  const leftSphQ = parseDiopter(
    input.leftSph,
    "左眼球镜",
    LIMITS.sphere.min,
    LIMITS.sphere.max,
  );
  const leftCylQ = parseDiopter(
    input.leftCyl,
    "左眼柱镜",
    LIMITS.cylinder.min,
    LIMITS.cylinder.max,
  );
  const leftAxis = parseAxis(input.leftAxis, leftCylQ, "左眼");

  const rightSphQ = parseDiopter(
    input.rightSph,
    "右眼球镜",
    LIMITS.sphere.min,
    LIMITS.sphere.max,
  );
  const rightCylQ = parseDiopter(
    input.rightCyl,
    "右眼柱镜",
    LIMITS.cylinder.min,
    LIMITS.cylinder.max,
  );
  const rightAxis = parseAxis(input.rightAxis, rightCylQ, "右眼");

  return Object.freeze({
    leftSphQ,
    leftCylQ,
    leftAxis,
    rightSphQ,
    rightCylQ,
    rightAxis,
    serial: parseSerial(input.serial),
  });
}

/** Build the exact ASCII record and PKCS#7 padded AES input. */
export function buildPlaintext(prescription) {
  const text = [
    1,
    prescription.leftSphQ,
    prescription.leftCylQ,
    prescription.leftAxis,
    prescription.rightSphQ,
    prescription.rightCylQ,
    prescription.rightAxis,
    prescription.serial,
  ].join(",");

  const encoded = TEXT_ENCODER.encode(text);
  const bytes = new Uint8Array(encoded.length + 1);
  bytes.set(encoded);
  // bytes[encoded.length] stays 0: the firmware record is NUL-terminated.

  const padLength = 16 - (bytes.length % 16);
  const padded = new Uint8Array(bytes.length + padLength);
  padded.set(bytes);
  padded.fill(padLength, bytes.length);
  return { text, bytes, padded };
}

function bytesToBase64(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function hexToBytes(hex) {
  const result = new Uint8Array(hex.length / 2);
  for (let i = 0; i < result.length; i += 1) {
    result[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return result;
}

async function getAesKey() {
  if (!globalThis.crypto?.subtle) {
    throw new PrescriptionError(
      "当前浏览器不支持 Web Crypto，请通过 HTTPS 或 localhost 打开本页面",
    );
  }
  if (!aesKeyPromise) {
    aesKeyPromise = globalThis.crypto.subtle.importKey(
      "raw",
      hexToBytes(AES_KEY_HEX),
      { name: "AES-CBC" },
      false,
      ["encrypt"],
    );
  }
  return aesKeyPromise;
}

/**
 * Encrypt with AES-128-ECB using only Web Crypto's AES-CBC primitive.
 *
 * Each 16-byte block is encrypted independently with a zero IV.  Web Crypto
 * appends a PKCS#7 block to a full-block input, so only the first 16 bytes of
 * each result are kept.  Those bytes are exactly AES-ECB's block cipher output.
 */
export async function encodeToken(prescription) {
  const { text, padded } = buildPlaintext(prescription);
  const key = await getAesKey();
  const ciphertext = new Uint8Array(padded.length);

  for (let offset = 0; offset < padded.length; offset += 16) {
    const encrypted = await globalThis.crypto.subtle.encrypt(
      { name: "AES-CBC", iv: ZERO_IV },
      key,
      padded.subarray(offset, offset + 16),
    );
    ciphertext.set(new Uint8Array(encrypted, 0, 16), offset);
  }

  return {
    token: bytesToBase64(ciphertext),
    plaintext: text,
    paddedLength: padded.length,
  };
}

export function formatDiopter(quarters) {
  if (quarters === 0) return "0.00D";
  const sign = quarters < 0 ? "-" : "+";
  return `${sign}${(Math.abs(quarters) / 4).toFixed(2)}D`;
}

export function describeEye(sphereQuarters, cylinderQuarters, axis) {
  let result = formatDiopter(sphereQuarters);
  if (cylinderQuarters !== 0) {
    result += ` / ${formatDiopter(cylinderQuarters)} × ${axis}°`;
  }
  return result;
}

export function summarize(prescription) {
  return (
    `左 ${describeEye(
      prescription.leftSphQ,
      prescription.leftCylQ,
      prescription.leftAxis,
    )}` +
    `　右 ${describeEye(
      prescription.rightSphQ,
      prescription.rightCylQ,
      prescription.rightAxis,
    )}`
  );
}
