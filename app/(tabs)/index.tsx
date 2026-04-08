import { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  MapPin,
  Bell,
  RefreshCw,
  Bluetooth,
  Battery,
  Droplets,
  Wind,
} from 'lucide-react-native';

import { useBluetooth } from '@/hooks/useBluetooth';
import { useDeviceData } from '@/hooks/useDeviceData';
import { useSos } from '@/hooks/useSos';
import { DeviceScannerSheet } from '@/components/bluetooth/DeviceScannerSheet';
import { BluetoothDetailSheet } from '@/components/bluetooth/BluetoothDetailSheet';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function useCurrentDate() {
  const now = new Date();
  return {
    dayName: DAYS[now.getDay()],
    monthDay: `${MONTHS[now.getMonth()]} ${now.getDate()}`,
  };
}

function formatTimeAgo(isoString: string): string {
  const diff = Math.floor((Date.now() - new Date(isoString).getTime()) / 1000);
  if (diff < 10) return 'just now';
  if (diff < 60) return `${diff}s ago`;
  const mins = Math.floor(diff / 60);
  if (mins < 60) return `${mins} min${mins > 1 ? 's' : ''} ago`;
  const hours = Math.floor(mins / 60);
  return `${hours}h ago`;
}

const AQI_COLORS: Record<string, { badge: string; text: string }> = {
  good: { badge: '#22C55E', text: '#22C55E' },
  moderate: { badge: '#F6BC2F', text: '#F6BC2F' },
  unhealthy: { badge: '#F04438', text: '#F04438' },
  hazardous: { badge: '#DC2626', text: '#DC2626' },
};

const AQI_LABELS: Record<string, string> = {
  good: 'Good',
  moderate: 'Moderate',
  unhealthy: 'Unhealthy',
  hazardous: 'Hazardous',
};

function StatusBar({
  icon: Icon,
  label,
  value,
  valueColor,
  percentage,
  barColor,
}: {
  icon: typeof Bluetooth;
  label: string;
  value: string;
  valueColor: string;
  percentage?: number;
  barColor?: string;
}) {
  return (
    <View className="gap-[8px]">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-[4px]">
          <Icon size={16} color="#E9EAEB" />
          <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-light">
            {label}
          </Text>
        </View>
        <Text
          className="font-inter-medium text-[12px] leading-[16px] tracking-[-0.12px]"
          style={{ color: valueColor }}
        >
          {value}
        </Text>
      </View>
      {percentage != null && (
        <View className="h-[6px] bg-foreground-light rounded-[2px] overflow-hidden">
          <View
            className="h-[6px] rounded-[2px]"
            style={{ width: `${percentage}%`, backgroundColor: barColor }}
          />
        </View>
      )}
    </View>
  );
}

function NoDeviceEmptyState({ onConnect }: { onConnect: () => void }) {
  return (
    <View className="w-full items-center gap-[32px] mt-[40px]">
      {/* Icon orb */}
      <View className="items-center justify-center">
        <View className="absolute size-[130px] rounded-full bg-btn-primary/15" />
        <View className="size-[88px] rounded-full bg-surface-secondary items-center justify-center border border-app-border">
          <Wind size={36} color="#C7CEA1" />
        </View>
      </View>

      {/* Text */}
      <View className="gap-[8px] items-center px-[16px]">
        <Text className="font-inter-semibold text-[20px] leading-[26px] tracking-[-0.2px] text-foreground text-center">
          No device connected
        </Text>
        <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted text-center">
          Pair your AeChai air quality monitor to start tracking the air around you in real time.
        </Text>
      </View>

      {/* Connect button */}
      <Pressable
        onPress={onConnect}
        className="flex-row items-center justify-center gap-[8px] bg-btn-primary rounded-[18px] px-[24px] py-[14px]"
      >
        <Bluetooth size={18} color="#252B37" />
        <Text className="font-inter-semibold text-[14px] tracking-[-0.16px] text-btn-primary-text">
          Connect device
        </Text>
      </Pressable>
    </View>
  );
}

