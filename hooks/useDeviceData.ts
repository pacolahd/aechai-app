import { useDeviceStore } from '@/stores/device.store';

export function useDeviceData() {
  const pm25 = useDeviceStore((s) => s.pm25);
  const aqiLevel = useDeviceStore((s) => s.aqiLevel);
  const mistRemainingMl = useDeviceStore((s) => s.mistRemainingMl);
  const autoMode = useDeviceStore((s) => s.autoMode);
  const sprayMode = useDeviceStore((s) => s.sprayMode);
  const isMisting = useDeviceStore((s) => s.isMisting);
  const lastUpdated = useDeviceStore((s) => s.lastUpdated);

  const mistPercentage = mistRemainingMl != null ? Math.round((mistRemainingMl / 500) * 100) : null;

  const aqiDescription: Record<string, string> = {
    good: 'Air quality is satisfactory',
    moderate: 'Acceptable air quality',
    unhealthy: 'Health effects possible for sensitive groups',
    hazardous: 'Health alert — everyone may be affected',
  };

  return {
    pm25,
    aqiLevel,
    aqiDescription: aqiDescription[aqiLevel] ?? '',
    mistRemainingMl,
    mistPercentage,
    autoMode,
    sprayMode,
    isMisting,
    lastUpdated,
    hasData: pm25 != null,
  };
}
