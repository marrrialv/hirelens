"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * The signed-in app's palette and canvas, for a page outside the app shell.
 *
 * The public example shows the app's own analysis screen; its cards and
 * buttons are styled under `.app-palette`, so it wears the palette the way
 * the shell does: on its own tree, and on <body> while it is on screen so
 * the dialogs and toasts portalled there match it.
 */
export function AppPaletteScope({ children, className }: { children: React.ReactNode; className?: string }) {
  React.useEffect(() => {
    document.body.classList.add("app-palette");
    return () => document.body.classList.remove("app-palette");
  }, []);
  return <div className={cn("app-palette app-canvas", className)}>{children}</div>;
}
