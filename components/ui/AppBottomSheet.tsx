import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Text } from 'react-native';
import {
  BottomSheetModal,
  BottomSheetView,
  BottomSheetBackdrop,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';

interface AppBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Title shown at the top of the sheet (optional) */
  title?: string;
  /**
   * Fixed snap points (heights, e.g. ['50%']). If omitted, the sheet auto-sizes
   * to its content via gorhom's `enableDynamicSizing`.
   */
  snapPoints?: (string | number)[];
  /** Disable swipe-down to close (e.g. while submitting). Default: true. */
  enablePanDownToClose?: boolean;
  /** Tap-out-to-close. Default: true. */
  closeOnBackdropPress?: boolean;
  /** Keyboard interaction mode (for sheets with TextInputs). */
  keyboardBehavior?: 'extend' | 'fillParent' | 'interactive';
  children: ReactNode;
}

/**
 * Shared bottom sheet wrapper for the AeChai app. Wraps gorhom's BottomSheetModal
 * with consistent styling and behavior:
 *
 * - **Portaled to root** via BottomSheetModalProvider so it renders ABOVE the
 *   floating tab bar (a plain BottomSheet renders inline and gets covered).
 * - **Tap-out backdrop** with pressBehavior="close" — tapping outside closes.
 * - **Visible top border + rounded corners** so the sheet doesn't blend into
 *   the dark page background.
 * - **Dynamic sizing by default** (omit `snapPoints`) so the sheet hugs its
 *   content. Pass `snapPoints={['50%']}` to fix a height instead.
 */
export function AppBottomSheet({
  isOpen,
  onClose,
  title,
  snapPoints,
  enablePanDownToClose = true,
  closeOnBackdropPress = true,
  keyboardBehavior,
  children,
}: AppBottomSheetProps) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const enableDynamicSizing = !snapPoints;

  useEffect(() => {
    if (isOpen) sheetRef.current?.present();
    else sheetRef.current?.dismiss();
  }, [isOpen]);

  const handleChange = useCallback(
    (index: number) => {
      // index === -1 means the sheet is fully closed (dismissed)
      if (index === -1) onClose();
    },
    [onClose],
  );

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        pressBehavior={closeOnBackdropPress ? 'close' : 'none'}
        opacity={0.6}
      />
    ),
    [closeOnBackdropPress],
  );

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={snapPoints}
      enableDynamicSizing={enableDynamicSizing}
      onChange={handleChange}
      enablePanDownToClose={enablePanDownToClose}
      backdropComponent={renderBackdrop}
      backgroundStyle={{
        backgroundColor: '#1A1A1A',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderTopWidth: 0.5,
        borderColor: 'rgba(255,255,255,0.25)',
      }}
      handleIndicatorStyle={{ backgroundColor: '#414651', width: 40 }}
      keyboardBehavior={keyboardBehavior}
      keyboardBlurBehavior="restore"
    >
      <BottomSheetView className="px-[24px] pt-[8px] pb-[24px]">
        {title ? (
          <Text className="font-inter-medium text-[16px] text-foreground mb-[20px] mt-[4px]">
            {title}
          </Text>
        ) : null}
        {children}
      </BottomSheetView>
    </BottomSheetModal>
  );
}
