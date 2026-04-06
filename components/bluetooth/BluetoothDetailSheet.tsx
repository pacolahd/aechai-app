import { useCallback, useRef, useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { Bluetooth, BluetoothOff } from 'lucide-react-native';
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
  const sheetRef = useRef<BottomSheet>(null);
  const { device, disconnect, isConnected } = useBluetooth();

  useEffect(() => {
    if (isOpen) {
      sheetRef.current?.expand();
    } else {
      sheetRef.current?.close();
    }
  }, [isOpen]);

  const handleSheetChange = useCallback(
    (index: number) => {
      if (index === -1) onClose();
    },
    [onClose],
  );

  const handleDisconnect = async () => {
    await disconnect();
    onClose();
  };

  const handleSwitch = () => {
    onClose();
    setTimeout(onSwitchDevice, 300);
  };

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={['40%']}
      onChange={handleSheetChange}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: '#000000' }}
      handleIndicatorStyle={{ backgroundColor: '#414651' }}
    >
      <BottomSheetView className="flex-1 px-[24px] pb-[24px]">
        <Text className="font-inter-medium text-[16px] text-foreground mb-[24px]">
          Bluetooth
        </Text>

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
            className="flex-row items-center justify-center gap-[8px] bg-btn-destructive rounded-[16px] py-[14px]"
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
      </BottomSheetView>
    </BottomSheet>
  );
}
