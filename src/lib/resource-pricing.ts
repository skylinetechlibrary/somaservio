/**
 * Resource pricing rules shared by cards, previews and the upload form.
 *
 * Payments are not live yet: a paid resource carries a demo price only, and
 * no money is collected. Paid resources are view-only (no download) for
 * everyone except their uploader.
 */
export interface PricedResource {
  is_free?: boolean | null;
  price?: number | null;
  uploader_id?: string | null;
  uploaded_by_user_id?: string | null;
}

/** A resource is paid only when it is explicitly marked as not free. */
export const isPaidResource = (resource: PricedResource | null | undefined): boolean =>
  !!resource && resource.is_free === false;

/** "UGX 1,250,000/=" — the app-wide Uganda Shillings format. */
export const formatUgx = (amount: number): string =>
  `UGX ${Math.round(amount).toLocaleString("en-US")}/=`;

/** Label shown on the card's price tag. */
export const resourcePriceLabel = (resource: PricedResource): string => {
  if (!isPaidResource(resource)) return "FREE";
  const price = Number(resource.price) || 0;
  return price > 0 ? formatUgx(price) : "PAID";
};

/** Paid resources cannot be downloaded, except by the person who uploaded them. */
export const canDownloadResource = (resource: PricedResource, userId?: string | null): boolean => {
  if (!isPaidResource(resource)) return true;
  if (!userId) return false;
  return resource.uploader_id === userId || resource.uploaded_by_user_id === userId;
};

/** Paid content is shown inside the screen-capture guard for everyone but its uploader. */
export const needsCaptureProtection = (resource: PricedResource, userId?: string | null): boolean =>
  isPaidResource(resource) && !canDownloadResource(resource, userId);

/**
 * Validates the demo price typed into the upload form.
 * Returns the whole-shilling amount, or an error message.
 */
export const parseDemoPrice = (raw: string): { price: number } | { error: string } => {
  const cleaned = (raw || "").replace(/[,\s]/g, "");
  if (!cleaned) return { error: "Enter a demo price for this paid resource." };
  if (!/^\d+$/.test(cleaned)) return { error: "Price must be a whole number of shillings." };
  const price = Number(cleaned);
  if (price <= 0) return { error: "Price must be more than UGX 0/=." };
  if (price > 10_000_000) return { error: "Price cannot exceed UGX 10,000,000/=." };
  return { price };
};
