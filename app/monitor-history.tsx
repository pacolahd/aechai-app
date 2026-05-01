import { useState, useMemo } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin } from 'lucide-react-native';
import {
  useFont,
  Circle,
  Line as SkiaLine,
  Text as SkiaText,
  vec,
  DashPathEffect,
  LinearGradient,
} from '@shopify/react-native-skia';
import {
  CartesianChart,
  Area,
  Line,
  Scatter,
  useChartPressState,
} from 'victory-native';

import { BackButton } from '@/components/ui/BackButton';
import { useAqiHistory, type HistoryPeriod } from '@/hooks/useAqiHistory';

const WHO_PM25_GUIDELINE = 15; // µg/m³ — WHO 2021 24-hour AQG

const PERIODS: { key: HistoryPeriod; label: string }[] = [
  { key: '7d', label: '7D' },
  { key: '30d', label: '30D' },
  { key: '90d', label: '90D' },
  { key: '1y', label: '1Y' },
];

function formatXLabel(timestamp: number, sameDay: boolean, period: HistoryPeriod): string {
  const date = new Date(timestamp);
  if (sameDay) {
    const h = date.getHours();
    const m = date.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${String(m).padStart(2, '0')} ${ampm}`;
  }
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (period === '1y') return months[date.getMonth()];
  return `${date.getDate()} ${months[date.getMonth()]}`;
}

/** Convert a data-space Y value to a pixel position within chart bounds */
function yToPixel(
  value: number,
  yDomain: [number, number],
  chartTop: number,
  chartBottom: number,
): number {
  const ratio = (value - yDomain[0]) / (yDomain[1] - yDomain[0]);
  return chartBottom - ratio * (chartBottom - chartTop);
}

function PeriodSelector({
  selected,
  onSelect,
}: {
  selected: HistoryPeriod;
  onSelect: (p: HistoryPeriod) => void;
}) {
  return (
    <View className="flex-row gap-[8px]">
      {PERIODS.map((p) => (
        <Pressable
          key={p.key}
          onPress={() => onSelect(p.key)}
          className="rounded-[8px] px-[14px] py-[6px]"
          style={{
            backgroundColor: selected === p.key ? '#C7CEA1' : 'rgba(255,255,255,0.08)',
          }}
        >
          <Text
            className="font-inter-medium text-[13px]"
            style={{ color: selected === p.key ? '#0A0A0A' : '#A4A7AE' }}
          >
            {p.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function StatCard({
  label,
  labelColor,
  value,
  location,
}: {
  label: string;
  labelColor: string;
  value: string;
  location: string;
}) {
  return (
    <View
      className="flex-1 rounded-[16px] px-[12px] py-[8px] overflow-hidden bg-surface-secondary"
      style={{ borderWidth: 0.5, borderColor: 'white' }}
    >
      <View className="gap-[8px]">
        <View className="gap-[4px]">
          <Text
            className="font-inter text-[12px] leading-[16px] tracking-[-0.12px]"
            style={{ color: labelColor }}
          >
            {label}
          </Text>
          <Text className="font-inter-medium text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-near-white">
            {value}
          </Text>
        </View>
        <View className="flex-row items-center gap-[6px]">
          <MapPin size={16} color="#A4A7AE" />
          <Text
            className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted flex-1"
            numberOfLines={1}
          >
            {location}
          </Text>
        </View>
      </View>
    </View>
  );
}

export default function MonitorHistory() {
  const [period, setPeriod] = useState<HistoryPeriod>('7d');
  const { data, isLoading, isFetching, isEmpty } = useAqiHistory(period);
  const font = useFont(require('@/assets/fonts/Inter_400Regular.ttf'), 12);
  const whoLabelFont = useFont(require('@/assets/fonts/Inter_400Regular.ttf'), 10);

  const { state: pressState, isActive: isPressActive } = useChartPressState({
    x: 0 as number,
    y: { pm25: 0 },
  });

  // Compute chart metadata
  const chartMeta = useMemo(() => {
    const points = data.chartData;
    if (points.length === 0) return { sameDay: true, avg: 0, yDomain: [0, 50] as [number, number] };

    // Check if all points are same calendar day
    const firstDay = new Date(points[0].timestamp).toDateString();
    const lastDay = new Date(points[points.length - 1].timestamp).toDateString();
    const sameDay = firstDay === lastDay;

    // Average
    const sum = points.reduce((s, p) => s + p.pm25, 0);
    const avg = Math.round((sum / points.length) * 10) / 10;

    // Y domain with padding — never squish to a flat line
    let min = Infinity;
    let max = -Infinity;
    for (const p of points) {
      if (p.pm25 < min) min = p.pm25;
      if (p.pm25 > max) max = p.pm25;
    }
    const range = max - min;
    const padding = range < 5 ? 5 : range * 0.2;
    const yMin = Math.max(0, Math.floor(min - padding));
    const yMax = Math.ceil(Math.max(max + padding, WHO_PM25_GUIDELINE + 3));
    const yDomain: [number, number] = [yMin, yMax];

    return { sameDay, avg, yDomain };
  }, [data.chartData]);

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom']}>
      <View className="flex-1 px-[24px] md:max-w-[640px] md:self-center md:w-full">
        {/* Header */}
        <View className="flex-row items-center pt-[8px] pb-[16px]">
          <BackButton />
          <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-white ml-[16px]">
            Monitor History
          </Text>
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#C7CEA1" />
          </View>
        ) : (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="pb-[40px]">
            {/* Period selector */}
            <View className="gap-[12px] mt-[8px]">
              <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted">
                Activity Summary for
              </Text>
              <PeriodSelector selected={period} onSelect={setPeriod} />
            </View>

            <View style={{ opacity: isFetching && !isLoading ? 0.5 : 1 }}>
              {isEmpty ? (
                <View className="items-center justify-center mt-[80px] px-[16px]">
                  <Text className="font-inter-medium text-[18px] text-foreground-near-white text-center">
                    No readings yet
                  </Text>
                  <Text className="font-inter text-[14px] text-foreground-muted text-center mt-[8px] leading-[20px]">
                    Connect your AeChai device to start monitoring air quality. Readings are saved
                    automatically while connected.
                  </Text>
                </View>
              ) : (
                <>
                  {/* Summary stat */}
                  <View className="mt-[20px] items-center">
                    <Text className="font-inter text-[12px] text-foreground-muted">Average</Text>
                    <Text className="font-inter-bold text-[28px] text-foreground-near-white">
                      {chartMeta.avg}
                      <Text className="font-inter text-[14px] text-foreground-muted"> µg/m³</Text>
                    </Text>
                  </View>

                  {/* Stat cards */}
                  {data.best && data.worst && data.best.pm25 !== data.worst.pm25 && (
                    <View className="flex-row gap-[16px] mt-[16px]">
                      <StatCard
                        label="Best"
                        labelColor="#C7CEA1"
                        value={`${Math.round(data.best.pm25)}µg/m³`}
                        location={data.best.location_address ?? 'Unknown location'}
                      />
                      <StatCard
                        label="Worst"
                        labelColor="#F04438"
                        value={`${Math.round(data.worst.pm25)}µg/m³`}
                        location={data.worst.location_address ?? 'Unknown location'}
                      />
                    </View>
                  )}

                  {/* Chart */}
                  {font && data.chartData.length >= 1 && (
                    <View className="mt-[20px]" style={{ height: 240 }}>
                      <CartesianChart
                        data={data.chartData}
                        xKey="timestamp"
                        yKeys={['pm25']}
                        domain={{ y: chartMeta.yDomain }}
                        domainPadding={{ left: 10, right: 10 }}
                        chartPressState={pressState}
                        axisOptions={{
                          font,
                          tickCount: { x: chartMeta.sameDay ? 3 : 5, y: 5 },
                          formatXLabel: (val: number) =>
                            formatXLabel(val, chartMeta.sameDay, period),
                          formatYLabel: (val: number) => `${Math.round(val)}`,
                          labelColor: '#71717A',
                          lineColor: 'rgba(255,255,255,0.08)',
                        }}
                      >
                        {({ points, chartBounds }) => {
                          const whoY = yToPixel(
                            WHO_PM25_GUIDELINE,
                            chartMeta.yDomain,
                            chartBounds.top,
                            chartBounds.bottom,
                          );

                          return (
                            <>
                              {/* WHO guideline reference line */}
                              <SkiaLine
                                p1={vec(chartBounds.left, whoY)}
                                p2={vec(chartBounds.right, whoY)}
                                color="rgba(244,63,94,0.3)"
                                strokeWidth={1}
                              >
                                <DashPathEffect intervals={[6, 4]} />
                              </SkiaLine>

                              {/* WHO label inside chart */}
                              {whoLabelFont && (
                                <SkiaText
                                  x={chartBounds.right - 24}
                                  y={whoY - 4}
                                  text="WHO"
                                  font={whoLabelFont}
                                  color="rgba(244,63,94,0.5)"
                                />
                              )}

                              {/* Area fill with gradient */}
                              {points.pm25.length > 1 && (
                                <Area
                                  points={points.pm25}
                                  y0={chartBounds.bottom}
                                  curveType="natural"
                                  opacity={0.15}
                                >
                                  <LinearGradient
                                    start={vec(0, chartBounds.top)}
                                    end={vec(0, chartBounds.bottom)}
                                    colors={['#C7CEA1', 'transparent']}
                                  />
                                </Area>
                              )}

                              {/* Line */}
                              {points.pm25.length > 1 && (
                                <Line
                                  points={points.pm25}
                                  color="#C7CEA1"
                                  strokeWidth={2}
                                  curveType="natural"
                                />
                              )}

                              {/* Scatter dots — always visible */}
                              <Scatter
                                points={points.pm25}
                                color="#C7CEA1"
                                radius={points.pm25.length <= 10 ? 4 : 2.5}
                                shape="circle"
                              />

                              {/* Crosshair on press */}
                              {isPressActive && (
                                <>
                                  <SkiaLine
                                    p1={vec(pressState.x.position.value, chartBounds.top)}
                                    p2={vec(pressState.x.position.value, chartBounds.bottom)}
                                    color="rgba(255,255,255,0.3)"
                                    strokeWidth={1}
                                  >
                                    <DashPathEffect intervals={[4, 4]} />
                                  </SkiaLine>
                                  <Circle
                                    cx={pressState.x.position.value}
                                    cy={pressState.y.pm25.position.value}
                                    r={6}
                                    color="#C7CEA1"
                                  />
                                  <Circle
                                    cx={pressState.x.position.value}
                                    cy={pressState.y.pm25.position.value}
                                    r={3}
                                    color="white"
                                  />
                                </>
                              )}
                            </>
                          );
                        }}
                      </CartesianChart>
                    </View>
                  )}
                </>
              )}
            </View>
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}
