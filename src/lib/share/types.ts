/**
 * SOMA KONNECT — Universal Share Engine types.
 *
 * One vocabulary for every shareable item on the platform. Adding a future
 * content type means adding one registry entry, never a new sharing system.
 */

export type ShareContentType =
  | "video"
  | "resource"
  | "course"
  | "job"
  | "school"
  | "profile"
  | "anthem"
  | "exam"
  | "live"
  | "service"
  | "provider"
  | "update"
  | "media";

export interface ShareMetadata {
  type: ShareContentType;
  id: string;
  /** Human label for the content type, e.g. "Video", "School Anthem". */
  typeLabel: string;
  title: string;
  description: string;
  /** Absolute image URL (content image, owner image or generated preview). */
  image?: string;
  /** Short line under the title in share cards, e.g. "Senior 4 • Mathematics". */
  subtitle?: string;
  ownerName?: string;
  /** Canonical app path, e.g. "/videos?v=123". */
  path: string;
  /** Absolute canonical SOMA KONNECT URL — what Copy Link and native share use. */
  url: string;
  /** Crawler-facing URL that serves real Open Graph tags and redirects humans. */
  previewUrl: string;
}
