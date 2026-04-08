import { View, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface SetupHeroProps {
  /**
   * Optional content to overlay on top of the hero image.
   * Used for screens like connect-device + device-connected where a device illustration
   * sits cropped at the bottom edge of the hero region.
   */
  children?: React.ReactNode;
  /**
   * Override the hero region height. Defaults to 360 (matches Figma).
   */
  height?: number;
}

/**
 * Mountain hero image used at the top of every onboarding/setup screen.
 *
 * Per Figma (file IVYFeaPvEXwynAL95FIeMF), every setup screen has `image 1663`
 * (the mountain landscape) at coordinates 0,0 size 375x360 as a full-bleed
 * background. We mirror that with onboarding-slide-1.png + a gradient fade
 * to black at the bottom for content readability below the hero.
 */
export function SetupHero({ children, height = 360 }: SetupHeroProps) {
  return (
    <View
      className="absolute top-0 left-0 right-0 overflow-hidden"
      style={{ height }}
    >
      <Image
        source={require('@/assets/images/onboarding-slide-1.png')}
        className="absolute top-0 left-0 right-0 w-full h-full"
        resizeMode="cover"
      />
      {children}
      {/* Darkening gradient — starts subtle at the top, ramps up to solid black at the bottom.
          This both improves text contrast over the image and matches the Figma's darker mood. */}
      <LinearGradient
        colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0.85)', '#000000']}
        locations={[0, 0.4, 0.75, 1]}
        className="absolute inset-0"
      />
    </View>
  );
}
