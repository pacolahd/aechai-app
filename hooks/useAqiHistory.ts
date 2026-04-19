import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/stores/auth.store';

export type HistoryPeriod = '7d' | '30d' | '90d' | '1y';

interface AqiReading {
  pm25: number;
  recorded_at: string;
  location_address: string | null;
}

interface StatReading {
  pm25: number;
  location_address: string | null;
}

export interface ChartPoint {
  timestamp: number; // ms since epoch — numeric for victory-native xKey
  pm25: number;
  [key: string]: unknown; // satisfy victory-native's Record<string, unknown> constraint
}

export interface AqiHistoryData {
  chartData: ChartPoint[];
  best: StatReading | null;
  worst: StatReading | null;
}

function periodToDate(period: HistoryPeriod): Date {
  const now = new Date();
  switch (period) {
    case '7d':
      return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    case '30d':
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case '90d':
      return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    case '1y':
      return new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
  }
}

function coerceReading(r: Record<string, unknown>): AqiReading {
  return {
    pm25: Number(r.pm25),
    recorded_at: r.recorded_at as string,
    location_address: r.location_address as string | null,
  };
}

/** Group readings by calendar day, averaging PM2.5 per day. */
function aggregateByDay(readings: AqiReading[]): ChartPoint[] {
  const dayMap = new Map<string, { sum: number; count: number; timestamp: number }>();

  for (const r of readings) {
    const date = new Date(r.recorded_at);
    const dayKey = date.toISOString().slice(0, 10); // YYYY-MM-DD
    const existing = dayMap.get(dayKey);
    if (existing) {
      existing.sum += r.pm25;
      existing.count += 1;
    } else {
      const noon = new Date(dayKey + 'T12:00:00Z').getTime();
      dayMap.set(dayKey, { sum: r.pm25, count: 1, timestamp: noon });
    }
  }

  return Array.from(dayMap.values())
    .map((d) => ({ timestamp: d.timestamp, pm25: Math.round((d.sum / d.count) * 10) / 10 }))
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function useAqiHistory(period: HistoryPeriod) {
  const user = useAuthStore((s) => s.user);

  const query = useQuery({
    queryKey: ['aqi-history', period],
    queryFn: async (): Promise<AqiHistoryData> => {
      if (!user) return { chartData: [], best: null, worst: null };

      const since = periodToDate(period).toISOString();

      // Supabase query builder is mutable — each query needs its own builder
      const makeQuery = () =>
        supabase
          .from('aqi_readings')
          .select('pm25, recorded_at, location_address')
          .eq('user_id', user.id)
          .gte('recorded_at', since);

      // Three parallel queries:
      // 1. Best (min PM2.5) — 1 row
      // 2. Worst (max PM2.5) — 1 row
      // 3. Chart data — capped for performance
      const [bestRes, worstRes, chartRes] = await Promise.all([
        makeQuery().order('pm25', { ascending: true }).limit(1),
        makeQuery().order('pm25', { ascending: false }).limit(1),
        makeQuery()
          .order('recorded_at', { ascending: false })
          .limit(period === '7d' ? 5000 : 15000),
      ]);

      if (bestRes.error) throw bestRes.error;
      if (worstRes.error) throw worstRes.error;
      if (chartRes.error) throw chartRes.error;

      const bestRow = bestRes.data?.[0];
      const worstRow = worstRes.data?.[0];
      const readings = (chartRes.data ?? []).map(coerceReading);

      if (readings.length === 0) {
        return { chartData: [], best: null, worst: null };
      }

      const best: StatReading | null = bestRow
        ? { pm25: Number(bestRow.pm25), location_address: bestRow.location_address as string | null }
        : null;
      const worst: StatReading | null = worstRow
        ? { pm25: Number(worstRow.pm25), location_address: worstRow.location_address as string | null }
        : null;

      // Aggregate by day for 30d+ — 7d has at most ~3.4k points, fine as-is
      const chartData =
        period === '7d'
          ? readings.map((r) => ({
              timestamp: new Date(r.recorded_at).getTime(),
              pm25: r.pm25,
            }))
          : aggregateByDay(readings);

      return { chartData, best, worst };
    },
    enabled: !!user,
  });

  return {
    data: query.data ?? { chartData: [], best: null, worst: null },
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    isEmpty: !query.isLoading && (query.data?.chartData.length ?? 0) === 0,
  };
}
