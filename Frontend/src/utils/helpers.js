/**
 * Frontend Utilities & Helpers
 */

const BACKEND_ORIGIN = import.meta.env.VITE_BACKEND_URL;

export const NO_IMAGE_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='300' viewBox='0 0 400 300'%3E%3Crect width='100%25' height='100%25' fill='%23f1f5f2'/%3E%3Crect x='145' y='95' width='110' height='95' rx='10' fill='none' stroke='%239bb3a2' stroke-width='4'/%3E%3Ccircle cx='178' cy='128' r='10' fill='%239bb3a2'/%3E%3Cpath d='M155 178 l30-30 24 22 18-16 18 24z' fill='%239bb3a2'/%3E%3C/svg%3E";

/**
 * Resolves an image URL:
 * - If image path starts with /uploads, prepends the backend origin
 * - If image is an object { url, data, preview, src }, extracts the string path
 * - If image is an external URL (http/https/blob/data), returns as is
 * - If empty or invalid, returns fallback
 */
export const resolveImageUrl = (path, fallback = "") => {
  if (!path) return fallback;
  let raw = path;
  if (typeof raw === "object" && raw !== null) {
    raw = raw.url || raw.data || raw.preview || raw.src || "";
  }
  if (!raw || typeof raw !== "string") return fallback;
  raw = raw.trim();

  // Guard against dead mock test server URLs (e.g. :37857, :7070, :7071)
  if (
    raw.startsWith(":") ||
    raw.includes("localhost:37857") ||
    raw.includes("localhost:7070") ||
    raw.includes("localhost:7071") ||
    raw.includes(":37857") ||
    raw.includes(":7070") ||
    raw.includes(":7071")
  ) {
    return fallback;
  }

  if (
    raw.startsWith("http://") ||
    raw.startsWith("https://") ||
    raw.startsWith("blob:") ||
    raw.startsWith("data:")
  ) {
    return raw;
  }
  if (raw.startsWith("//")) {
    return `https:${raw}`;
  }
  const cleanPath = raw.startsWith("/") ? raw : `/${raw}`;
  return `${BACKEND_ORIGIN}${cleanPath}`;
};

/**
 * Generates a clean URL slug (e.g. "shaktiman-regular-plus-rotavator")
 * Replaces spaces, percent encodings, and special characters with hyphens.
 */
export const toMachinerySlug = (input) => {
  if (!input) return "";
  let text = input;
  if (typeof input === "object") {
    text = input.slug || input.name || input.title || input.modelName || input._id || "";
  }
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch (e) {}
  return String(decoded)
    .toLowerCase()
    .trim()
    .replace(/%20/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

/**
 * Generates a clean URL slug for store products (e.g. "rhinco-hydraulic-trolley-5-ton")
 * Replaces spaces, percent encodings, and special characters with hyphens.
 */
export const toProductSlug = (input) => {
  if (!input) return "";
  let text = input;
  if (typeof input === "object") {
    text = input.slug || input.name || input.title || input.modelName || input._id || "";
  }
  let decoded = text;
  try {
    decoded = decodeURIComponent(text);
  } catch (e) {}
  return String(decoded)
    .toLowerCase()
    .trim()
    .replace(/%20/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
};

/**
 * Computes transparent tax-inclusive product pricing (Base Price + GST + IGST = Final Price).
 */
export const calculateProductTaxPricing = (source = {}) => {
  const basePrice = Math.max(
    0,
    Number(source.basePrice ?? source.finalPrice ?? source.salesPrice ?? source.price ?? 0) || 0
  );
  const mrp = Math.max(
    basePrice,
    Number(source.mrp ?? source.regularPrice ?? source.oldPrice ?? source.price ?? basePrice) || 0
  );
  const gstRate = Math.min(100, Math.max(0, Number(source.gst || 0) || 0));
  const igstRate = Math.min(100, Math.max(0, Number(source.igst || 0) || 0));

  const gstAmount = Math.round(((basePrice * gstRate) / 100) * 100) / 100;
  const igstAmount = Math.round(((basePrice * igstRate) / 100) * 100) / 100;
  const totalTaxAmount = Math.round((gstAmount + igstAmount) * 100) / 100;
  const finalPriceWithTax = Math.round((basePrice + totalTaxAmount) * 100) / 100;
  const mrpWithTax = Math.round((mrp + (mrp * (gstRate + igstRate)) / 100) * 100) / 100;

  const hasTax = gstRate > 0 || igstRate > 0;
  const taxMention =
    gstRate > 0 && igstRate > 0
      ? "Including GST & IGST"
      : gstRate > 0
      ? "Including GST"
      : igstRate > 0
      ? "Including IGST"
      : "Tax Included";

  return {
    basePrice,
    mrp,
    mrpWithTax,
    gstRate,
    igstRate,
    gstAmount,
    igstAmount,
    totalTaxAmount,
    finalPriceWithTax,
    hasTax,
    taxMention,
  };
};

/**
 * Strips HTML markup (e.g. TinyMCE rich descriptions) into clean readable plain text.
 */
export const stripHtmlToText = (html = "") => {
  if (!html || typeof html !== "string") return "";
  if (!/[<>]|&[a-zA-Z0-9#]+;/.test(html)) {
    return html.replace(/\s+/g, " ").trim();
  }

  const normalized = html
    .replace(/<\/(li|p|div|h[1-6]|tr|blockquote)>/gi, " • ")
    .replace(/<br\s*\/?>/gi, " ");

  let text = normalized;
  if (typeof DOMParser !== "undefined") {
    try {
      const doc = new DOMParser().parseFromString(normalized, "text/html");
      text = doc.body?.textContent || normalized;
    } catch {
      text = normalized.replace(/<[^>]+>/g, " ");
    }
  } else {
    text = normalized.replace(/<[^>]+>/g, " ");
  }

  return text
    .replace(/\u00a0/g, " ")
    .replace(/(?:\s*•\s*)+/g, " • ")
    .replace(/^[\s•]+|[\s•]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
};

export default {
  resolveImageUrl,
  toMachinerySlug,
  toProductSlug,
  calculateProductTaxPricing,
  stripHtmlToText,
};
