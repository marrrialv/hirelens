/**
 * Shared pieces for the policy pages.
 *
 * Separate from `layout.tsx` because a layout file should export a layout and
 * nothing else — Next treats its exports as route configuration, and hanging
 * components off it works right up until it doesn't.
 */

export function LegalHeader({
  title,
  updated,
  summary,
}: {
  title: string;
  updated: string;
  summary: string;
}) {
  return (
    <header className="mb-12">
      <p className="eyebrow mb-3">Last updated {updated}</p>
      <h1 className="display text-section text-ink-strong">{title}</h1>
      <p className="mt-4 text-lead leading-relaxed text-ink-muted">{summary}</p>
    </header>
  );
}

export function Clause({
  heading,
  children,
}: {
  heading: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10">
      <h2 className="text-h3 font-semibold leading-snug text-ink-strong">{heading}</h2>
      <div className="mt-3 space-y-3 text-body leading-relaxed text-ink-muted [&_a]:text-accent [&_a]:underline-offset-4 hover:[&_a]:underline [&_strong]:font-semibold [&_strong]:text-ink">
        {children}
      </div>
    </section>
  );
}

/** A definition list rendered as a Settings-style group. */
export function Rows({ items }: { items: { term: string; detail: React.ReactNode }[] }) {
  return (
    <dl className="mt-4 overflow-hidden rounded-xl bg-surface">
      {items.map((item, index) => (
        <div
          key={item.term}
          className={[
            "flex flex-col gap-1 px-5 py-4 sm:flex-row sm:gap-6",
            index ? "border-t border-line/60" : "",
          ].join(" ")}
        >
          <dt className="shrink-0 text-body font-semibold text-ink-strong sm:w-52">
            {item.term}
          </dt>
          <dd className="min-w-0 flex-1 text-body leading-relaxed text-ink-muted">
            {item.detail}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function LegalFooterNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-14 border-t border-line pt-6 text-caption leading-relaxed text-ink-subtle">
      {children}
    </p>
  );
}
