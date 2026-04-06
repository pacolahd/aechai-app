import { useCallback, useRef, useEffect } from 'react';
import { View, Text } from 'react-native';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { DeviceScanner } from './DeviceScanner';
import { useBluetooth } from '@/hooks/useBluetooth';

interface DeviceScannerSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DeviceScannerSheet({ isOpen, onClose }: DeviceScannerSheetProps) {
  const sheetRef = useRef<BottomSheet>(null);
  const { isConnected, isConnecting, scan, adapterState } = useBluetooth();

  useEffect(() => {
    if (isOpen) {
      sheetRef.current?.expand();
      if (adapterState === 'on') {
        scan();
      }
    } else {
      sheetRef.current?.close();
    }
  }, [isOpen]);

  // Auto-close on successful connection
  useEffect(() => {
    if (isConnected && isOpen) {
      onClose();
    }
  }, [isConnected, isOpen, onClose]);

  const handleSheetChange = useCallback(
    (index: number) => {
      if (index === -1) onClose();
    },
    [onClose],
  );

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={['85%']}
      onChange={handleSheetChange}
      enablePanDownToClose={!isConnecting}
      backgroundStyle={{ backgroundColor: '#000000' }}
      handleIndicatorStyle={{ backgroundColor: '#414651' }}
    >
      <BottomSheetView className="flex-1 px-[24px] pb-[24px]">
        <Text className="font-inter-medium text-[16px] text-foreground mb-[16px]">
          {isConnecting ? 'Connecting...' : 'Connect Device'}
        </Text>
        <DeviceScanner onDeviceConnected={onClose} />
      </BottomSheetView>
    </BottomSheet>
  );
}
