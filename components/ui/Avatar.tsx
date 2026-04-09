import { View, Image, Pressable, ActivityIndicator, StyleSheet } from 'react-native';
import { User, Camera } from 'lucide-react-native';

type Props = {
  /** Public URL of the avatar. When null/undefined, shows the User icon fallback. */
  uri?: string | null;
  /** Pixel size of the avatar (square). */
  size: number;
  /** Tap handler — when set, the avatar becomes pressable. */
  onPress?: () => void;
  /** Renders a small camera badge in the bottom-right when true. */
  editable?: boolean;
  /** Shows a loading spinner over the avatar (e.g. during upload). */
  loading?: boolean;
  /** Override the fallback icon size (defaults to ~55% of `size`). */
  iconSize?: number;
  iconColor?: string;
};

/**
 * Reusable avatar component used by the profile screen, edit-profile screen,
 * and guardian rows. Renders a real <Image> when `uri` is set, otherwise the
 * Lucide User icon as a placeholder. When `editable` is true, overlays a
 * small camera badge in the bottom-right corner so it reads as tappable.
 */
export function Avatar({
  uri,
  size,
  onPress,
  editable,
  loading,
  iconSize,
  iconColor = '#A4A7AE',
}: Props) {
  const inner = (
    <View
      className="rounded-full bg-surface-secondary items-center justify-center overflow-hidden"
      style={{ width: size, height: size }}
    >
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size }} />
      ) : (
        <User size={iconSize ?? Math.round(size * 0.55)} color={iconColor} />
      )}
      {loading ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'rgba(0,0,0,0.45)',
            },
          ]}
        >
          <ActivityIndicator color="#C7CEA1" />
        </View>
      ) : null}
    </View>
  );

  const badgeSize = Math.round(size * 0.32);
  return (
    <View style={{ width: size, height: size }}>
      {onPress ? (
        <Pressable onPress={onPress} disabled={loading}>
          {inner}
        </Pressable>
      ) : (
        inner
      )}
      {editable ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: badgeSize,
            height: badgeSize,
            borderRadius: badgeSize / 2,
            backgroundColor: '#C7CEA1',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2,
            borderColor: '#0A0A0A',
          }}
        >
          <Camera size={Math.round(size * 0.16)} color="#252B37" />
        </View>
      ) : null}
    </View>
  );
}
