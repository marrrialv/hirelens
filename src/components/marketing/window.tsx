import * as React from "react";
import Image, { type StaticImageData } from "next/image";
import { cn } from "@/lib/utils";

/**
 * A screenshot in a window.
 *
 * The frame is the difference between "a picture of an interface" and "the
 * interface": a title bar, a shadow with real depth, and the image cropped by
 * the frame's own radius so it reads as a thing sitting on the page rather
 * than a rectangle pasted onto it. Nothing is drawn that a real window does
 * not have — no fake URL, no invented tabs — because the screenshots are of
 * the shipping product and the frame should not claim more than they do.
 */
export function Window({
  src,
  alt,
  title,
  sizes = "(min-width: 1280px) 1200px, 100vw",
  priority = false,
  className,
}: {
  src: StaticImageData;
  alt: string;
  title?: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "overflow-hidden rounded-xl border border-line/70 bg-surface shadow-float",
        className,
      )}
    >
      <div className="flex h-9 items-center gap-2 border-b border-line/60 bg-raised px-3.5">
        <span aria-hidden className="flex gap-1.5">
          <i className="block size-2.5 rounded-full bg-ink/12" />
          <i className="block size-2.5 rounded-full bg-ink/12" />
          <i className="block size-2.5 rounded-full bg-ink/12" />
        </span>
        {title ? (
          <span className="mx-auto truncate pr-12 text-meta text-ink-subtle">{title}</span>
        ) : null}
      </div>
      <Image src={src} alt={alt} sizes={sizes} priority={priority} placeholder="blur" className="block h-auto w-full" />
    </figure>
  );
}

/** A phone, for the one screen that is better shown narrow. */
export function Phone({
  src,
  alt,
  className,
}: {
  src: StaticImageData;
  alt: string;
  className?: string;
}) {
  return (
    <figure
      className={cn(
        "mx-auto w-[min(100%,300px)] overflow-hidden rounded-[2.2rem] border-[6px] border-dark bg-dark shadow-float",
        className,
      )}
    >
      <Image src={src} alt={alt} sizes="300px" placeholder="blur" className="block h-auto w-full rounded-[1.8rem]" />
    </figure>
  );
}
