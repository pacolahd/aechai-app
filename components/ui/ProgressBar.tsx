import { View } from 'react-native';

interface ProgressBarProps {
  progress: number; // 0 to 1
  className?: string;
}

export function ProgressBar({ progress, className = '' }: ProgressBarProps) {
  const clampedProgress = Math.min(Math.max(progress, 0), 1);

  return (
    <View
      className={`h-[8px] bg-gray-700 rounded-[25px] overflow-hidden border-[0.5px] border-foreground-muted ${className}`}
    >
      <View
        className="h-full bg-btn-primary rounded-[25px]"
        style={{ width: `${clampedProgress * 100}%` }}
      />
    </View>
  );
}
