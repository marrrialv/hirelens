/**
 * The stage every screen arrives on.
 *
 * Each block of a new screen — its header, then each section — rises out
 * of a slight blur in sequence, 70ms apart, and its title rises word by
 * word (`.route-stage`, `.tr-in` in globals.css). Plain CSS: a new screen
 * is new DOM, so the entrance plays on every arrival without any script.
 */
export function RouteTransition({ children }: { children: React.ReactNode }) {
  return <div className="route-stage">{children}</div>;
}
