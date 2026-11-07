import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Apple's button, measured rather than remembered.
 *
 * Every primary CTA on apple.com is the same object: **a blue fill, a white
 * label, `border-radius: 980px`, 17px, font-weight 400**. Three of those are
 * the opposite of the usual instinct. The blue here is the brand blue rather
 * than Apple's, which is the only part of the recipe this product changes.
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
 * Opacity **and** scale, together, at 120ms.
 *
 * This carried opacity alone, on the argument that apple.com's buttons do not
 * scale. They do not — and apple.com is a page you read, not an app you
 * operate. Every control you actually press on an Apple device gives way under
 * the finger; that give is the entire acknowledgement that the tap was
 * received, and on a trackpad, where there is no haptic and no travel, it is
 * the *only* acknowledgement available.
 *
 * A dimmed button is a button telling you it is unavailable. A button that
 * moves is a button telling you it heard you. Those are different sentences,
 * and this control had been saying the first one.
 *
 * 0.97, and no lower: `scale()` scales children, so a heavier press visibly
 * shrinks the label and reads as a wobble rather than as depth.
 *
 * ## The rest
 *
 * `loading` disables the button, marks it busy for assistive tech, and swaps
 * the leading icon rather than appending a spinner beside the label — three
 * files had each hand-rolled the append version, which lets the label jump as
 * the spinner is inserted and tells a screen reader nothing.
 */
const buttonVariants = cva(
    /*
   * A stamped control, not a pill.
   *
   * Every button in the product was a full-radius capsule — the single
   * most recognisable thing about the look being replaced. On a printed
   * card the equivalent object is a stamp or a franked box: a rectangle
   * with 2px of relief on its corners, a weight of ink, and a label in
   * tracked caps. It presses in rather than lifting.
   *
   * `font-medium` and the tracking are on the base because a control's
   * label is printed, not typed: it is the one place in the system where
   * every button agrees on its voice.
   */
  "focus-ring relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[2px] font-medium tracking-[0.01em] transition-[background-color,border-color,color,opacity,transform] duration-[var(--dur-react)] ease-[var(--ease-snap)] active:translate-y-px active:opacity-90 disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4 [&_svg]:shrink-0 motion-reduce:active:translate-y-0",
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
        /*
         * Secondary is an outlined box, not glass.
         *
         * Glass was the previous world's material: a blurred translucent
         * capsule borrowed from an operating system. On a card a
         * secondary action is a box ruled on the form and left empty for
         * you to tick — a rule, the stock showing through, and ink that
         * darkens when you press it.
         */
        secondary:
          "bg-transparent text-ink-strong shadow-[inset_0_0_0_1px_hsl(var(--line-heavy))] [@media(hover:hover)]:hover:bg-ink/[0.04]",
        outline:
          "bg-transparent text-ink-strong shadow-[inset_0_0_0_1px_hsl(var(--line-heavy))] [@media(hover:hover)]:hover:bg-ink/[0.04]",
        ghost: "text-accent [@media(hover:hover)]:hover:bg-accent/[0.08]",
        /* A text link, in link blue, with Apple's chevron affordance left to
           the caller — they never underline until hover. */
        link: "text-accent underline-offset-4 hover:underline active:opacity-60",
        /*
         * Tinted, not filled. White on the system red is 3.3:1, and a
         * destructive action is the last place to make a label hard to read.
         * iOS draws its destructive controls as red text on a pale wash; so
         * does this.
         */
        danger: "bg-negative-soft text-negative hover:bg-negative-fill/15",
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
