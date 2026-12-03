import type { Coin, User } from "../types";

export const MIN_PAYMENT = 100;
export const MAX_PAYMENT = 2_500_000;
export const MIN_TRANSFER = 1_000;
export const MAX_TRANSFER = 2_500_000;
export const MIN_INSTANT = 5_000;
export const MAX_ADD = 2_000_000;
export const WEEKLY_UNVERIFIED = 500_000;
export const WEEKLY_VERIFIED = 5_000_000;
export const CREDIT_LIMIT = 1_500_000;
export const CREDIT_APR = 19.5;
export const INSTANT_RATE = 0.015;
export const INSTANT_MIN = 800;
export const INSTANT_MAX = 15_000;
export const CARD_FEE_RATE = 0.029;
export const CARD_FEE_FLAT = 200;
export const CRYPTO_FEE = 0.005;
export const CRYPTO_MIN = 2_000;

export function formatRand(cents: number): string {
  return new Intl.NumberFormat("en-ZA", {
    style: "currency",
    currency: "ZAR",
    minimumFractionDigits: 2,
  }).format(cents / 100);
}

export function parseRandToCents(input: string): number | null {
  let s = input.trim().replace(/\s/g, "").replace(/^R/i, "");
  if (!s) return null;
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      s = s.replace(/,/g, "");
    }
  } else if (hasComma) {
    const parts = s.split(",");
    if (parts.length === 2 && parts[1].length <= 2) {
      s = `${parts[0].replace(/\./g, "")}.${parts[1]}`;
    } else {
      s = s.replace(/,/g, "");
    }
  }
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  if (!Number.isFinite(cents) || cents <= 0) return null;
  return cents;
}

export function instantFee(amount: number): number {
  const raw = Math.round(amount * INSTANT_RATE);
  return Math.min(INSTANT_MAX, Math.max(INSTANT_MIN, raw));
}

export function creditCardFee(amount: number): number {
  return Math.round(amount * CARD_FEE_RATE) + CARD_FEE_FLAT;
}

export function timeAgo(iso: string): string {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 45) return "Just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  return new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short" }).format(new Date(iso));
}

export function fullDate(iso: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function dayLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export function addDays(iso: string, days: number): string {
  const date = new Date(iso);
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

export function displayName(user: Pick<User, "firstName" | "lastName">): string {
  return [user.firstName, user.lastName].filter(Boolean).join(" ");
}

export function initials(user: Pick<User, "firstName" | "lastName" | "isBusiness">): string {
  if (user.isBusiness) return user.firstName.slice(0, 1).toUpperCase();
  return `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase();
}

export function validEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function validUsername(value: string): boolean {
  return /^[a-z0-9_]{3,18}$/.test(value);
}

export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("27") && digits.length === 11) digits = `0${digits.slice(2)}`;
  if (digits.length !== 10 || !digits.startsWith("0")) return null;
  return `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
}

export function validSaId(id: string): boolean {
  if (!/^\d{13}$/.test(id)) return false;
  const month = Number(id.slice(2, 4));
  const day = Number(id.slice(4, 6));
  const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  if (!max || day < 1 || day > max) return false;
  const citizen = id[10];
  if (citizen !== "0" && citizen !== "1") return false;
  let sum = 0;
  let alt = false;
  for (let i = id.length - 1; i >= 0; i -= 1) {
    let n = Number(id[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function luhnCheckDigit(partial: string): number {
  let sum = 0;
  let alt = true;
  for (let i = partial.length - 1; i >= 0; i -= 1) {
    let n = Number(partial[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return (10 - (sum % 10)) % 10;
}

export function makeCardNumber(): string {
  let partial = "472810";
  while (partial.length < 15) partial += Math.floor(Math.random() * 10);
  const full = `${partial}${luhnCheckDigit(partial)}`;
  return full.replace(/(.{4})/g, "$1 ").trim();
}

export function expiryOk(exp: string, nowIso: string): boolean {
  const match = /^(\d{2})\/(\d{2})$/.exec(exp.trim());
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  const end = new Date(year, month, 1);
  return end.getTime() > new Date(nowIso).getTime();
}

export function livePrice(base: number, nowIso: string, salt: number): number {
  const t = new Date(nowIso).getTime() / 60_000;
  const wave = Math.sin(t / 3 + salt) * 0.006;
  return Math.round(base * (1 + wave));
}

export function zeraAccountNumber(userId: string): string {
  let hash = 0;
  for (const char of userId) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return String(hash).padStart(11, "0").slice(0, 11);
}

export function coinName(coin: Coin): string {
  if (coin === "btc") return "Bitcoin";
  if (coin === "eth") return "Ether";
  return "Solana";
}

export function coinCode(coin: Coin): string {
  return coin.toUpperCase();
}

export function formatCoins(amount: number): string {
  if (amount === 0) return "0";
  if (amount < 0.0001) return amount.toFixed(8);
  if (amount < 1) return amount.toFixed(6);
  return amount.toFixed(4);
}

export function usernameFromScan(raw: string): string | null {
  const trimmed = raw.trim();
  const at = trimmed.match(/^@?([a-zA-Z0-9_]{3,18})$/);
  if (at && validUsername(at[1].toLowerCase())) return at[1].toLowerCase();
  try {
    const url = new URL(trimmed);
    const to = url.searchParams.get("to");
    if (to && validUsername(to.toLowerCase())) return to.toLowerCase();
    const parts = url.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1];
    if (last && validUsername(last.toLowerCase())) return last.toLowerCase();
  } catch {
    return null;
  }
  return null;
}

export function appUrl(path: string): string {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${window.location.origin}${base}${suffix}`;
}

export function sameFunding(
  a: { kind: string; id?: string },
  b: { kind: string; id?: string },
): boolean {
  return a.kind === b.kind && (a.kind === "balance" || a.id === b.id);
}
