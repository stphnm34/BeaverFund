/**
 * Login accounts. Passwords are checked by Supabase Auth; this file only has
 * the account shape and the rules for usernames and passwords.
 */

export type Role = 'admin' | 'client';

/** A login (a row in the `profiles` table). */
export interface Account {
  /** The Supabase user id. */
  id: string;
  /** Lower-case, unique. */
  username: string;
  name: string;
  role: Role;
  /** Client accounts: the fund member this login belongs to, set by the admin. */
  memberId?: string;
  /**
   * The password was set by someone else (the first admin/admin123, a new
   * client's first password, or an admin reset). The user must choose their
   * own before using the app.
   */
  mustChangePassword?: boolean;
  createdAt: string;
}

/** The first admin login, created on first run. Must be changed at first sign-in. */
export const DEFAULT_ADMIN = { username: 'admin', password: 'admin123' } as const;

/** Supabase Auth won't accept anything shorter. */
export const MIN_PASSWORD_LENGTH = 6;

/**
 * Supabase signs in with an email address, so each username gets a made-up
 * one. Nobody sees it and no email is ever sent. Must match the Edge Function.
 */
export function emailFor(username: string): string {
  return `${normalizeUsername(username)}@users.beaverfi.app`;
}

export function normalizeUsername(u: string): string {
  return u.trim().toLowerCase();
}

/** Returns an error message, or undefined if the username is usable. */
export function usernameError(u: string, existing: Account[]): string | undefined {
  const name = normalizeUsername(u);
  if (!name) return 'Enter a username';
  if (!/^[a-z0-9._-]{3,24}$/.test(name)) return '3–24 letters, numbers, . _ or -';
  if (existing.some((a) => a.username === name)) return 'This username is taken';
  return undefined;
}

export function passwordError(p: string): string | undefined {
  if (p.length < MIN_PASSWORD_LENGTH) return `At least ${MIN_PASSWORD_LENGTH} characters`;
  return undefined;
}
