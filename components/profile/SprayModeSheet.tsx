import { useState, useCallback, useRef, useEffect } from 'react';
import { View, Text, Pressable } from 'react-native';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import { ChevronUp } from 'lucide-react-native';
import Toast from 'react-native-toast-message';

import { Button } from '@/components/ui/Button';
import { useBluetooth } from '@/hooks/useBluetooth';
import { useDeviceStore, type SprayMode } from '@/stores/device.store';

// Track saving state outside component to prevent double-tap
let isSaving = false;

const MODES: { value: SprayMode; label: string; description: string }[] = [
  { value: 'auto', label: 'Auto', description: 'Automatically adjusts spray intensity' },
  { value: 'turbo', label: 'Turbo', description: 'Maximum power for fast coverage' },
  { value: 'eco', label: 'Eco', description: 'Light, gentle spray for close use' },
  { value: 'pulse', label: 'Pulse', description: 'Short, rhythmic bursts for precision' },
];

interface SprayModeSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SprayModeSheet({ isOpen, onClose }: SprayModeSheetProps) {
  const sheetRef = useRef<BottomSheet>(null);
  const { sendSprayModeCommand, isConnected } = useBluetooth();
  const currentMode = useDeviceStore((s) => s.sprayMode);
  const setSprayMode = useDeviceStore((s) => s.setSprayMode);
  const [selected, setSelected] = useState<SprayMode>(currentMode);

  useEffect(() => {
    if (isOpen) {
      setSelected(currentMode);
      sheetRef.current?.expand();
    } else {
      sheetRef.current?.close();
    }
  }, [isOpen, currentMode]);

  const handleSheetChange = useCallback(
    (index: number) => {
      if (index === -1) onClose();
    },
    [onClose],
  );

  const handleSave = async () => {
    if (isSaving) return;
    isSaving = true;
    try {
      if (isConnected) {
        const success = await sendSprayModeCommand(selected);
        if (!success) {
          Toast.show({ type: 'error', text1: 'Failed to set spray mode', text2: 'BLE command failed. Try again.' });
          return;
        }
      }
      setSprayMode(selected);
      Toast.show({ type: 'success', text1: `Spray mode set to ${MODES.find(m => m.value === selected)?.label}` });
      onClose();
    } finally {
      isSaving = false;
    }
  };

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={['65%']}
      onChange={handleSheetChange}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: '#000000' }}
      handleIndicatorStyle={{ backgroundColor: '#414651' }}
    >
      <BottomSheetView className="flex-1 px-[16px] pb-[24px]">
        {/* Header */}
        <View className="gap-[12px] mb-[16px]">
          <Text className="font-inter-semibold text-[16px] leading-[22px] tracking-[-0.18px] text-white text-center">
            Spray mode
          </Text>

          {/* Current mode dropdown display */}
          <View className="bg-surface-secondary h-[48px] flex-row items-center justify-between px-[14px] rounded-[18px]">
            <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
              {MODES.find((m) => m.value === selected)?.label}
            </Text>
            <ChevronUp size={16} color="#A4A7AE" />
          </View>

          {/* Options list */}
          <View className="bg-surface-secondary rounded-[16px]">
            {MODES.map((mode) => (
              <Pressable
                key={mode.value}
                onPress={() => setSelected(mode.value)}
                className="flex-row items-center gap-[8px] p-[14px]"
              >
                {/* Radio */}
                <View
                  className={`size-[12px] rounded-full border ${
                    selected === mode.value
                      ? 'border-btn-primary bg-btn-primary'
                      : 'border-foreground-muted'
                  }`}
                />
                <View className="gap-[4px]">
                  <Text
                    className={`font-inter text-[14px] leading-[20px] tracking-[-0.16px] ${
                      selected === mode.value ? 'text-foreground-bright' : 'text-foreground-muted'
                    }`}
                  >
                    {mode.label}
                  </Text>
                  <Text className="font-inter text-[12px] leading-[16px] text-foreground-muted">
                    {mode.description}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Buttons */}
        <View className="flex-row gap-[8px]">
          <View className="flex-1">
            <Button title="Cancel" variant="cancel" onPress={onClose} fullWidth />
          </View>
          <View className="flex-1">
            <Button title="Save" variant="primary" onPress={handleSave} fullWidth className="rounded-[16px]" />
          </View>
        </View>
      </BottomSheetView>
    </BottomSheet>
  );
}
