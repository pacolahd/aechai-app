import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Text, View, Pressable, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
   * Optional element rendered at the right of the title row, on the same
   * horizontal line as the title. Use for status indicators or actions
   * (e.g. "Still scanning..." / "Rescan" in the device scanner sheet).
   */
  titleRight?: ReactNode;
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
  titleRight,
  snapPoints,
  enablePanDownToClose = true,
  closeOnBackdropPress = true,
  keyboardBehavior,
  children,
}: AppBottomSheetProps) {
  const sheetRef = useRef<BottomSheetModal>(null);
  const insets = useSafeAreaInsets();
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
        backgroundColor: '#000000',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.2)',
      }}
      handleIndicatorStyle={{ backgroundColor: '#414651', width: 40 }}
      keyboardBehavior={keyboardBehavior}
      keyboardBlurBehavior="restore"
      // On Android, gorhom defaults to `adjustPan`, which makes the OS pan
      // the whole window when the keyboard opens and fights the sheet's own
      // interactive keyboard handling — the focused input ends up hidden
      // behind the keyboard. `adjustResize` lets the sheet shrink its content
      // area properly and move the focused row above the keyboard.
      android_keyboardInputMode="adjustResize"
    >
      {/* paddingBottom = base 24 + safe-area inset so content (especially the
          last button) always clears the iPhone home indicator. Without this,
          buttons in dynamic-sized sheets visually touch the bottom edge. */}
      <BottomSheetView
        className="px-[24px] pt-[8px]"
        style={{ paddingBottom: 24 + insets.bottom }}
      >
        {/* Tap-outside-to-dismiss-keyboard. A Pressable only fires onPress
            when the tap doesn't get consumed by a child that handles touches
            itself (TextInput, other Pressables, scroll views), so tapping on
            empty space inside the sheet dismisses the keyboard while taps on
            controls still work normally. Keyboard.dismiss() is a no-op when
            no keyboard is showing, so this is safe for sheets without inputs. */}
        <Pressable onPress={() => Keyboard.dismiss()}>
          {title || titleRight ? (
            <View className="flex-row items-center justify-between gap-[12px] mb-[20px] mt-[4px]">
              <Text
                className="font-inter-medium text-[16px] text-foreground flex-1"
                numberOfLines={1}
              >
                {title}
              </Text>
              {titleRight}
            </View>
          ) : null}
          {children}
        </Pressable>
      </BottomSheetView>
    </BottomSheetModal>
  );
}
