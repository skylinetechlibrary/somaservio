import { canDownloadResource, type PricedResource } from "./resource-pricing";

/** Teacher portal resource tabs that show the card's three-dot menu. */
export type PortalResourceTab = "all" | "mine" | "school" | "recommended";

export interface PortalResourceMenu {
  /** "buy" replaces Download on paid resources the viewer did not upload. */
  download: "download" | "buy";
  /** Report is offered only on Recommended Library resources by someone else. */
  showReport: boolean;
  /** Recommended lets the teacher like; other tabs only show the count. */
  like: "toggle" | "count" | "hidden";
  /** Saving uses Library bookmarks, so school-only files cannot be saved. */
  canSave: boolean;
}

export function portalResourceMenu(
  tab: PortalResourceTab,
  resource: PricedResource,
  userId: string | null | undefined,
  isLibraryResource: boolean,
): PortalResourceMenu {
  const uploader = resource.uploader_id || resource.uploaded_by_user_id || null;
  const own = !!userId && uploader === userId;
  return {
    download: canDownloadResource(resource, userId) ? "download" : "buy",
    showReport: tab === "recommended" && !own,
    like: !isLibraryResource ? "hidden" : tab === "recommended" ? "toggle" : "count",
    canSave: isLibraryResource,
  };
}

/** Report row for the shared content feedback records. */
export function buildResourceReport(
  resource: { id: string; uploader_id?: string | null },
  userId: string,
  reason: string,
) {
  return {
    content_type: "resource",
    content_id: resource.id,
    creator_id: resource.uploader_id || null,
    user_id: userId,
    feedback: "reported",
    reason: reason.trim().slice(0, 1000),
  };
}
