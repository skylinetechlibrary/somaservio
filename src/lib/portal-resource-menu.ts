import { canDownloadResource, type PricedResource } from "./resource-pricing";

/**
 * Portal resource tabs that use the portal card (toolbar + three-dot menu).
 * Teacher: all / mine / school / recommended. Learner portal pages use "learner".
 */
export type PortalResourceTab = "all" | "mine" | "school" | "recommended" | "learner";

export interface PortalResourceMenu {
  /** Toolbar action: "buy" replaces Download on paid resources the viewer did not upload. */
  download: "download" | "buy";
  /** Report (menu) is offered on Recommended / learner Library resources by someone else. */
  showReport: boolean;
  /** Toolbar like: Recommended and learner pages toggle; other teacher tabs only show the count. */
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
  const interactive = tab === "recommended" || tab === "learner";
  return {
    download: canDownloadResource(resource, userId) ? "download" : "buy",
    showReport: interactive && isLibraryResource && !own,
    like: !isLibraryResource ? "hidden" : interactive ? "toggle" : "count",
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
