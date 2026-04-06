import { View } from 'react-native';

interface SignalBarsProps {
  rssi: number;
  size?: number;
}

function rssiToLevel(rssi: number): number {
  if (rssi >= -50) return 4;  // Excellent
  if (rssi >= -65) return 3;  // Good
  if (rssi >= -80) return 2;  // Fair
  return 1;                    // Weak
}

export function SignalBars({ rssi, size = 16 }: SignalBarsProps) {
  const level = rssiToLevel(rssi);
  const barWidth = Math.round(size * 0.15);
  const gap = Math.round(size * 0.06);
  const heights = [0.25, 0.5, 0.75, 1];

  return (
    <View
      style={{ width: size, height: size, flexDirection: 'row', alignItems: 'flex-end', gap }}
    >
      {heights.map((h, i) => (
        <View
          key={i}
          style={{
            width: barWidth,
            height: size * h,
            borderRadius: barWidth / 2,
            backgroundColor: i < level ? '#C7CEA1' : '#414651',
          }}
        />
      ))}
    </View>
  );
}
