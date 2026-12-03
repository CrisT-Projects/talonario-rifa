export const KEEP_SESSION_COOKIE = "talonario_keep_session";
export const KEEP_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 días
const EPHEMERAL_STORAGE_KEY = "talonario_ephemeral_active";

function readBrowserCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const entries = document.cookie ? document.cookie.split("; ") : [];
  for (const entry of entries) {
    const eqIndex = entry.indexOf("=");
    if (eqIndex === -1) continue;
    const key = entry.slice(0, eqIndex);
    if (key === name) {
      return entry.slice(eqIndex + 1);
    }
  }
  return null;
}

export function shouldKeepSessionCookie(): boolean {
  return readBrowserCookie(KEEP_SESSION_COOKIE) !== "0";
}

export function setKeepSessionPreference(keepSignedIn: boolean): void {
  if (typeof document === "undefined") return;
  const isHttps =
    typeof window !== "undefined" && window.location.protocol === "https:";
  const securePart = isHttps ? "; Secure" : "";

  if (keepSignedIn) {
    document.cookie = `${KEEP_SESSION_COOKIE}=1; Path=/; Max-Age=${KEEP_SESSION_MAX_AGE_SECONDS}; SameSite=Lax${securePart}`;
    try {
      window.sessionStorage.removeItem(EPHEMERAL_STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  } else {
    document.cookie = `${KEEP_SESSION_COOKIE}=0; Path=/; SameSite=Lax${securePart}`;
    try {
      window.sessionStorage.setItem(EPHEMERAL_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors in restricted browsing modes
    }
  }
}

export function clearKeepSessionPreference(): void {
  if (typeof document === "undefined") return;
  document.cookie = `${KEEP_SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  try {
    window.sessionStorage.removeItem(EPHEMERAL_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isExpiredEphemeralSession(): boolean {
  if (typeof window === "undefined") return false;
  if (readBrowserCookie(KEEP_SESSION_COOKIE) !== "0") return false;
  try {
    return window.sessionStorage.getItem(EPHEMERAL_STORAGE_KEY) !== "1";
  } catch {
    return false;
  }
}
