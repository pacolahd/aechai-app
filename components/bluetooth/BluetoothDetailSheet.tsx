import { View, Text, Pressable } from 'react-native';
import { Bluetooth, BluetoothOff } from 'lucide-react-native';

import { AppBottomSheet } from '@/components/ui/AppBottomSheet';
import { useBluetooth } from '@/hooks/useBluetooth';

interface BluetoothDetailSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchDevice: () => void;
}

export function BluetoothDetailSheet({
  isOpen,
  onClose,
  onSwitchDevice,
}: BluetoothDetailSheetProps) {
  const { device, disconnect } = useBluetooth();

  const handleDisconnect = async () => {
    await disconnect();
    onClose();
  };

  const handleSwitch = () => {
    onClose();
    setTimeout(onSwitchDevice, 300);
  };

  return (
    <AppBottomSheet isOpen={isOpen} onClose={onClose} title="Bluetooth">
      {/* Connected device card */}
      <View className="border border-app-border rounded-[16px] p-[16px] gap-[16px]">
        <View className="flex-row items-center gap-[12px]">
          <View className="bg-btn-primary/20 rounded-full p-[10px]">
            <Bluetooth size={20} color="#C7CEA1" />
          </View>
          <View className="flex-1">
            <Text className="font-inter-medium text-[14px] leading-[20px] text-foreground">
              {device?.name ?? 'AeChai Device'}
            </Text>
            <Text className="font-inter text-[12px] leading-[16px] text-device-connected">
              Connected
            </Text>
          </View>
        </View>

        {/* Disconnect button */}
        <Pressable
          onPress={handleDisconnect}
          className="flex-row items-center justify-center gap-[8px] bg-btn-destructive rounded-[18px] py-[14px]"
        >
          <BluetoothOff size={16} color="#FDFDFD" />
          <Text className="font-inter-semibold text-[14px] text-foreground">
            Disconnect
          </Text>
        </Pressable>
      </View>

      {/* Switch device link */}
      <Pressable onPress={handleSwitch} className="items-center mt-[16px] py-[8px]">
        <Text className="font-inter text-[14px] text-foreground-muted">
          Switch to a different device
        </Text>
      </Pressable>
    </AppBottomSheet>
  );
}
