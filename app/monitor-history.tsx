import { View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapPin, ChevronDown } from 'lucide-react-native';
import { useFont } from '@shopify/react-native-skia';
import { CartesianChart, Line } from 'victory-native';

import { BackButton } from '@/components/ui/BackButton';

// Mock data for the chart
const MOCK_CHART_DATA = [
  { day: 1, pm25: 18 },
  { day: 3, pm25: 25 },
  { day: 5, pm25: 32 },
  { day: 7, pm25: 28 },
  { day: 9, pm25: 45 },
  { day: 11, pm25: 38 },
  { day: 13, pm25: 22 },
  { day: 15, pm25: 15 },
  { day: 17, pm25: 42 },
  { day: 19, pm25: 55 },
  { day: 21, pm25: 35 },
  { day: 23, pm25: 20 },
  { day: 25, pm25: 28 },
  { day: 27, pm25: 18 },
  { day: 29, pm25: 30 },
];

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
          <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px]" style={{ color: labelColor }}>
            {label}
          </Text>
          <Text className="font-inter-medium text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-near-white">
            {value}
          </Text>
        </View>
        <View className="flex-row items-center gap-[6px]">
          <MapPin size={16} color="#A4A7AE" />
          <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted flex-1" numberOfLines={1}>
            {location}
          </Text>
        </View>
      </View>
    </View>
  );
}

export default function MonitorHistory() {
  // victory-native needs a SkFont for axis labels
  // Using Inter which is already bundled with the app
  const font = useFont(require('@/assets/fonts/Inter_400Regular.ttf'), 12);

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={['top', 'bottom']}>
      <View className="flex-1 px-[24px]">
        {/* Header */}
        <View className="flex-row items-center pt-[8px] pb-[16px]">
          <BackButton />
          <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-white ml-[16px]">
            Monitor History
          </Text>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerClassName="pb-[40px]">
          {/* Date range */}
          <View className="gap-[4px] mt-[8px]">
            <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted">
              Activity Summary for
            </Text>
            <Pressable className="flex-row items-center gap-[4px]">
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-near-white">
                1 Jan - 31 Dec
              </Text>
              <ChevronDown size={16} color="#A4A7AE" />
            </Pressable>
          </View>

          {/* Stat cards */}
          <View className="flex-row gap-[16px] mt-[24px]">
            <StatCard
              label="Best"
              labelColor="#C7CEA1"
              value="8µg/m³"
              location="456 Elm Avenue, Willow Creek, CA 95400"
            />
            <StatCard
              label="Worst"
              labelColor="#F04438"
              value="75µg/m³"
              location="456 Elm Avenue, Willow Creek, CA 95400"
            />
          </View>

          {/* Chart */}
          {font && (
            <View className="mt-[24px]" style={{ height: 220 }}>
              <CartesianChart
                data={MOCK_CHART_DATA}
                xKey="day"
                yKeys={["pm25"]}
                axisOptions={{
                  font,
                  tickCount: { x: 5, y: 6 },
                  formatXLabel: (val) => `${Math.round(val)} Nov`,
                  formatYLabel: (val) => `${Math.round(val)}`,
                  labelColor: '#71717A',
                  lineColor: '#252B37',
                }}
              >
                {({ points }) => (
                  <Line
                    points={points.pm25}
                    color="#C7CEA1"
                    strokeWidth={2}
                    curveType="natural"
                  />
                )}
              </CartesianChart>
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}
