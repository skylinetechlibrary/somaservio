import { useEffect } from "react";

/**
 * Aggressively warms lazy-loaded route chunks immediately after first paint.
 * Goal: every navigation feels instant (<1s perceived).
 *
 * - Fires right after first paint via requestAnimationFrame (not idle callback)
 *   so the chunks land in cache within the first ~500ms.
 * - Parallel-fetches all heavy routes (browser will queue per its connection
 *   limits anyway, but they all start ASAP).
 */
const RoutePreloader = () => {
  useEffect(() => {
    let cancelled = false;
    const start = () => {
      if (cancelled) return;
      const tasks = [
        () => import("@/pages/Library"),
        () => import("@/pages/Videos"),
        () => import("@/pages/AITutor"),
        () => import("@/pages/LiveNow"),
        () => import("@/pages/Exams"),
        () => import("@/pages/LearnerPortal"),
        () => import("@/pages/GoLive"),
        () => import("@/pages/ExamBoardDashboard"),
        () => import("@/pages/SchoolOwnerDashboard"),
        () => import("@/pages/AdminDashboard"),
        () => import("@/pages/ProviderDashboard"),
        () => import("@/pages/HostLive"),
        () => import("@/pages/JoinLive"),
      ];
      tasks.forEach((task) => {
        task().catch(() => {});
      });
    };

    // Fire on next frame so we don't compete with first paint
    const raf = requestAnimationFrame(() => {
      // tiny delay to let initial render settle
      setTimeout(start, 50);
    });

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  return null;
};

export default RoutePreloader;
