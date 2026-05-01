import { useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Dimensions,
  Pressable,
  ViewToken,
  Image,
  ImageBackground,
  ImageSourcePropType,
  StyleSheet,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
// Cap the carousel illustration so it doesn't render at 670pt+ on iPad
// (which is what `SCREEN_WIDTH * 0.8` produces on an 11-inch iPad).
const IMAGE_WIDTH = Math.min(SCREEN_WIDTH * 0.8, 360);

interface Slide {
  id: string;
  image: ImageSourcePropType;
  headingBefore: string;
  headingAccent: string;
  headingAfter: string;
  body: string;
}

const slides: Slide[] = [
  {
    id: '1',
    image: require('@/assets/images/carousel-1.png'),
    headingBefore: 'Smarter ',
    headingAccent: 'breathing ',
    headingAfter: 'starts now.',
    body: 'Get real-time air insights and instant alerts when the air gets unsafe.',
  },
  {
    id: '2',
    image: require('@/assets/images/carousel-2.png'),
    headingBefore: 'Smart ',
    headingAccent: 'location',
    headingAfter: ' keeps you safe.',
    body: "With your permission, we track your area's air quality and share it with your selected guardians when needed.",
  },
  {
    id: '3',
    image: require('@/assets/images/carousel-3.png'),
    headingBefore: '',
    headingAccent: 'Real-time',
    headingAfter: ' air\ntracking.',
    body: 'Sync your device to start monitoring air quality instantly.',
  },
];

function PaginationDots({ activeIndex }: { activeIndex: number }) {
  return (
    <View className="flex-row items-center gap-[8px]">
      {slides.map((_, i) =>
        i === activeIndex ? (
          <View
            key={i}
            className="w-[20px] h-[5px] rounded-[6px] bg-btn-primary"
          />
        ) : (
          <View
            key={i}
            className="w-[5px] h-[5px] rounded-[6px] bg-white"
          />
        ),
      )}
    </View>
  );
}

/**
 * New layout (top → bottom):
 *   1. Heading text (at the top, below safe area)
 *   2. Carousel image (centered, 80% width)
 *   3. Pagination dots (below image)
 *   4. Body description text (below dots)
 *   5. Sign up + Login buttons (at bottom)
 *   6. Background: carousel-bg.png behind everything (shared across all slides)
 */
function SlideItem({ item }: { item: Slide }) {
  return (
    <View style={{ width: SCREEN_WIDTH }} className="flex-1 items-center">
      {/* Heading — at the top. md:w-full forces the container to take the
          slide's full width so md:max-w can cap and wrap the text on iPad. */}
      <View className="px-[24px] mt-[16px] md:w-full md:max-w-[480px]">
        <Text className="font-inter-medium text-[32px] leading-[38px] tracking-[-0.2px] text-white text-center">
          {item.headingBefore}
          <Text className="text-btn-primary">{item.headingAccent}</Text>
          {item.headingAfter}
        </Text>
      </View>

      {/* Carousel image — centered, 80% width */}
      <View className="flex-1 items-center justify-center">
        <Image
          source={item.image}
          style={{ width: IMAGE_WIDTH, height: IMAGE_WIDTH }}
          resizeMode="contain"
        />
      </View>
    </View>
  );
}

export default function Onboarding() {
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const router = useRouter();

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length > 0 && viewableItems[0].index != null) {
        setActiveIndex(viewableItems[0].index);
      }
    },
    [],
  );

  const viewabilityConfig = useRef({
    viewAreaCoveragePercentThreshold: 50,
  }).current;

  const activeSlide = slides[activeIndex];

  return (
    <View className="flex-1 bg-surface">
      {/* Shared background — same for all three slides */}
      <ImageBackground
        source={require('@/assets/images/carousel-bg.png')}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
        imageStyle={bgStyles.image}
      />

      <SafeAreaView className="flex-1" edges={['top', 'bottom']}>
        {/* Carousel — heading + image slide together */}
        <View className="flex-1">
          <FlatList
            ref={flatListRef}
            data={slides}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <SlideItem item={item} />}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            bounces={false}
          />
        </View>

        {/* Fixed bottom section — dots + body text + buttons.
            These don't scroll with the carousel. The body text
            updates based on activeIndex to match the visible slide. */}
        <View className="px-[24px] pb-[20px] md:max-w-[480px] md:self-center md:w-full">
          {/* Dots */}
          <View className="items-center mb-[16px]">
            <PaginationDots activeIndex={activeIndex} />
          </View>

          {/* Body text — changes per slide */}
          <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-light text-center mb-[36px]">
            {activeSlide.body}
          </Text>

          {/* Buttons */}
          <View className="gap-[12px]">
            <Pressable
              onPress={() => router.push('/(auth)/signup')}
              className="w-full items-center justify-center rounded-[18px] border-[0.4px] border-white bg-surface-secondary px-[10px] py-[14px]"
            >
              <Text className="font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px] text-white">
                Sign up
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/(auth)/login')}
              className="w-full items-center justify-center rounded-[18px] bg-btn-primary px-[10px] py-[14px] overflow-hidden"
            >
              <Text className="font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px] text-btn-primary-text">
                Login
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

// Android ImageBackground needs explicit imageStyle dimensions
const bgStyles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
