/**
 * Sanitizes a redirect destination so it can only target an internal
 * single-slash relative path, preventing open-redirect vulnerabilities.
 */
export function sanitizeRedirectPath(
  candidate: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!candidate || typeof candidate !== "string") {
    return fallback;
  }

  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/")) {
    return fallback;
  }
  // Reject protocol-relative ("//evil.com"), backslash ("/\evil.com"), or control chars.
  if (trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  if (/[\x00-\x1f\x7f]/.test(trimmed)) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, "http://campuscc.local");
    if (parsed.origin !== "http://campuscc.local") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
