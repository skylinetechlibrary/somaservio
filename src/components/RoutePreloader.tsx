import { useEffect } from "react";

/**
 * Warms lazy-loaded route chunks in the background after first paint.
 * Uses requestIdleCallback so it never blocks the main thread.
 * Result: subsequent navigation to these routes feels instant.
 */
const RoutePreloader = () => {
  useEffect(() => {
    const preload = () => {
      // Preload the most commonly visited heavy routes
      const tasks = [
        () => import("@/pages/Library"),
        () => import("@/pages/Videos"),
        () => import("@/pages/AITutor"),
        () => import("@/pages/LiveNow"),
        () => import("@/pages/Exams"),
        () => import("@/pages/LearnerPortal"),
      ];
      // Stagger so we don't saturate network
      tasks.forEach((task, i) => {
        setTimeout(() => {
          task().catch(() => {});
        }, i * 250);
      });
    };

    const ric =
      (window as any).requestIdleCallback ||
      ((cb: () => void) => setTimeout(cb, 1500));
    const handle = ric(preload);

    return () => {
      const cic = (window as any).cancelIdleCallback;
      if (cic && typeof handle === "number") cic(handle);
    };
  }, []);

  return null;
};

export default RoutePreloader;
