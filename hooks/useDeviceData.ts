import { useDeviceStore } from '@/stores/device.store';

export function useDeviceData() {
  const pm25 = useDeviceStore((s) => s.pm25);
  const pm10 = useDeviceStore((s) => s.pm10);
  const aqiLevel = useDeviceStore((s) => s.aqiLevel);
  const pm10Level = useDeviceStore((s) => s.pm10Level);
  const lastUpdated = useDeviceStore((s) => s.lastUpdated);

  // Mist / spray / autoMode are not broadcast by the current firmware,
  // and the UI that displayed them has been hidden in the dashboard.
  // The store's no-op setters keep the field references stable for any
  // legacy import sites — we still expose them here so call sites that
  // destructure them don't crash. They'll always be null/false until
  // the firmware adds support.
  const mistRemainingMl = useDeviceStore((s) => s.mistRemainingMl);
  const autoMode = useDeviceStore((s) => s.autoMode);
  const sprayMode = useDeviceStore((s) => s.sprayMode);
  const isMisting = useDeviceStore((s) => s.isMisting);

  // Kept for backwards compatibility with the dashboard's old "Spray
  // Level" status bar — currently unused (the row is hidden) but the
  // computation stays here so re-enabling it later is one line.
  const mistPercentage =
    mistRemainingMl != null ? Math.round((mistRemainingMl / 500) * 100) : null;

  // Descriptions are short, plain-language summaries of each WHO 2021
  // 24-hour PM2.5 ladder rung. Designed to fit on the dashboard's
  // single description line under the AQI badge — no need to be
  // academic, just enough for the user to know whether to be concerned.
  // Each line ends without a period to match the existing tone.
  const aqiDescription: Record<string, string> = {
    good: 'Meets WHO air quality guidelines',
    fair: 'Slightly above WHO target — generally acceptable',
    moderate: 'Above WHO target — sensitive groups may feel effects',
    unhealthy: 'Health effects likely — limit prolonged outdoor activity',
    very_unhealthy: 'Significant health risk — reduce outdoor exposure',
    hazardous: 'Emergency conditions — avoid outdoor exposure',
  };

  return {
    pm25,
    pm10,
    aqiLevel,
    pm10Level,
    aqiDescription: aqiDescription[aqiLevel] ?? '',
    lastUpdated,
    hasData: pm25 != null,
    // Legacy fields — present in the return shape so existing destructure
    // sites still compile, but they'll always be null/falsy until the
    // firmware broadcasts them.
    mistRemainingMl,
    mistPercentage,
    autoMode,
    sprayMode,
    isMisting,
  };
}
