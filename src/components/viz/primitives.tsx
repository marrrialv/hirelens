import { cn } from "@/lib/utils";

/**
 * The chart kit.
 *
 * ## Why these are SVG and server-rendered
 *
 * Every chart in this product draws data the server already computed. There is
 * no zooming, no brushing, no live stream — so shipping a charting library to
 * do it would mean sending ~50KB of JavaScript to render numbers that were
 * final before the response left the machine. These render as markup, arrive
 * with the page, and cost nothing to hydrate.
 *
 * It also means the numbers are in the DOM as text for a screen reader and for
 * anyone who reads the page with images or scripts off — which for a product
 * whose entire claim is "here is the evidence" is not a small thing.
 *
 * ## The house style
 *
 * Thin strokes (1.5–2px), a grid at 1px in `--viz-grid`, gradient area fills
 * that fade to nothing, and no chartjunk: no drop shadows on lines, no 3D, no
 * gridline on every value, no legend where a direct label will do.
 *
 * Series colours come from `--viz-1..5`, never from `--positive`/`--negative`.
 * Those two mean "this outcome is good" or "this outcome is bad"; a chart that
 * spends them on categories is making a claim it cannot support. A chart that
 * genuinely encodes an outcome does use them — but then it is encoding an
 * outcome, not a category.
 *
 * ## Motion
 *
 * Reveals are CSS keyframes on the document timeline, never transitions driven
 * by React state — a transition does not advance in a tab that is not being
 * rendered, and content that needs a transition to run before it is visible is
 * content that can simply fail to appear. Bars scale from a baseline, lines
 * draw along their own length.
 */

/* ------------------------------------------------------------- Geometry --- */

/** Map a value in [min,max] onto a pixel range, clamped. */
export function scale(
  value: number,
  domain: [number, number],
  range: [number, number],
): number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  if (d1 === d0) return r0;
  const t = Math.min(1, Math.max(0, (value - d0) / (d1 - d0)));
  return r0 + t * (r1 - r0);
}

/**
 * A path through points, smoothed just enough to read as a trend.
 *
 * Monotone-ish: control points are horizontal, at half the gap between
 * neighbours, so the curve never overshoots a data point vertically. A plain
 * cardinal spline does overshoot, and on a score chart that means drawing a dip
 * below a value the candidate never scored — a curve that invents data.
 */
export function linePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const c = points[i];
    const mx = (p.x + c.x) / 2;
    d += ` C ${mx} ${p.y}, ${mx} ${c.y}, ${c.x} ${c.y}`;
  }
  return d;
}

/* ---------------------------------------------------------------- Frame --- */

/**
 * The shared chart frame: a titled figure with an accessible summary.
 *
 * `summary` is not decoration. It is the sentence a screen reader gets instead
 * of the drawing, and writing one forces the question every chart should have
 * to answer before it is drawn — what does this actually say? A chart that
 * cannot be summarised in a sentence is usually a chart that is not making a
 * point.
 */
export function Figure({
  label,
  summary,
  caption,
  children,
  className,
}: {
  label?: React.ReactNode;
  summary: string;
  caption?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn("min-w-0", className)}>
      {label ? <div className="microlabel mb-3">{label}</div> : null}
      <div role="img" aria-label={summary}>
        {children}
      </div>
      {caption ? (
        <figcaption className="mt-3 text-caption leading-relaxed text-ink-subtle">
          {caption}
        </figcaption>
      ) : null}
    </figure>
  );
}

/* ------------------------------------------------------------ Sparkline --- */

export interface TrendPoint {
  value: number;
  label: string;
}

/**
 * A trend line with a gradient area beneath it.
 *
 * Deliberately unlabelled on the y-axis. This shape answers "which way is it
 * going", and a reader who wants the numbers has them in the table the chart
 * sits beside. Adding an axis would double the ink for information that is
 * already on screen.
 *
 * The domain is padded by 8% of the range so the highest and lowest points sit
 * inside the frame rather than on its edge — a line that touches the top of its
 * box reads as clipped, as though the real value went higher.
 */