export default function Dashboard() {
  const { isConnected, status } = useBluetooth();
  const { pm25, aqiLevel, aqiDescription, mistPercentage, hasData, lastUpdated } = useDeviceData();
  const { dayName, monthDay } = useCurrentDate();
  const { triggerSos, resolveAlert, isActive: sosActive, loading: sosLoading } = useSos();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);

  const aqiColor = AQI_COLORS[aqiLevel] ?? AQI_COLORS.good;

  return (
    <View className="flex-1 bg-surface">
      {/* Full-screen hero gradient */}
      <View className="absolute inset-0">
        <LinearGradient
          colors={['rgba(0,0,0,0.5)', '#000000']}
          locations={[0, 1]}
          className="absolute inset-0"
        />
      </View>

      <SafeAreaView className="flex-1" edges={['top']}>
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-[24px] pb-[280px]"
          showsVerticalScrollIndicator={false}
        >
          {/* Date + Location header */}
          <View className="gap-[16px] mt-[13px]">
            <View className="flex-row items-start justify-between">
              <View className="flex-1 gap-[2px]">
                <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
                  {dayName}
                </Text>
                <Text className="font-inter-medium text-[24px] leading-[30px] tracking-[-0.15px] text-foreground">
                  {monthDay}
                </Text>
                {/* Location row hidden until we wire real address from profile/gps */}
              </View>
              <View className="flex-row items-center gap-[12px]">
                {/* Connection status badge — tappable */}
                <Pressable
                  onPress={() => isConnected ? setDetailOpen(true) : setScannerOpen(true)}
                >
                  <Bell size={24} color="#FDFDFD" />
                </Pressable>
              </View>
            </View>

            {/* Last updated — only when there's actual data to update */}
            {isConnected && (
              <View className="flex-row items-center justify-center gap-[4px]">
                <RefreshCw size={16} color="#A4A7AE" />
                <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted">
                  {lastUpdated
                    ? `Last updated: ${formatTimeAgo(lastUpdated)}`
                    : 'Waiting for data…'}
                </Text>
              </View>
            )}
          </View>

          {isConnected ? (
            // ─── Connected: AQI + device status ─────────────────────
            <View className="items-center gap-[24px] mt-[16px]">
              {/* AQI Card */}
              <View className="items-center gap-[6px]">
                <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-bright text-center">
                  Air Quality Index
                </Text>
                <View className="items-center gap-[4px]">
                  {/* Big number */}
                  <View className="flex-row items-baseline">
                    <Text className="font-inter-bold text-[72px] leading-[88px] tracking-[-0.8px] text-foreground">
                      {hasData ? pm25 : '—'}
                    </Text>
                    <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground-muted">
                      µg/m³
                    </Text>
                  </View>

                  {/* Level badge */}
                  <View
                    className="flex-row items-center gap-[4px] px-[10px] py-[4px] rounded-[25px]"
                    style={{ backgroundColor: 'rgba(0,0,0,0.1)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.1)' }}
                  >
                    <View
                      className="size-[10px] rounded-full"
                      style={{ backgroundColor: aqiColor.badge }}
                    />
                    <Text
                      className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px]"
                      style={{ color: aqiColor.text }}
                    >
                      {AQI_LABELS[aqiLevel]}
                    </Text>
                  </View>

                  {/* Description */}
                  <Text className="font-inter-medium text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted text-center">
                    {aqiDescription}
                  </Text>
                </View>
              </View>

              {/* Device Status */}
              <View className="w-full gap-[16px]">
                <Text className="font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-bright">
                  Device Status
                </Text>

                <View className="gap-[16px]">
                  <StatusBar
                    icon={Bluetooth}
                    label="Connection"
                    value={status === 'reconnecting' ? 'Reconnecting...' : 'Connected'}
                    valueColor={status === 'reconnecting' ? '#F6BC2F' : '#C7CEA1'}
                  />
                  <StatusBar
                    icon={Battery}
                    label="Battery"
                    value="78%"
                    valueColor="#C7CEA1"
                    percentage={78}
                    barColor="#C7CEA1"
                  />
                  <StatusBar
                    icon={Droplets}
                    label="Spray Level"
                    value={mistPercentage != null ? `${mistPercentage}%` : '—'}
                    valueColor="#F6BC2F"
                    percentage={mistPercentage ?? undefined}
                    barColor="#B97502"
                  />
                </View>
              </View>
            </View>
          ) : (
            // ─── Not connected: empty state ─────────────────────────
            <NoDeviceEmptyState onConnect={() => setScannerOpen(true)} />
          )}
        </ScrollView>

        {/* SOS / I'm fine Button — anchored at the bottom of the screen above the
            tab bar. Same position regardless of connected state. */}
        <View
          className="absolute left-0 right-0 items-center gap-[6px]"
          style={{ bottom: 100 }}
          pointerEvents="box-none"
        >
          {sosActive ? (
            <Pressable
              onLongPress={resolveAlert}
              delayLongPress={1500}
              disabled={sosLoading}
              className="size-[140px] rounded-full items-center justify-center overflow-hidden"
              style={{ backgroundColor: '#66C61C', borderWidth: 6, borderColor: '#9CF755', opacity: sosLoading ? 0.6 : 1 }}
            >
              <Text className="font-inter-semibold text-[24px] leading-[30px] tracking-[-0.15px] text-white text-center">
                I'm fine
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => triggerSos({ lat: 6.5244, lng: -1.5, address: 'Current location', pm25: pm25 ?? undefined })}
              disabled={sosLoading}
              className="size-[140px] rounded-full items-center justify-center overflow-hidden"
              style={{ backgroundColor: 'red', borderWidth: 6, borderColor: '#FF3434', opacity: sosLoading ? 0.6 : 1 }}
            >
              <Text className="font-inter-semibold text-[24px] leading-[30px] tracking-[-0.15px] text-white text-center">
                SOS
              </Text>
            </Pressable>
          )}
          <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted text-center w-[211px]">
            {sosActive
              ? 'Tap and hold to confirm you are feeling fine'
              : 'Tap to send emergency alert with your location to all guardians'}
          </Text>
        </View>
      </SafeAreaView>

      {/* Bottom sheets */}
      <DeviceScannerSheet
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
      />
      <BluetoothDetailSheet
        isOpen={detailOpen}
        onClose={() => setDetailOpen(false)}
        onSwitchDevice={() => setScannerOpen(true)}
      />
    </View>
  );
}
