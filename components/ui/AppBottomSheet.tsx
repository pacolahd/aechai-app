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

  // ─── Race-condition guards (validated against gorhom v5 source) ──────
  //
  // Per the gorhom v5 source, `present()` schedules its work inside an
  // internal `requestAnimationFrame`:
  //
  //   const handlePresent = useCallback(function handlePresent(_data?: T) {
  //     requestAnimationFrame(() => {
  //       setState({ mount: true, data: _data });
  //       mountSheet(key, ref, stackBehavior);
  //       ...
  //     });
  //   }, ...);
  //
  // The actual mount happens A FRAME LATER. If `dismiss()` fires in that
  // gap, gorhom's internal `nextIndexRef.current` is still `null` (no
  // animation has started yet because nothing is mounted), so the dismiss
  // path takes a code path that doesn't actually unmount the queued
  // present(). The sheet ends up in a corrupted state where the modal
  // stack believes it's mounted but the visible component never appeared,
  // and subsequent present() calls are silently ignored — the user has to
  // restart the app to recover. This is the failure mode reported in
  // gorhom/react-native-bottom-sheet#1941, which the maintainer "fixed"
  // in v5 but multiple users (including v5.0.6 and v5.1.0 reporters)
  // confirm is still broken.
  //
  // Our defense has three layers:
  //
  //   1. **Defer our own present()/dismiss() calls into a requestAnimation-
  //      Frame**, mirroring gorhom's internal scheduling. Rapid state
  //      changes within the same frame collapse to the LAST state via the
  //      cancel-and-reschedule pattern, so present/dismiss/present cycles
  //      never reach gorhom out of order.
  //
  //   2. **Track mount state via gorhom's CONFIRMATION callbacks** —
  //      `onChange(index >= 0)` to confirm presented, `onDismiss` to
  //      confirm fully dismissed. We never flip the ref optimistically
  //      after calling present()/dismiss() — at that point gorhom hasn't
  //      actually committed yet, and pretending it has corrupts the guard.
  //
  //   3. **Only call present() when we KNOW we're not mounted, and only
  //      call dismiss() when we KNOW we are.** Idempotent at this layer,
  //      so duplicate state-true or state-false transitions are no-ops.
  const isMountedRef = useRef(false);
  const pendingFrameRef = useRef<number | null>(null);

  useEffect(() => {
    // Cancel any previously-scheduled present/dismiss so a rapid state
    // change within the same frame is collapsed to the LATEST state. This
    // prevents racing gorhom's internal requestAnimationFrame queue.
    if (pendingFrameRef.current !== null) {
      cancelAnimationFrame(pendingFrameRef.current);
    }
    pendingFrameRef.current = requestAnimationFrame(() => {
      pendingFrameRef.current = null;
      if (isOpen && !isMountedRef.current) {
        sheetRef.current?.present();
      } else if (!isOpen && isMountedRef.current) {
        sheetRef.current?.dismiss();
      }
    });
    return () => {
      if (pendingFrameRef.current !== null) {
        cancelAnimationFrame(pendingFrameRef.current);
        pendingFrameRef.current = null;
      }
    };
  }, [isOpen]);

  // onChange fires when the sheet position changes. We use it to confirm
  // PRESENTED state (any index >= 0 means visible at a snap point). We
  // do NOT use it for dismissed state — that's onDismiss's job below,
  // which is the canonical "fully gone" callback for BottomSheetModal.
  const handleChange = useCallback((index: number) => {
    if (index >= 0) {
      isMountedRef.current = true;
    }
  }, []);

  // onDismiss fires when the modal is FULLY dismissed (animation done +
  // unmounted from the gorhom modal stack). This is the only safe place
  // to flip isMountedRef back to false AND to call the parent onClose.
  // Calling onClose from onChange(-1) was unreliable because onChange's
  // exact firing semantics during dismiss animations vary by version.
  const handleDismiss = useCallback(() => {
    isMountedRef.current = false;
    onClose();
  }, [onClose]);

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
      onDismiss={handleDismiss}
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
