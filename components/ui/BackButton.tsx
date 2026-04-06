import { Pressable, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronLeft, ArrowLeft } from 'lucide-react-native';

interface BackButtonProps {
  onPress?: () => void;
  iconColor?: string;
  size?: number;
}

export function BackButton({ onPress, iconColor, size = 24 }: BackButtonProps) {
  const router = useRouter();
  const Icon = Platform.OS === 'ios' ? ChevronLeft : ArrowLeft;

  return (
    <Pressable
      onPress={onPress ?? (() => router.back())}
      hitSlop={12}
      className="self-start"
    >
      <Icon size={size} color={iconColor ?? '#FDFDFD'} />
    </Pressable>
  );
}
