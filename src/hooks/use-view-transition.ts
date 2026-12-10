"use client";

import { useCallback } from "react";
import { flushSync } from "react-dom";

type Update = () => void;

type ViewTransitionDocument = Document & {
  startViewTransition?: (update: Update) => unknown;
};

/**
 * Runs a state update inside the browser's native View Transitions API.
 * React is flushed within the callback so the browser captures the before and
 * after snapshots around the update. Browsers without the API update normally.
 */
export function useViewTransition() {
  return useCallback((update: Update) => {
    const startViewTransition = typeof document === "undefined"
      ? undefined
      : (document as ViewTransitionDocument).startViewTransition;

    if (!startViewTransition) {
      update();
      return;
    }

    startViewTransition.call(document, () => {
      flushSync(update);
    });
  }, []);
}
