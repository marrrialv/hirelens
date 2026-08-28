import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Apple's button, measured rather than remembered.
 *
 * Every primary CTA on apple.com is the same object: **`#0071E3` fill, white
 * label, `border-radius: 980px`, 17px, font-weight 400**. Three of those are
 * the opposite of the usual instinct.
 *
 * - **A true pill, not a rounded rectangle.** `980px` is a radius so large it
 *   always resolves to a semicircle at either end whatever the height. This is
 *   the single most recognisable shape in the system, and a 8–12px rounded
 *   rect can never look like it.
 * - **Blue, not near-black.** This product had reserved the accent for links
 *   and made the primary action near-black. Apple does the reverse: blue *is*
 *   the action colour, everywhere, and that consistency is why you never have
 *   to look for the button on one of their pages.
 * - **Regular weight.** Not medium, not semibold. A 17px label at 400 inside a
 *   saturated pill is already emphatic; bolding it is the tell of a system
 *   that does not trust its own colour.
 *
 * ## The press
 *
 * Apple's buttons do not scale on press — they change opacity, fast. The
 * `active:scale-[0.97]` this used to carry is an iOS *icon* gesture borrowed
 * onto a web control, and next to a real Apple page it reads as imitation. The
 * press here is a 100ms drop to 80% opacity, which is what their own controls
 * do.
 *
 * ## The rest
 *
 * `loading` disables the button, marks it busy for assistive tech, and swaps
 * the leading icon rather than appending a spinner beside the label — three
 * files had each hand-rolled the append version, which lets the label jump as
 * the spinner is inserted and tells a screen reader nothing.
 */
const buttonVariants = cva(
  "focus-ring relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-pill font-normal transition-[background-color,border-color,color,opacity] duration-[var(--dur-react)] ease-[var(--ease-snap)] active:opacity-80 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /* Blue is the action colour. One per view, ideally. */
        primary: "bg-accent-fill text-on-accent hover:bg-accent-hover",
        /* Retained so existing `variant="accent"` call sites keep working;
           it is the same button, because there is only one primary. */
        accent: "bg-accent-fill text-on-accent hover:bg-accent-hover",
        /*
         * Secondary and tertiary are glass.
         *
         * They were a flat grey fill and a hairline outline — correct, and
         * indistinguishable from every other button on the internet. The glass
         * treatment gives a secondary action real material without giving it
         * colour, which is exactly the job: present, obviously pressable, and
         * never competing with the blue primary beside it.
         */
        secondary: "glass-control text-ink-strong",
        outline: "glass-control text-ink-strong",
        ghost: "text-accent hover:bg-accent/[0.08]",
        /* A text link, in link blue, with Apple's chevron affordance left to
           the caller — they never underline until hover. */
        link: "text-accent underline-offset-4 hover:underline active:opacity-60",
        danger: "bg-negative text-ink-inverted hover:bg-negative/88",
      },
      size: {
        /*
         * Apple's control heights: 28 / 36 / 44. The 44 is not arbitrary —
         * it is the minimum comfortable touch target in their own guidelines,
         * and it is why their large buttons feel substantial rather than big.
         */
        /*
         * ...and on a phone every size is at least 44.
         *
         * The note above is right that 44 is Apple's floor, and then the scale
         * put the *default* button at 36 and the small one at 32. On a mouse
         * that is fine and deliberately compact. On a phone it meant the
         * majority of buttons in the product — "Back", "Change", the
         * onboarding escape hatch — were under the floor their own comment
         * cites.
         *
         * `min-h` rather than a different `h`: min-height clamps height, so the
         * box grows to 44 on a phone and the declared height takes over again
         * from `sm:` upward. One line per size, no media query, and the desktop
         * scale is untouched.
         */
        sm: "h-8 min-h-11 px-4 text-caption sm:min-h-0",
        md: "h-9 min-h-11 px-[17px] text-body sm:min-h-0",
        lg: "h-11 px-6 text-body",
        icon: "size-9 min-h-11 min-w-11 sm:min-h-0 sm:min-w-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /**
   * Work is in flight. Disables the button, announces it as busy, and swaps the
   * leading icon for a spinner.
   */
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, loading = false, type, children, disabled, ...props },
    ref,
  ) => {
    const Comp = asChild ? Slot : "button";

    /*
     * The label does not move.
     *
     * The obvious implementation — render a spinner before the children — pushes
     * the text sideways the instant you click, which is the one moment the
     * button should look stable. Instead the content stays in flow and fades,
     * and the spinner is absolutely centred over it. The button keeps its exact
     * width for the whole request.
     *
     * `asChild` buttons (links, mostly) pass through untouched: Slot requires a
     * single child, and a link that navigates has nothing to wait for.
     */
    const content =
      loading && !asChild ? (
        <>
          {/* Still in the accessibility tree — `invisible` hides it from sight
              but not from a screen reader, so the button keeps its name while
              `aria-busy` carries the state change. */}
          <span className="invisible flex items-center gap-2">{children}</span>
          <span className="absolute inset-0 grid place-items-center">
            <Loader2 className="animate-spin" />
          </span>
        </>
      ) : (
        children
      );

    return (
      <Comp
        ref={ref}
        // The HTML default is "submit", which silently posts the surrounding
        // form when a button is only meant to run its own onClick. Every real
        // submit button in the app says so explicitly.
        type={asChild ? type : (type ?? "button")}
        disabled={asChild ? disabled : (disabled ?? false) || loading}
        aria-busy={loading || undefined}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {content}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { buttonVariants };
