import { useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Dimensions,
  Pressable,
  ViewToken,
  Image,
  ImageSourcePropType,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Heights for the bottom-stacked content. These are used by both the slide text
// (rendered inside each FlatList item) and the fixed dots/buttons overlays so
// they line up consistently regardless of slide content length or screen height.
const TEXT_REGION_HEIGHT = 150; // tall enough for 2-line heading + 3-line body
const TEXT_BOTTOM_OFFSET = 220; // px above the safe-area bottom (more breathing room above buttons)
const DOTS_GAP_ABOVE_TEXT = 20;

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
    image: require('@/assets/images/onboarding-slide-1.png'),
    headingBefore: 'Smarter ',
    headingAccent: 'breathing ',
    headingAfter: 'starts now.',
    body: 'Get real-time air insights and instant alerts when the air gets unsafe.',
  },
  {
    id: '2',
    image: require('@/assets/images/onboarding-slide-2.png'),
    headingBefore: 'Smart ',
    headingAccent: 'location',
    headingAfter: ' keeps you safe.',
    body: "With your permission, we track your area's air quality and share it with your selected guardians when needed.",
  },
  {
    id: '3',
    image: require('@/assets/images/onboarding-slide-3.png'),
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

function SlideItem({ item, bottomInset }: { item: Slide; bottomInset: number }) {
  return (
    <View style={{ width: SCREEN_WIDTH }} className="flex-1 bg-surface">
      {/* Hero image — full bleed, gradient overlay fades to black at the bottom for text readability */}
      <View className="absolute top-0 left-0 right-0 bottom-0">
        <Image
          source={item.image}
          className="absolute top-0 left-0 right-0 w-full h-[60%]"
          resizeMode="cover"
        />
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.4)', '#000000']}
          locations={[0, 0.4, 0.8]}
          className="absolute inset-0"
        />
      </View>

      {/* Per-slide text — fixed-height container, anchored to a known Y above
          the safe-area bottom. Uses `justify-start` so the heading TOP is always
          at the container top regardless of text length. That keeps the dots
          (positioned at a fixed offset above the container top) at a consistent
          gap above the heading on every slide. */}
      <View
        className="absolute left-0 right-0 px-[24px] justify-start"
        style={{
          bottom: bottomInset + TEXT_BOTTOM_OFFSET,
          height: TEXT_REGION_HEIGHT,
        }}
      >
        <View className="gap-[12px]">
          <Text className="font-inter-medium text-[32px] leading-[38px] tracking-[-0.2px] text-white">
            {item.headingBefore}
            <Text className="text-btn-primary">{item.headingAccent}</Text>
            {item.headingAfter}
          </Text>
          <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-light">
            {item.body}
          </Text>
        </View>
      </View>
    </View>
  );
}

export default function Onboarding() {
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const router = useRouter();
  const insets = useSafeAreaInsets();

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

  // Dots sit just above the top of the text region. Same anchor formula on every
  // screen size, so positioning is consistent across iPhone SE → 14 Pro Max.
  const dotsBottom =
    insets.bottom + TEXT_BOTTOM_OFFSET + TEXT_REGION_HEIGHT + DOTS_GAP_ABOVE_TEXT;

  return (
    <View className="flex-1 bg-surface">
      <FlatList
        ref={flatListRef}
        data={slides}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <SlideItem item={item} bottomInset={insets.bottom} />}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        bounces={false}
      />

      {/* Fixed dots overlay — sits just above the slide text. Doesn't slide. */}
      <View
        className="absolute left-0 right-0 px-[24px]"
        style={{ bottom: dotsBottom }}
        pointerEvents="none"
      >
        <PaginationDots activeIndex={activeIndex} />
      </View>

      {/* Fixed buttons overlay — anchored to safe-area bottom. Doesn't slide. */}
      <View
        className="absolute left-0 right-0 bottom-0"
        pointerEvents="box-none"
      >
        <SafeAreaView edges={['bottom']}>
          <View className="px-[24px] pb-[40px] gap-[15px]">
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
        </SafeAreaView>
      </View>
    </View>
  );
}
