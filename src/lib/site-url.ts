/**
 * Canonical SOMA KONNECT public site URL.
 *
 * All user-facing links we generate (invitations, shares, emails) must use the
 * platform's own production domain — never a preview/sandbox host, a Lovable
 * domain/project id, or a Supabase project URL.
 */
const FALLBACK_SITE_URL = "https://somakonnect.com";

const isSomaKonnectHost = (host: string) =>
  host === "somakonnect.com" || host.endsWith(".somakonnect.com");

export const getSiteUrl = (): string => {
  const configured = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  if (typeof window !== "undefined" && isSomaKonnectHost(window.location.hostname)) {
    return window.location.origin;
  }

  return FALLBACK_SITE_URL;
};

/** Builds an absolute SOMA KONNECT URL for an app path (e.g. "/invite/abc"). */
export const siteUrl = (path: string): string =>
  `${getSiteUrl()}/${String(path).replace(/^\/+/, "")}`;

/** Canonical invitation link: https://somakonnect.com/invite/<token> */
export const invitationUrl = (token: string): string => siteUrl(`invite/${token}`);
