/**
 * Utility functions for generating, displaying, and validating QR presence tokens.
 * The QR code stays the same for the entire day (from 5:00 AM to 11:00 PM) so it can be printed
 * or displayed stably at the front desk. At 11:00 PM, it expires/resets and gets ready for the
 * next day with a new secure token starting at 5:00 AM.
 */

/**
 * Reception QR token system.
 *
 * Two tokens exist:
 *  - PERMANENT_TOKEN: a stable reception identifier printed at the front desk and
 *    NEVER expires. Scanning it makes the app ask the on-site server for a *fresh*
 *    engine token (so a photographed clone only works while it can reach the server).
 *  - Engine token (getEngineToken): a short-lived, rotating token that is the actual
 *    clock-in gate. It changes every ENGINE_SLOT_MINUTES, so a snapped/cloned QR
 *    stops working shortly after it was captured.
 */

export const PERMANENT_TOKEN = 'CMRG-PERMANENT-RECEPTION';

/** How often the engine token rotates (minutes). A clone is only valid for this window. */
export const ENGINE_SLOT_MINUTES = 10;

function engineSlot(date: Date): number {
  return Math.floor((date.getHours() * 60 + date.getMinutes()) / ENGINE_SLOT_MINUTES);
}

function engineTokenForSlot(date: Date, slot: number): string {
  return `CMRG-ENGINE-${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}-${slot}`;
}

/** True for the printed, never-expiring reception QR. It is NOT a clock-in pass by itself. */
export function isPermanentToken(token: string): boolean {
  return !!token && token.trim().toLowerCase() === PERMANENT_TOKEN.toLowerCase();
}

/** The rotating engine token shown on the live reception screen. */
export function getEngineToken(date: Date = new Date()): string {
  return engineTokenForSlot(date, engineSlot(date));
}

/** Validates an engine token for the current slot (plus a 1-slot grace for clock skew). */
export function isEngineTokenValid(token: string, date: Date = new Date()): boolean {
  if (!token) return false;
  const t = token.trim().toLowerCase();
  const slot = engineSlot(date);
  for (const s of [slot, slot - 1]) {
    if (t === engineTokenForSlot(date, s).toLowerCase()) return true;
  }
  return false;
}

/** The live reception display always shows the current (rotating) engine token. */
export function getCurrentToken(date: Date = new Date()): string {
  return getEngineToken(date);
}

/**
 * Gate check used across the app. The permanent reception ID is intentionally NOT a
 * valid pass — it must first be exchanged (via the server) for a live engine token.
 */
export function isTokenValid(token: string, date: Date = new Date()): boolean {
  if (isPermanentToken(token)) return false;
  return isEngineTokenValid(token, date);
}

/** Backwards-compatible daily token (kept for reference; not used as the gate). */
export function getActiveTokens(date: Date = new Date()): string[] {
  const hour = date.getHours();
  if (hour >= 5) {
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const day = date.getDate();
    return [`CMRG-${year}-${month}-${day}-SECURE`];
  }
  return ['CLOSED'];
}
