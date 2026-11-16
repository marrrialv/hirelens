"use client";

import * as React from "react";

const subscribeNothing = () => () => {};

/**
 * False on the server and during hydration, true after.
 *
 * For a component that renders a finished state on the server and only
 * starts animating once it is running in a browser, without a hydration
 * mismatch and without a setState in an effect.
 */
export function useIsClient(): boolean {
  return React.useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}
