import { Modal, View, Text, Pressable, Image, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, Pencil, Trash2 } from 'lucide-react-native';

interface Props {
  visible: boolean;
  /** URL of the photo to show. The viewer is only meaningful when this is set. */
  uri: string | null;
  onClose: () => void;
  /**
   * Fired when the user taps the Edit pill in the top-right. The caller
   * should open the photo capture flow. The viewer dismisses itself first
   * so the capture screen isn't stacked on top.
   */
  onEdit: () => void;
  /**
   * Optional remove action. When provided, a small "Remove" pill is shown
   * at the bottom of the viewer. Closet Heritage's reference design has
   * no remove affordance at all, so this is opt-in for screens where the
   * user should be able to clear the photo entirely.
   */
  onRemove?: () => void;
}

/**
 * Profile photo viewer modeled on Closet Heritage's `AvatarViewer`
 * (`closet-heritage-app/components/AvatarViewer.tsx`):
 *
 *   - **Fade-in modal** with a translucent dark overlay (rgba 0,0,0,0.9)
 *     instead of an opaque black background, so the surrounding UI dims
 *     softly rather than being cut to a hard edge.
 *   - **Header**: X (left) — "Avatar" title (center) — Edit pill (right).
 *     The Edit pill uses a pencil icon + "Edit" text label inside a
 *     frosted-glass background, which reads more clearly as "tap to
 *     change" than a bare camera icon.
 *   - **Image** fills the body, `resizeMode="contain"` so the whole
 *     photo is visible regardless of aspect ratio. The image itself is
 *     wrapped in a `Pressable` that calls `onClose` — tapping anywhere
 *     on the image dismisses the viewer (in addition to the X button).
 *
 * Tap-to-view rationale: opening the camera on every avatar tap is a
 * mis-affordance — most of the time the user just wants to see what
 * they have, confirm it, or remove it. The Edit pill is the explicit
 * "I want to change this" entry point.
 */
export function ProfilePhotoViewer({
  visible,
  uri,
  onClose,
  onEdit,
  onRemove,
}: Props) {
  const insets = useSafeAreaInsets();

  const handleEdit = () => {
    // Close the viewer first so the capture modal isn't stacked on top
    // of it. The two are full-screen modals; stacking them produces a
    // brief flicker on iOS as the system animates one out and the
    // other in simultaneously.
    onClose();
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
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1" style={{ backgroundColor: 'rgba(0,0,0,0.9)' }}>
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

        {/* Body — full-bleed image. Tap anywhere to close. */}
        <Pressable className="flex-1" onPress={onClose}>
          {uri ? (
            <Image
              source={{ uri }}
              style={{ flex: 1 }}
              resizeMode="contain"
            />
          ) : null}
        </Pressable>

        {/* Optional remove pill — only when onRemove is provided.
            Small, unobtrusive, sits in the safe-area gap that CH leaves
            empty. The destructive Alert confirmation is the actual
            safeguard against accidental removal. */}
        {onRemove ? (
          <View
            className="items-center"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <Pressable
              onPress={handleRemove}
              className="flex-row items-center gap-[6px] px-[14px] py-[8px] rounded-full"
              style={{ backgroundColor: 'rgba(240, 68, 56, 0.15)' }}
            >
              <Trash2 size={14} color="#F04438" />
              <Text className="font-inter-medium text-[13px] tracking-[-0.14px] text-btn-destructive">
                Remove photo
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ height: insets.bottom + 16 }} />
        )}
      </View>
    </Modal>
  );
}
