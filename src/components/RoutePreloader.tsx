import { useEffect } from "react";

/**
 * Warms only the highest-traffic route chunks after the page becomes idle.
 * Aggressive all-route preloading was competing with auth/data/image requests,
 * which made real page content feel slower.
 */
const RoutePreloader = () => {
  useEffect(() => {
    let cancelled = false;
    const start = () => {
      if (cancelled) return;
      const tasks = [
        () => import("@/pages/Library"),
        () => import("@/pages/Videos"),
        () => import("@/pages/Exams"),
        () => import("@/pages/Schools"),
        () => import("@/pages/Jobs"),
        () => import("@/pages/JobSeekers"),
        () => import("@/pages/Services"),
        () => import("@/pages/Messages"),
        () => import("@/pages/AITutor"),
      ];
      tasks.forEach((task) => {
        task().catch(() => {});
      });
    };

    const scheduleIdle = window.requestIdleCallback ?? ((cb: IdleRequestCallback) => window.setTimeout(() => cb({ didTimeout: false, timeRemaining: () => 0 } as IdleDeadline), 1200));
    const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
    const idleId = scheduleIdle(start, { timeout: 2500 });

    return () => {
      cancelled = true;
      cancelIdle(idleId as never);
    };
  }, []);

  return null;
};

export default RoutePreloader;
