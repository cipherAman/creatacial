// ─── Input Validators ───────────────────────────────────
// Lightweight validation utilities (no external dependencies)

import { ValidationError } from "./errors";

// ─── Email ──────────────────────────────────────────────

const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export function validateEmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(trimmed)) {
    throw new ValidationError("Invalid email address", { email: "Invalid format" });
  }
  return trimmed;
}

// ─── Password ───────────────────────────────────────────

export function validatePassword(password: string): string {
  if (password.length < 8) {
    throw new ValidationError("Password too short", {
      password: "Must be at least 8 characters",
    });
  }
  if (password.length > 128) {
    throw new ValidationError("Password too long", {
      password: "Must be at most 128 characters",
    });
  }
  if (!/[a-z]/.test(password)) {
    throw new ValidationError("Password too weak", {
      password: "Must contain a lowercase letter",
    });
  }
  if (!/[A-Z]/.test(password)) {
    throw new ValidationError("Password too weak", {
      password: "Must contain an uppercase letter",
    });
  }
  if (!/\d/.test(password)) {
    throw new ValidationError("Password too weak", {
      password: "Must contain a number",
    });
  }
  return password;
}

// ─── String ─────────────────────────────────────────────

export function validateString(
  value: string,
  field: string,
  options: { min?: number; max?: number } = {}
): string {
  const trimmed = value.trim();
  const { min = 1, max = 1000 } = options;

  if (trimmed.length < min) {
    throw new ValidationError(`${field} is too short`, {
      [field]: `Must be at least ${min} characters`,
    });
  }
  if (trimmed.length > max) {
    throw new ValidationError(`${field} is too long`, {
      [field]: `Must be at most ${max} characters`,
    });
  }
  return trimmed;
}

// ─── Slug ───────────────────────────────────────────────

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateSlug(slug: string): string {
  const trimmed = slug.trim().toLowerCase();
  if (!SLUG_REGEX.test(trimmed) || trimmed.length < 3 || trimmed.length > 48) {
    throw new ValidationError("Invalid slug", {
      slug: "Must be 3-48 chars, lowercase alphanumeric with hyphens",
    });
  }
  return trimmed;
}

export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

// ─── Pagination ─────────────────────────────────────────

export function validatePagination(
  page?: number,
  limit?: number
): { skip: number; take: number } {
  const p = Math.max(1, page ?? 1);
  const l = Math.min(100, Math.max(1, limit ?? 20));
  return { skip: (p - 1) * l, take: l };
}
