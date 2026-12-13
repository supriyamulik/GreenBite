import { differenceInDays, format, isValid, startOfDay } from "date-fns";

/**
 * Parses common date inputs (Date, ISO string, YYYY/MM/DD, DD/MM/YYYY, DD-MM-YYYY).
 * Returns a valid Date instance or null.
 */
export function parseExpiryDate(value) {
  if (!value) return null;

  if (value instanceof Date) {
    return isValid(value) ? value : null;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;

    // Handle DD/MM/YYYY or DD-MM-YYYY explicitly before native Date parsing
    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
    if (dmyMatch) {
      const day = Number(dmyMatch[1]);
      const month = Number(dmyMatch[2]);
      let year = Number(dmyMatch[3]);
      if (year < 100) year += 2000;

      // Only treat as DD/MM/YYYY when first part cannot be a month or explicitly matches DMY
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const parsed = new Date(year, month - 1, day);
        if (
          isValid(parsed) &&
          parsed.getFullYear() === year &&
          parsed.getMonth() === month - 1 &&
          parsed.getDate() === day
        ) {
          return parsed;
        }
      }
    }

    const normalized = trimmed.replace(/\//g, "-");
    const parsed = new Date(normalized);
    return isValid(parsed) ? parsed : null;
  }

  const parsed = new Date(value);
  return isValid(parsed) ? parsed : null;
}

/**
 * Returns whole calendar days remaining until expiry (negative if expired), or null.
 */
export function getDaysUntilExpiry(expiryDate, referenceDate = new Date()) {
  const parsed = parseExpiryDate(expiryDate);
  if (!parsed) return null;
  return differenceInDays(startOfDay(parsed), startOfDay(referenceDate));
}

/**
 * Returns status label and Tailwind badge classes for a food item's expiry date.
 */
export function getExpiryStatus(expiryDate, referenceDate = new Date()) {
  const daysLeft = getDaysUntilExpiry(expiryDate, referenceDate);

  if (daysLeft === null) {
    return { label: "Unknown", color: "bg-gray-500 text-white" };
  }
  if (daysLeft < 0) {
    return { label: "Expired", color: "bg-red-700 text-white" };
  }
  if (daysLeft <= 7) {
    return { label: "Expiring Soon", color: "bg-yellow-400 text-black" };
  }
  return { label: "Fresh", color: "bg-green-800 text-white" };
}

/**
 * Formats an expiry date safely without throwing on invalid values.
 */
export function formatExpiryDate(expiryDate, pattern = "PPP") {
  const parsed = parseExpiryDate(expiryDate);
  return parsed ? format(parsed, pattern) : "No Date";
}
