/**
 * The transition between major areas.
 *
 * Moving from the dashboard to an analysis to settings was a hard cut: the old
 * screen vanished and the new one was simply there, which reads as a page load
 * rather than as a product moving between views.
 *
 * `template.tsx` rather than `layout.tsx` is the whole mechanism — a layout is
 * preserved across navigations, so an animation on it plays once and never
 * again. A template remounts on every route change, which is exactly the signal
 * we want to animate on and nothing more.
 *
 * The motion is CSS, not Motion. It runs before hydration, it costs no
 * JavaScript on a transition that happens dozens of times a session, and its
 * resting state is the final state — so if the animation never runs, the page is
 * simply there, correctly. `prefers-reduced-motion` is honoured in the keyframe
 * definition itself.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="route-enter">{children}</div>;
}
