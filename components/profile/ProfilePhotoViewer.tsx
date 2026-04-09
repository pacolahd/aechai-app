import { useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Image,
  Alert,
  StyleSheet,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { X, Pencil, Trash2 } from 'lucide-react-native';

interface Props {
  visible: boolean;
  /** URL of the photo to show. The viewer is only meaningful when this is set. */
  uri: string | null;
  onClose: () => void;
  /**
   * Fired when the user taps the Edit pill in the top-right. The caller
   * should open the photo capture flow. The viewer is intentionally NOT
   * dismissed here — it stays mounted underneath while the capture
   * modal slides up over it. The parent dismisses both layers when the
   * capture closes.
   */
  onEdit: () => void;
  /**
   * Optional remove action. When provided, a small "Remove" pill is shown
   * at the bottom of the viewer. Closet Heritage's reference design has
   * no remove affordance at all, so this is opt-in.
   */
  onRemove?: () => void;
}

const FADE_DURATION = 200;
// Vertical clearance for the floating tab bar pill in (tabs)/_layout.
// Pill is anchored at bottom: 27 with internal height ~54 (10 + 34 + 10),
// so its top edge sits at ~81px from the screen bottom. We add 19px of
// breathing room on top so the Remove pill doesn't visually crowd it.
const TAB_BAR_CLEARANCE = 100;

/**
 * Profile photo viewer modeled on Closet Heritage's `AvatarViewer`, with
 * one critical architectural difference: this is NOT a React Native
 * `Modal`, just an absolutely-positioned full-screen View animated with
 * Reanimated.
 *
 * Why no Modal: React Native's `Modal` component cannot be nested on
 * iOS. Calling `.present()` on a second Modal while another is already
 * showing causes iOS to silently reject it AND leave an invisible
 * layer blocking touches until the app is restarted (RN issues #36226
 * and #50152). Our `ImageCaptureModal` is a Modal, and previous
 * iterations of this component were also a Modal — opening one from the
 * other was the actual reason the Edit button "did nothing" and
 * subsequent badge taps were also broken.
 *
 * Closet Heritage doesn't hit this because their capture screen is a
 * `router.push` to a separate route (no nested modal). We can't easily
 * do that here without refactoring the result-passing flow, so the
 * cleaner fix is to keep ImageCaptureModal as a Modal and turn the
 * viewer into a regular View overlay. The View renders ABOVE the
 * screen content via absolute positioning + a high zIndex, so it
 * visually behaves like a modal but doesn't conflict with the real
 * Modal that the capture flow uses.
 *
 * UI mirrors Closet Heritage's `AvatarViewer`:
 *   - Header: X (left), "Avatar" title (center), Edit pill (right)
 *   - Body: full-bleed photo, tap-anywhere-to-close
 *   - Optional bottom Remove pill (CH doesn't have one)
 */
export function ProfilePhotoViewer({
  visible,
  uri,
  onClose,
  onEdit,
  onRemove,
}: Props) {
  const insets = useSafeAreaInsets();
  const opacity = useSharedValue(0);

  // Drive the fade-in / fade-out via Reanimated. We deliberately don't
  // unmount the View on `!visible` immediately — the fade-out animation
  // needs the component to stay rendered for the duration of the timing.
  useEffect(() => {
    cancelAnimation(opacity);
    opacity.value = withTiming(visible ? 1 : 0, {
      duration: FADE_DURATION,
      easing: Easing.out(Easing.ease),
    });
  }, [visible, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  // When fully hidden AND the parent says we shouldn't be visible,
  // skip rendering entirely so we don't sit in the tree blocking
  // touches with `pointerEvents="none"` (Reanimated styles are applied
  // on the UI thread but the JSX still mounts).
  if (!visible) return null;

  const handleEdit = () => {
    // Do NOT call onClose() here. The viewer stays mounted underneath
    // while the capture modal opens on top. See the file-level comment
    // for why this matters (avoiding the inter-modal flash + the
    // nested-modal iOS bug).
    onEdit();
  };

  const handleRemove = () => {
    Alert.alert(
      'Remove photo?',
      'Your current profile picture will be cleared. You can add a new one anytime.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            onClose();
            onRemove?.();
          },
        },
      ],
    );
  };

  return (
    <Animated.View
      // zIndex must be high enough to render above the screen content
      // but BELOW any RN Modal that opens on top (RN Modals are native
      // and always sit above JS-rendered Views regardless of zIndex —
      // which is exactly the property we're relying on for the capture
      // flow to overlay this viewer cleanly).
      style={[
        StyleSheet.absoluteFillObject,
        { backgroundColor: 'rgba(0,0,0,0.92)', zIndex: 9999 },
        animatedStyle,
      ]}
    >
      <StatusBar barStyle="light-content" />

      {/* Header — X (left), title (center), Edit pill (right) */}
      <View
        className="flex-row items-center justify-between px-[16px]"
        style={{ paddingTop: insets.top + 8 }}
      >
        <Pressable
          onPress={onClose}
          className="size-[40px] rounded-full items-center justify-center"
          style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
        >
          <X size={22} color="#fff" />
        </Pressable>

        <Text className="font-inter-medium text-[16px] tracking-[-0.16px] text-white">
          Avatar
        </Text>

        <Pressable
          onPress={handleEdit}
          className="flex-row items-center gap-[6px] px-[12px] py-[8px] rounded-full"
          style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
        >
          <Pencil size={14} color="#fff" />
          <Text className="font-inter-medium text-[13px] tracking-[-0.14px] text-white">
            Edit
          </Text>
        </Pressable>
      </View>

      {/* Body — full-bleed image. Tap anywhere to close.
          - paddingTop creates breathing room below the X / "Avatar" / Edit
            header so the photo doesn't visually crash into it.
          - paddingBottom = tab-bar clearance + extra so the photo also
            sits above the Remove pill (which is absolutely positioned at
            bottom: TAB_BAR_CLEARANCE). The extra ~64 means the pill has
            room to breathe and the photo stays centered between header
            and pill. */}
      <Pressable
        className="flex-1"
        onPress={onClose}
        style={{ paddingTop: 32, paddingBottom: TAB_BAR_CLEARANCE + 64 }}
      >
        {uri ? (
          <Image
            source={{ uri }}
            style={{ flex: 1 }}
            resizeMode="contain"
          />
        ) : null}
      </Pressable>

      {/* Optional remove pill — absolutely positioned above the floating
          tab bar so it never gets covered. The viewer is rendered as a
          screen-level View overlay (NOT a Modal — see file-level comment
          for the iOS nested-modal bug we're avoiding), which means the
          floating tab bar in (tabs)/_layout still paints on top of our
          dark overlay. We position the Remove pill above the tab bar's
          top edge (~81px from screen bottom: 27px tab-bar bottom + 54px
          tab-bar height) plus a 16px breathing margin, so the pill sits
          comfortably clear of it. */}
      {onRemove ? (
        <View
          className="absolute left-0 right-0 items-center"
          style={{ bottom: TAB_BAR_CLEARANCE }}
          pointerEvents="box-none"
        >
          {/* Same styling as the "Remove current photo" pill inside
              ImageCaptureModal — translucent dark fill with a hairline
              white border and red icon/text. Keeps the destructive
              affordance recognizable across both contexts. */}
          <Pressable
            onPress={handleRemove}
            className="flex-row items-center gap-[6px] px-[14px] py-[8px] rounded-full"
            style={{
              backgroundColor: 'rgba(0,0,0,0.6)',
              borderWidth: 0.5,
              borderColor: 'rgba(255,255,255,0.2)',
            }}
          >
            <Trash2 size={14} color="#F04438" />
            <Text className="font-inter-medium text-[13px] tracking-[-0.16px] text-btn-destructive">
              Remove current photo
            </Text>
          </Pressable>
        </View>
      ) : null}
    </Animated.View>
  );
}
