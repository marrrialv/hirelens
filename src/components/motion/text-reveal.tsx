import * as React from "react";

/**
 * A title that rises word by word from behind its own baseline.
 *
 * Pure markup and CSS (`.tr-word`, `.tr-in` in globals.css) — no script,
 * so it renders on the server, plays the moment the screen arrives, and
 * shows the finished title to anyone who asked for less motion. The spaces
 * sit between the word boxes, never inside them: a trailing space inside
 * an inline-block is dropped, and the words would run together.
 */
export function TextReveal({ text, delay = 0 }: { text: string; delay?: number }) {
  const words = text.split(/\s+/).filter(Boolean);
  return (
    <>
      {words.map((word, i) => (
        <React.Fragment key={i}>
          {i > 0 ? " " : null}
          <span className="tr-word">
            <span className="tr-in" style={{ "--i": i + delay } as React.CSSProperties}>
              {word}
            </span>
          </span>
        </React.Fragment>
      ))}
    </>
  );
}

/** The same rise for a whole line that carries its own markup. */
export function LineReveal({ children, index = 0 }: { children: React.ReactNode; index?: number }) {
  return (
    <span className="tr-word">
      <span className="tr-in" style={{ "--i": index * 3 } as React.CSSProperties}>
        {children}
      </span>
    </span>
  );
}
