import { TINT, tintFor } from "@/components/desk/tints";
import type { CompanyLogo } from "@/lib/company-logo";
import { cn } from "@/lib/utils";

/**
 * A company, as its logo — or, when the logo is not known, its initial on
 * the company's own colour. No hooks, so it renders on either side.
 *
 * Decorative: the company's name is always printed beside it.
 */
export function CompanyMark({
  name,
  logo,
  size = 36,
  className,
}: {
  name: string;
  logo: CompanyLogo | null | undefined;
  /** Edge of the square, in pixels. */
  size?: number;
  className?: string;
}) {
  const box = { width: size, height: size };
  if (logo) {
    return (
      <span
        aria-hidden
        style={box}
        className={cn(
          "grid shrink-0 place-items-center rounded-[28%] ring-1",
          /* Fixed colours, not theme tokens: a logo tile is the same tile in
             a dark theme, and a pale mark needs a dark ground in both. */
          logo.light ? "bg-[hsl(232_47%_12%)] ring-transparent" : "bg-white ring-line",
          className,
        )}
      >
        <svg viewBox="0 0 24 24" width={Math.round(size * 0.56)} height={Math.round(size * 0.56)}>
          <path d={logo.path} fill={logo.hex} />
        </svg>
      </span>
    );
  }
  return (
    <span
      aria-hidden
      style={{ ...box, fontSize: Math.round(size * 0.42) }}
      className={cn(
        "grid shrink-0 place-items-center rounded-[28%] font-bold",
        TINT[tintFor(name)].chip,
        className,
      )}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
