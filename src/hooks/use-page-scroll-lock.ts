import { useEffect } from "react";

/** Stops the page behind a full-screen camera screen from scrolling or bouncing (iPhone misplaces taps while it does). */
export function usePageScrollLock() {
  useEffect(() => {
    const el = document.documentElement;
    const prev = { overflow: el.style.overflow, overscroll: el.style.overscrollBehavior };
    el.style.overflow = "hidden";
    el.style.overscrollBehavior = "none";
    window.scrollTo(0, 0);
    return () => { el.style.overflow = prev.overflow; el.style.overscrollBehavior = prev.overscroll; };
  }, []);
}
