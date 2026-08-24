"use client";

import * as React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AlertCircle, Check, Info, X } from "lucide-react";
import { DURATION, EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * Toasts.
 *
 * Used for confirmations of things the user did — saved, moved, copied — where
 * a full page state change would be too heavy. Errors that block the user are
 * *not* toasts; those stay inline next to the control that failed, because a
 * message that disappears on a timer is the wrong place for something the user
 * has to act on.
 */

export type ToastTone = "success" | "error" | "info";

interface Toast {
  id: number;
  title: string;
  description?: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (input: { title: string; description?: string; tone?: ToastTone }) => void;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

const DISMISS_AFTER = 4200;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const nextId = React.useRef(0);
  const timers = React.useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = React.useCallback((id: number) => {
    setToasts((current) => current.filter((entry) => entry.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = React.useCallback<ToastContextValue["toast"]>(
    ({ title, description, tone = "success" }) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-2), { id, title, description, tone }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), DISMISS_AFTER),
      );
    },
    [dismiss],
  );

  // Clear pending timers if the provider unmounts mid-flight.
  React.useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);

  const value = React.useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = React.useContext(ToastContext);
  // A missing provider should never break a page over a confirmation message.
  return context ?? { toast: () => undefined };
}

const TONE_STYLE: Record<
  ToastTone,
  { icon: typeof Check; className: string }
> = {
  success: { icon: Check, className: "text-positive" },
  error: { icon: AlertCircle, className: "text-negative" },
  info: { icon: Info, className: "text-accent" },
};

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: Toast[];
  onDismiss: (id: number) => void;
}) {
  const reduced = useReducedMotion();

  return (
    <div
      className="pointer-events-none fixed bottom-5 right-5 z-[100] flex w-[min(22rem,calc(100vw-2.5rem))] flex-col gap-2"
      role="region"
      aria-label="Notifications"
    >
      <AnimatePresence initial={false}>
        {toasts.map((entry) => {
          const { icon: Icon, className } = TONE_STYLE[entry.tone];
          return (
            <motion.div
              key={entry.id}
              layout={!reduced}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: 24, scale: 0.98 }}
              transition={{ duration: DURATION.base, ease: EASE_OUT }}
              className="pointer-events-auto flex items-start gap-3 panel bg-surface p-4 shadow-pop"
              role="status"
              aria-live="polite"
            >
              <Icon className={cn("mt-0.5 size-4 shrink-0", className)} strokeWidth={2.2} />
              <div className="min-w-0 flex-1">
                <p className="text-body font-semibold text-ink-strong">{entry.title}</p>
                {entry.description ? (
                  <p className="mt-0.5 text-body leading-relaxed text-ink-muted">
                    {entry.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(entry.id)}
                aria-label="Dismiss"
                className="focus-ring -m-1 rounded-full p-1 text-ink-subtle transition-colors hover:text-ink-strong"
              >
                <X className="size-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
