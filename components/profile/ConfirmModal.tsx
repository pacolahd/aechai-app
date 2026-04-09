import { View, Text } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { AppBottomSheet } from '@/components/ui/AppBottomSheet';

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

/**
 * Confirmation prompt rendered as a bottom sheet via the shared AppBottomSheet
 * wrapper. Inherits all the central sheet behavior automatically — portaled
 * above the tab bar, tap-out closes, dynamic content sizing, top border, etc.
 */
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
  return (
    <AppBottomSheet isOpen={isOpen} onClose={onClose}>
      <View className="items-center">
        {/* Icon */}
        <View className="mb-[16px]">
          <Icon size={48} color={confirmVariant === 'destructive' ? '#F04438' : '#C7CEA1'} />
        </View>

        {/* Text */}
        <View className="gap-[12px] w-full mb-[20px]">
          <Text className="font-inter-semibold text-[16px] leading-[22px] tracking-[-0.18px] text-white text-center">
            {title}
          </Text>
          <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted text-center">
            {body}
          </Text>
        </View>

        {/* Buttons — horizontal, equal-width side by side.
            Destructive/primary action on the LEFT, "Go back" on the RIGHT. */}
        <View className="flex-row gap-[12px] w-full">
          <View className="flex-1">
            <Button
              title={confirmLabel}
              variant={confirmVariant}
              onPress={onConfirm}
              fullWidth
            />
          </View>
          <View className="flex-1">
            <Button
              title="Go back"
              variant="cancel"
              onPress={onClose}
              fullWidth
            />
          </View>
        </View>
      </View>
    </AppBottomSheet>
  );
}
