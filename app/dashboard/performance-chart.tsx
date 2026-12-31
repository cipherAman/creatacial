import { useId, useState } from "react";
import type { PerformancePoint } from "@/lib/services/analytics.service";

export type Metric = Exclude<keyof PerformancePoint, "date">;
const shortDate = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const compact = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 2,
});

export function formatMetric(value: number, metric: Metric) {
  return metric === "engagement"
    ? `${value.toFixed(1)}%`
    : value.toLocaleString();
}

interface Point {
  x: number;
  y: number;
}

// Horizontal tangents at local extrema keep the line inside the observed range.
function curve(points: Point[]) {
  const slopes = points
    .slice(1)
    .map((p, i) => (p.y - points[i].y) / (p.x - points[i].x));
  const tangent = (i: number) => {
    const left = slopes[i - 1] ?? slopes[i];
    const right = slopes[i] ?? left;
    return left * right > 0 ? (2 * left * right) / (left + right) : 0;
  };
  let path = `M${points[0].x},${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i];
    const dx = (b.x - a.x) / 3;
    path += ` C${a.x + dx},${a.y + dx * tangent(i - 1)} ${b.x - dx},${b.y - dx * tangent(i)} ${b.x},${b.y}`;
  }
  return path;
}

function Line({ points, mini = false }: { points: Point[]; mini?: boolean }) {
  const fill = useId();
  const path = curve(points);
  return (
    <svg
      className={mini ? "trend-mini" : "trend-line"}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop
            offset="0%"
            stopColor="currentColor"
            stopOpacity={mini ? 0.15 : 0.22}
          />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={`${path} L${points[points.length - 1].x},100 L${points[0].x},100 Z`}
        fill={`url(#${fill})`}
      />
      <path
        d={path}
        fill="none"
        stroke="currentColor"
        strokeWidth={mini ? 1.8 : 2.6}
        vectorEffect="non-scaling-stroke"
        strokeLinecap="round"
      />
    </svg>
  );
}

interface Props {
  series: PerformancePoint[];
  metric: Metric;
}

export function Sparkline({ series, metric }: Props) {
  if (series.length < 2) return null;
  const values = series.map((point) => point[metric]);
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  const start = Date.parse(series[0].date);
  const duration = Date.parse(series[series.length - 1].date) - start;
  return (
    <Line
      mini
      points={series.map((point) => ({
        x: ((Date.parse(point.date) - start) * 100) / duration,
        y: span ? 85 - ((point[metric] - low) * 75) / span : 50,
      }))}
    />
  );
}

export function PerformanceChart({ series, metric }: Props) {
  const [hover, setHover] = useState<number | null>(null);
  if (!series.length)
    return <div className="work-loading">No snapshots for this period.</div>;
  const values = series.map((point) => point[metric]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  // Round the grid to meaningful increments, even for constant or tiny series.
  const smallest = metric === "engagement" ? 0.01 : 1;
  const span = Math.max(high - low, high * 0.04, 4 * smallest);
  const unit = Math.max(smallest, 10 ** Math.floor(Math.log10(span / 4)));
  const step = Math.ceil((span * 1.2) / (4 * unit)) * unit;
  const floor = Math.max(
    0,
    Math.floor(((low + high) / 2 - 2 * step) / unit) * unit
  );
  const ceiling = Math.max(floor + 4 * step, Math.ceil(high / unit) * unit);
  const first = Date.parse(series[0].date);
  const duration = Date.parse(series[series.length - 1].date) - first;
  const points = series.map((point) => ({
    x: duration ? ((Date.parse(point.date) - first) * 100) / duration : 50,
    y: ((ceiling - point[metric]) * 100) / (ceiling - floor),
  }));
  const active = Math.min(hover ?? points.length - 1, points.length - 1);
  const point = points[active];
  const description = `${shortDate.format(Date.parse(series[active].date))} · ${formatMetric(values[active], metric)}`;
  const ticks = Math.min(5, Math.round(duration / 86400000) + 1);

  return (
    <div className="trend-chart">
      <div
        className="trend-plot"
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          const x = ((event.clientX - rect.left) * 100) / rect.width;
          setHover(
            points.reduce(
              (best, p, i) =>
                Math.abs(p.x - x) < Math.abs(points[best].x - x) ? i : best,
              0
            )
          );
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== "touch") setHover(null);
        }}
        onFocus={() => setHover(active)}
        onBlur={() => setHover(null)}
        tabIndex={0}
        role="slider"
        aria-label={`Inspect ${metric} by date`}
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={active + 1}
        aria-valuetext={description}
        onKeyDown={(e) => {
          const target: Record<string, number> = {
            ArrowRight: active + 1,
            ArrowUp: active + 1,
            ArrowLeft: active - 1,
            ArrowDown: active - 1,
            Home: 0,
            End: points.length - 1,
          };
          if (Object.hasOwn(target, e.key)) {
            e.preventDefault();
            setHover(Math.max(0, Math.min(points.length - 1, target[e.key])));
          }
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => {
          const value = ceiling - (i * (ceiling - floor)) / 4;
          return (
            <span className="trend-grid" key={i} style={{ top: `${i * 25}%` }}>
              <span>
                {metric === "engagement"
                  ? `${value.toFixed(2)}%`
                  : compact.format(value)}
              </span>
            </span>
          );
        })}
        {points.length > 1 && <Line points={points} />}
        <span
          className="trend-dot"
          style={{ left: `${point.x}%`, top: `${point.y}%` }}
        />
        {(hover !== null || points.length === 1) && (
          <div className="trend-guide" style={{ left: `${point.x}%` }}>
            <span
              style={{
                top: `${point.y}%`,
                transform: `translate(${-point.x}%, ${point.y < 24 ? "14px" : "calc(-100% - 14px)"})`,
              }}
            >
              {description}
            </span>
          </div>
        )}
        {Array.from({ length: ticks }, (_, i) => {
          const t = ticks > 1 ? i / (ticks - 1) : 0.5;
          return (
            <span
              key={i}
              className={
                ticks === 5 && i % 2 ? "trend-date extra-date" : "trend-date"
              }
              style={{
                left: `${100 * t}%`,
                transform: `translateX(${-100 * t}%)`,
              }}
            >
              {shortDate.format(first + t * duration)}
            </span>
          );
        })}
      </div>
    </div>
  );
}
