import { View, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

export default function GuardianTracking() {
  const { alertId } = useLocalSearchParams<{ alertId: string }>();

  return (
    <View className="flex-1 items-center justify-center bg-surface">
      <Text className="text-foreground text-lg">Guardian Tracking</Text>
      <Text className="text-foreground-secondary text-sm mt-1">Alert: {alertId}</Text>
    </View>
  );
}
