/**
 * Admin Panel Shared Utilities & Live Dashboard Sync Helpers
 */

const BACKEND_ORIGIN = import.meta.env.VITE_BACKEND_URL;

export const NO_IMAGE_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='220' viewBox='0 0 320 220'%3E%3Crect width='100%25' height='100%25' fill='%23f1f5f2'/%3E%3Crect x='110' y='65' width='100' height='90' rx='10' fill='none' stroke='%239bb3a2' stroke-width='4'/%3E%3Ccircle cx='142' cy='94' r='10' fill='%239bb3a2'/%3E%3Cpath d='M120 142 l28-28 22 20 16-14 14 22z' fill='%239bb3a2'/%3E%3C/svg%3E";

export const AVATAR_PLACEHOLDER =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'%3E%3Crect width='100%25' height='100%25' rx='60' fill='%23e7f3ea'/%3E%3Ccircle cx='60' cy='46' r='20' fill='%2359946b'/%3E%3Cpath d='M26 102 c4-20 18-30 34-30 s30 10 34 30z' fill='%2359946b'/%3E%3C/svg%3E";

/**
 * Resolves static or uploaded image URLs using VITE_BACKEND_URL from env.
 */
export const resolveImageUrl = (path, fallback = NO_IMAGE_PLACEHOLDER) => {
  if (!path) return fallback;
  const str =
    typeof path === "string"
      ? path
      : path.url || path.data || path.preview || path.src || "";
  if (!str) return fallback;
  if (
    str.startsWith("http://") ||
    str.startsWith("https://") ||
    str.startsWith("blob:") ||
    str.startsWith("data:")
  ) {
    return str;
  }
  const cleanPath = str.startsWith("/") ? str : `/${str}`;
  return `${BACKEND_ORIGIN}${cleanPath}`;
};

/**
 * Broadcasts a live database mutation signal so Dashboard and Topbar refresh immediately
 * within this tab AND across any open Admin Panel tabs via localStorage.
 */
export const DASHBOARD_SYNC_EVENT = "rhinco_dashboard_sync";
export const DASHBOARD_SYNC_STORAGE_KEY = "rhinco_dashboard_last_change";

export const notifyDashboardSync = (source = "mutation") => {
  try {
    const detail = { source, at: Date.now() };
    window.dispatchEvent(new CustomEvent(DASHBOARD_SYNC_EVENT, { detail }));
    localStorage.setItem(DASHBOARD_SYNC_STORAGE_KEY, JSON.stringify(detail));
  } catch {
    // Ignore storage quota / SSR errors cleanly
  }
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

  const taxParts = [];
  if (gstRate > 0) taxParts.push(`GST ${gstRate}%`);
  if (igstRate > 0) taxParts.push(`IGST ${igstRate}%`);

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
    taxLabel: taxParts.join(" + "),
    taxMention,
  };
};
