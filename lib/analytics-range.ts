// Snapshots are PostgreSQL DATEs recorded at midnight UTC. Include today in the range.
export function analyticsRange(days: number, now = new Date()) {
  const count = Math.min(365, Math.max(1, days));
  const end = new Date(now);
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - count + 1);
  return { start, end };
}

export function filterSeries<T extends { date: string }>(
  points: T[],
  start: Date
) {
  const since = start.toISOString().slice(0, 10);
  return points.filter((point) => point.date >= since);
}