export function Sparkline({
  points,
  height = 64,
  width = 320,
  series = 1,
  showLast = true,
  className,
}: {
  points: TrendPoint[];
  height?: number;
  width?: number;
  series?: 1 | 2 | 3 | 4 | 5;
  showLast?: boolean;
  className?: string;
}) {
  if (points.length < 2) return null;

  const pad = 6;
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);

  /*
   * Every value identical is a real state, and it must not look like a chart.
   *
   * Four applications all scoring 28 produced a dead-straight line with a full
   * gradient wash beneath it — a solid blue slab filling the panel, which reads
   * as a rendering failure rather than as "nothing has changed". The fact is
   * worth stating; the drawing is not.
   *
   * So a flat series draws a hairline at the midpoint with no fill at all. The
   * shape says "flat" honestly, and the caption beside it carries the number.
   */
  const flat = hi === lo;
  const slack = Math.max(1, (hi - lo) * 0.08);
  const domain: [number, number] = [lo - slack, hi + slack];

  const coords = points.map((p, i) => ({
    x: scale(i, [0, points.length - 1], [pad, width - pad]),
    y: scale(p.value, domain, [height - pad, pad]),
  }));

  const d = linePath(coords);
  const area = `${d} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;
  const last = coords[coords.length - 1];
  const id = `spark-${series}-${points.length}-${Math.round(values[0])}`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("h-auto w-full overflow-visible", className)}
      preserveAspectRatio="none"
      aria-hidden
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={`hsl(var(--viz-${series}))`} stopOpacity="0.18" />
          <stop offset="100%" stopColor={`hsl(var(--viz-${series}))`} stopOpacity="0" />
        </linearGradient>
      </defs>
      {flat ? null : <path d={area} fill={`url(#${id})`} />}
      <path
        d={d}
        fill="none"
        stroke={`hsl(var(--viz-${series}))`}
        strokeWidth={flat ? "1.5" : "2"}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={flat ? "4 4" : undefined}
        opacity={flat ? 0.65 : 1}
        vectorEffect="non-scaling-stroke"
      />
      {showLast && !flat ? (
        <circle
          cx={last.x}
          cy={last.y}
          r="3"
          fill={`hsl(var(--viz-${series}))`}
          stroke="hsl(var(--surface))"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
    </svg>
  );
}

/* ----------------------------------------------------------- Coverage --- */

export interface Segment {
  label: string;
  value: number;
  /** A Tailwind background class. Semantic tokens are correct here: the
   *  segments *are* outcomes — met, partial, missing. */
  className: string;
}

/**
 * One bar, divided into named parts, with the parts labelled beneath it.
 *
 * This replaces the three-numbers-in-a-row treatment that every "12 met, 4
 * partial, 6 missing" summary reaches for. The numbers are the same; the bar
 * adds the proportion, which is the thing a candidate actually wants and the
 * thing three separate figures make you compute in your head.
 *
 * Segments below 2% still render at 2% width. A requirement that exists should
 * be visible — a hairline slice that rounds to nothing tells the reader there
 * are none, which is worse than slight distortion. The honest numbers are
 * printed directly underneath either way.
 */
export function CoverageBar({
  segments,
  height = 10,
  showLegend = true,
  className,
}: {
  segments: Segment[];
  height?: number;
  showLegend?: boolean;
  className?: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  if (total === 0) return null;

  const visible = segments.filter((s) => s.value > 0);

  return (
    <div className={cn("min-w-0", className)}>
      <div
        className="flex w-full overflow-hidden rounded-full bg-sunken"
        style={{ height }}
      >
        {visible.map((s, i) => (
          <div
            key={s.label}
            className={cn("meter-fill h-full", s.className)}
            style={{
              width: `${Math.max(2, (s.value / total) * 100)}%`,
              animationDelay: `${i * 90}ms`,
            }}
          />
        ))}
      </div>
      {showLegend ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5">
          {visible.map((s) => (
            <span key={s.label} className="flex items-center gap-2 text-caption text-ink-muted">
              <span className={cn("size-2 shrink-0 rounded-full", s.className)} />
              <span className="tabular font-semibold text-ink-strong">{s.value}</span>
              {s.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ---------------------------------------------------------- Bar ranking --- */

export interface RankedBar {
  label: string;
  /** 0–100. */
  value: number;
  /** Optional secondary marker on the same track — a target or a benchmark. */
  marker?: number | null;
  hint?: string;
}

/**
 * Horizontal bars, ordered, with the label outside the track.
 *
 * Labels sit in their own column rather than inside the bar. Inside-the-bar
 * labels disappear on short bars — which are exactly the rows a reader most
 * needs to identify, because a short bar is the problem.
 *
 * `marker` draws a thin rule across the track. On a dimension chart it is the
 * score that dimension could reach if the recommendations were taken, so the
 * gap between fill and marker is the argument for acting, drawn to scale.
 */
export function BarRanking({
  bars,
  series = 1,
  className,
}: {
  bars: RankedBar[];
  series?: 1 | 2 | 3 | 4 | 5;
  className?: string;
}) {
  if (!bars.length) return null;

  return (
    <div className={cn("space-y-3.5", className)}>
      {bars.map((bar, i) => (
        <div key={bar.label} className="grid grid-cols-1 gap-1.5 sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
          <p className="truncate text-caption text-ink-muted" title={bar.label}>
            {bar.label}
          </p>
          <div className="relative h-2 overflow-hidden rounded-full bg-sunken">
            <div
              className="meter-fill h-full rounded-full"
              style={{
                width: `${Math.max(1, Math.min(100, bar.value))}%`,
                backgroundColor: `hsl(var(--viz-${series}))`,
                animationDelay: `${i * 70}ms`,
              }}
            />
            {typeof bar.marker === "number" && bar.marker > bar.value ? (
              <span
                aria-hidden
                className="absolute inset-y-0 w-px bg-ink/35"
                style={{ left: `${Math.min(100, bar.marker)}%` }}
              />
            ) : null}
          </div>
          <p className="tabular text-caption font-semibold text-ink-strong sm:text-right">
            {Math.round(bar.value)}
            {typeof bar.marker === "number" && bar.marker > bar.value ? (
              <span className="ml-1.5 font-normal text-ink-subtle">
                → {Math.round(bar.marker)}
              </span>
            ) : null}
          </p>
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------- Distribution --- */

/**
 * Where one score sits in a distribution.
 *
 * A bell curve with the candidate's position marked, and the region above the
 * modelled threshold tinted. This is the one chart in the product that answers
 * "is this good?" rather than "what is this?", which is the question people
 * actually arrive with.
 *
 * The curve is a drawn normal distribution, not measured data, and the caption
 * has to say so wherever this is used. It shows *shape* — that most applications
 * cluster in the middle — which is a true and useful thing to show. Presenting
 * it as a histogram of real applicants would be a fabrication.
 */
export function Distribution({
  percentile,
  thresholdPercentile,
  width = 420,
  height = 110,
  className,
}: {
  percentile: number;
  thresholdPercentile?: number | null;
  width?: number;
  height?: number;
  className?: string;
}) {
  const pad = 4;
  const base = height - 18;
  const peak = 12;

  // A normal curve sampled across the frame.
  const bell = (t: number) => Math.exp(-Math.pow((t - 0.5) * 3.1, 2) / 2);
  const samples = 64;
  const pts = Array.from({ length: samples + 1 }, (_, i) => {
    const t = i / samples;
    return {
      x: pad + t * (width - pad * 2),
      y: base - bell(t) * (base - peak),
    };
  });

  const curve = linePath(pts);
  const area = `${curve} L ${width - pad} ${base} L ${pad} ${base} Z`;

  const xFor = (p: number) => pad + (p / 100) * (width - pad * 2);
  const youX = xFor(percentile);
  const youY = base - bell(percentile / 100) * (base - peak);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={cn("h-auto w-full", className)}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden
    >
      <defs>
        <linearGradient id="dist-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="hsl(var(--viz-1))" stopOpacity="0.14" />
          <stop offset="100%" stopColor="hsl(var(--viz-1))" stopOpacity="0.01" />
        </linearGradient>
        <clipPath id="dist-above">
          <rect
            x={xFor(thresholdPercentile ?? 100)}
            y="0"
            width={Math.max(0, width - xFor(thresholdPercentile ?? 100))}
            height={height}
          />
        </clipPath>
      </defs>

      <path d={area} fill="url(#dist-fill)" />
      {typeof thresholdPercentile === "number" ? (
        <>
          <path d={area} fill="hsl(var(--positive))" opacity="0.13" clipPath="url(#dist-above)" />
          <line
            x1={xFor(thresholdPercentile)}
            y1={peak - 6}
            x2={xFor(thresholdPercentile)}
            y2={base}
            stroke="hsl(var(--positive))"
            strokeWidth="1"
            strokeDasharray="3 3"
            opacity="0.7"
            vectorEffect="non-scaling-stroke"
          />
        </>
      ) : null}

      <path
        d={curve}
        fill="none"
        stroke="hsl(var(--viz-1))"
        strokeWidth="1.5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
      <line x1={pad} y1={base} x2={width - pad} y2={base} stroke="hsl(var(--viz-grid))" strokeWidth="1" vectorEffect="non-scaling-stroke" />

      {/* The candidate. A stem plus a ringed dot, so it survives being printed
          on top of the tinted region. */}
      <line x1={youX} y1={youY} x2={youX} y2={base} stroke="hsl(var(--accent))" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      <circle
        cx={youX}
        cy={youY}
        r="4.5"
        fill="hsl(var(--accent))"
        stroke="hsl(var(--surface))"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

/* ------------------------------------------------------------- Columns --- */

export interface Column {
  label: string;
  /** Short label for the axis; `label` is used in the accessible summary. */
  short: string;
  value: number;
  /** Tailwind background class. Semantic where the column *is* an outcome. */
  className?: string;
  /** Marks the column the reader belongs to, if any. */
  highlight?: boolean;
}

/**
 * A small column chart, for a distribution across named buckets.
 *
 * Built in CSS rather than SVG. Every other chart here is drawn because it has
 * curves or needs a viewBox; a column chart is a row of rectangles with labels
 * under them, and as flexbox it stays crisp at any width, wraps its labels
 * properly, and inherits the type scale instead of re-implementing it in
 * `<text>` elements that ignore the page's font settings.
 *
 * Zero-height columns still render a 2px stub. A bucket that exists and is
 * empty is information — it says "nothing of yours landed here" — and an
 * invisible column says "this bucket does not exist", which is a different and
 * wrong statement. The count sits above every column either way.
 */
export function Columns({
  columns,
  height = 104,
  className,
}: {
  columns: Column[];
  height?: number;
  className?: string;
}) {
  const max = Math.max(...columns.map((c) => c.value), 1);

  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-end gap-1.5" style={{ height }}>
        {columns.map((column, i) => (
          <div key={column.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
            <span
              className={cn(
                "tabular text-caption font-semibold",
                column.value === 0 ? "text-ink-subtle" : "text-ink-strong",
              )}
            >
              {column.value}
            </span>
            <div
              className={cn(
                "meter-rise w-full rounded-sm",
                column.className ?? "bg-viz-1",
                column.value === 0 && "opacity-30",
                // The reader's own bucket gets a ring rather than a different
                // colour: colour here already encodes the band.
                column.highlight && "ring-2 ring-accent ring-offset-2 ring-offset-surface",
              )}
              style={{
                height: Math.max(2, (column.value / max) * (height - 26)),
                animationDelay: `${i * 60}ms`,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-1.5">
        {columns.map((column) => (
          <p
            key={column.label}
            /* `tabular`: these labels are mostly numeric ("30%", "88+") and sit
               in a row of equal-width columns, so proportional figures make the
               row read ragged against the bars above it. */
            className="tabular min-w-0 flex-1 truncate text-center text-meta text-ink-subtle"
            title={column.label}
          >
            {column.short}
          </p>
        ))}
      </div>
    </div>
  );
}
