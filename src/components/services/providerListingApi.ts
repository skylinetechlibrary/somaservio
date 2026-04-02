import { supabase } from "@/integrations/supabase/client";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export interface ProviderListingRecord {
  id: string;
  name: string;
  post_type: "product" | "service";
  description: string | null;
  price: number | null;
  price_type: string | null;
  availability: string | null;
  delivery_option: string | null;
  category_label: string | null;
  target_audience: string | null;
  location_coverage: string | null;
  stock_quantity: number | null;
  pricing_label: string | null;
  images: string[] | null;
  is_active?: boolean | null;
  view_count?: number | null;
}

const getApiHeaders = (accessToken: string, contentType?: string) => {
  const headers: Record<string, string> = {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${accessToken}`,
  };

  if (contentType) {
    headers["Content-Type"] = contentType;
  }

  return headers;
};

const parseErrorMessage = async (response: Response) => {
  const raw = await response.text();

  if (!raw) {
    return `Request failed (${response.status})`;
  }

  try {
    const parsed = JSON.parse(raw);
    return parsed.message || parsed.error_description || parsed.error || `Request failed (${response.status})`;
  } catch {
    return raw;
  }
};

const encodeStoragePath = (path: string) =>
  path
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

export const getAuthenticatedSession = async () => {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user || !session.access_token) {
    throw new Error("Please log in again to continue.");
  }

  return session;
};

export const uploadProviderListingImage = async ({
  accessToken,
  file,
  providerId,
}: {
  accessToken: string;
  file: File;
  providerId: string;
}) => {
  const extension = file.name.split(".").pop() || "jpg";
  const fileName = `${providerId}/${crypto.randomUUID()}.${extension}`;

  const response = await fetch(
    `${SUPABASE_URL}/storage/v1/object/provider-gallery/${encodeStoragePath(fileName)}`,
    {
      method: "POST",
      headers: {
        ...getApiHeaders(accessToken, file.type || "application/octet-stream"),
        "x-upsert": "false",
      },
      body: file,
    }
  );

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  return `${SUPABASE_URL}/storage/v1/object/public/provider-gallery/${fileName}`;
};

export const createProviderListing = async ({
  accessToken,
  payload,
}: {
  accessToken: string;
  payload: Record<string, unknown>;
}) => {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/provider_services`, {
    method: "POST",
    headers: {
      ...getApiHeaders(accessToken, "application/json"),
      Prefer: "return=representation",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = await response.json();
  return data?.[0] ?? null;
};

export const updateProviderListing = async ({
  accessToken,
  itemId,
  payload,
  providerId,
}: {
  accessToken: string;
  itemId: string;
  payload: Record<string, unknown>;
  providerId: string;
}) => {
  const params = new URLSearchParams({
    id: `eq.${itemId}`,
    provider_id: `eq.${providerId}`,
  });

  const response = await fetch(`${SUPABASE_URL}/rest/v1/provider_services?${params.toString()}`, {
    method: "PATCH",
    headers: {
      ...getApiHeaders(accessToken, "application/json"),
      Prefer: "return=representation",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseErrorMessage(response));
  }

  const data = await response.json();
  return data?.[0] ?? null;
};