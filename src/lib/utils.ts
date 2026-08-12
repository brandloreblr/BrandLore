import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export type NormalizedRole = "brand" | "freelancer" | "manager";

export function normalizeRole(role?: string | null): NormalizedRole {
  if (!role) return "freelancer";
  const r = role.toLowerCase().trim();
  if (r === "business" || r === "brand") return "brand";
  if (r === "influencer" || r === "freelancer") return "freelancer";
  if (r === "manager") return "manager";
  return "freelancer";
}

export function isBrandRole(role?: string | null): boolean {
  return normalizeRole(role) === "brand";
}

export function isTalentRole(role?: string | null): boolean {
  return normalizeRole(role) === "freelancer";
}
