import { useCallback, useRef, useEffect } from 'react';
import { View, Text } from 'react-native';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import type { LucideIcon } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  icon: LucideIcon;
  title: string;
  body: string;
  confirmLabel: string;
  confirmVariant?: 'destructive' | 'primary';
  onConfirm: () => void;
}

export function ConfirmModal({
  isOpen,
  onClose,
  icon: Icon,
  title,
  body,
  confirmLabel,
  confirmVariant = 'destructive',
  onConfirm,
}: ConfirmModalProps) {
  const sheetRef = useRef<BottomSheet>(null);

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

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={['45%']}
      onChange={handleSheetChange}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: '#000000' }}
      handleIndicatorStyle={{ backgroundColor: '#414651' }}
    >
      <BottomSheetView className="flex-1 items-center px-[16px] pb-[24px]">
        {/* Icon */}
        <View className="mb-[16px]">
          <Icon size={48} color={confirmVariant === 'destructive' ? '#F04438' : '#C7CEA1'} />
        </View>

        {/* Text */}
        <View className="gap-[12px] w-full mb-[16px]">
          <Text className="font-inter-semibold text-[16px] leading-[22px] tracking-[-0.18px] text-white text-center">
            {title}
          </Text>
          <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted text-center">
            {body}
          </Text>
        </View>

        {/* Buttons */}
        <View className="w-[236px] gap-[8px]">
          <Button
            title={confirmLabel}
            variant={confirmVariant}
            onPress={onConfirm}
          />
          <Button
            title="Go back"
            variant="cancel"
            onPress={onClose}
          />
        </View>
      </BottomSheetView>
    </BottomSheet>
  );
}
