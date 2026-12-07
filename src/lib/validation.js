/** Shared field checks for public forms and API handlers. */

export const LIMITS = {
  name: 120,
  email: 254,
  phone: 30,
  subject: 160,
  message: 4000,
  location: 300,
  area: 80,
  slug: 120,
  path: 200,
  campaign: 120,
  position: 160,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BD_PHONE_PATTERN = /^(?:\+?880|0)1[3-9]\d{8}$/;

export function cleanText(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export function isEmail(value) {
  const email = cleanText(value, LIMITS.email).toLowerCase();
  return EMAIL_PATTERN.test(email) ? email : null;
}

export function normalizePhone(value) {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  const plus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return `${plus ? "+" : ""}${digits}`.slice(0, LIMITS.phone);
}

export function isBangladeshPhone(value) {
  const phone = normalizePhone(value);
  return BD_PHONE_PATTERN.test(phone) ? phone : null;
}

export function safePath(value) {
  const path = cleanText(value, LIMITS.path);
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
  if (/[^\w\-/]/.test(path)) return null;
  return path;
}

export function safeCampaign(value) {
  if (value == null || value === "") return null;
  const campaign = cleanText(value, LIMITS.campaign);
  if (!/^[\w\-.:]+$/.test(campaign)) return null;
  return campaign;
}

export function requireConsent(value) {
  return value === true;
}

export function honeypotTripped(body) {
  if (!body || typeof body !== "object") return false;
  const trap = body.company_website ?? body.website ?? body.hp;
  return typeof trap === "string" && trap.trim() !== "";
}

export function validationError(errors) {
  return {
    ok: false,
    message: "Check the form and try again.",
    errors,
  };
}
