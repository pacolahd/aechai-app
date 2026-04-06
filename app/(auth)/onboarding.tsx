import { useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  Dimensions,
  Pressable,
  ViewToken,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface Slide {
  id: string;
  headingBefore: string;
  headingAccent: string;
  headingAfter: string;
  body: string;
}

const slides: Slide[] = [
  {
    id: '1',
    headingBefore: 'Smarter ',
    headingAccent: 'breathing ',
    headingAfter: 'starts now.',
    body: 'Get real-time air insights and instant alerts when the air gets unsafe.',
  },
  {
    id: '2',
    headingBefore: 'Smart ',
    headingAccent: 'location',
    headingAfter: ' keeps you safe.',
    body: "With your permission, we track your area's air quality and share it with your selected guardians when needed.",
  },
  {
    id: '3',
    headingBefore: '',
    headingAccent: 'Real-time',
    headingAfter: ' air\ntracking.',
    body: 'Sync your device to start monitoring air quality instantly.',
  },
];

function PaginationDots({ activeIndex }: { activeIndex: number }) {
  return (
    <View className="flex-row items-center gap-[2px]">
      {slides.map((_, i) =>
        i === activeIndex ? (
          <View
            key={i}
            className="w-[20px] h-[5px] rounded-[6px] bg-btn-primary"
          />
        ) : (
          <View
            key={i}
            className="w-[5px] h-[5px] rounded-[6px] bg-app-border"
          />
        ),
      )}
    </View>
  );
}

function SlideItem({
  item,
  activeIndex,
  index,
  onSignUp,
  onLogin,
}: {
  item: Slide;
  activeIndex: number;
  index: number;
  onSignUp: () => void;
  onLogin: () => void;
}) {
  return (
    <View style={{ width: SCREEN_WIDTH }} className="flex-1 bg-surface">
      {/* Hero gradient (placeholder for mountain image) */}
      <View className="h-[360px] w-full absolute top-0 left-0 right-0">
        <LinearGradient
          colors={['rgba(0,0,0,0.5)', '#000000']}
          locations={[0, 1]}
          className="absolute inset-0"
        />
      </View>

      {/* Content at bottom */}
      <SafeAreaView className="flex-1" edges={['bottom']}>
        <View className="flex-1 justify-end px-[24px] pb-[40px]">
          <View className="gap-[32px]">
            {/* Pagination */}
            <PaginationDots activeIndex={activeIndex} />

            {/* Text content */}
            <View className="gap-[12px]">
              <Text className="font-inter-medium text-[32px] leading-[38px] tracking-[-0.2px] text-white">
                {item.headingBefore}
                <Text className="text-btn-primary">
                  {item.headingAccent}
                </Text>
                {item.headingAfter}
              </Text>
              <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-foreground-light">
                {item.body}
              </Text>
            </View>

            {/* Buttons */}
            <View className="gap-[8px]">
              <Pressable
                onPress={onSignUp}
                className="w-full items-center justify-center rounded-[18px] border border-white bg-surface-secondary px-[10px] py-[14px]"
              >
                <Text className="font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px] text-white">
                  Sign up
                </Text>
              </Pressable>

              <Pressable
                onPress={onLogin}
                className="w-full items-center justify-center rounded-[18px] bg-btn-primary px-[10px] py-[14px] overflow-hidden"
              >
                <Text className="font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px] text-btn-primary-text">
                  Login
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </SafeAreaView>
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

  return (
    <FlatList
      ref={flatListRef}
      data={slides}
      keyExtractor={(item) => item.id}
      renderItem={({ item, index }) => (
        <SlideItem
          item={item}
          index={index}
          activeIndex={activeIndex}
          onSignUp={() => router.push('/(auth)/signup')}
          onLogin={() => router.push('/(auth)/login')}
        />
      )}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      onViewableItemsChanged={onViewableItemsChanged}
      viewabilityConfig={viewabilityConfig}
      bounces={false}
    />
  );
}
