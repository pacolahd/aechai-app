import { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, Image, ImageBackground, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus, ChevronRight } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { Avatar } from '@/components/ui/Avatar';
import { useGuardians, type Guardian } from '@/hooks/useGuardians';
import { GuardianFormSheet } from '@/components/guardians/GuardianFormSheet';

function GuardianRow({
  guardian,
  onPress,
  isLast,
}: {
  guardian: Guardian;
  onPress: () => void;
  isLast: boolean;
}) {
  return (
    <>
      <Pressable
        onPress={onPress}
        className="flex-row items-center justify-between"
      >
        <View className="flex-row items-center gap-[10px] flex-1 mr-[8px]">
          <Avatar uri={guardian.avatar_url} size={40} />
          <View className="gap-[4px] flex-1">
            <Text
              className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground"
              numberOfLines={1}
            >
              {guardian.name}
            </Text>
            <Text
              className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted"
              numberOfLines={1}
            >
              {guardian.phone_number}
            </Text>
          </View>
        </View>
        <ChevronRight size={18} color="#A4A7AE" />
      </Pressable>
      {!isLast && <View className="h-[0.5px] bg-app-border my-[16px]" />}
    </>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <View className="flex-1 items-center justify-center px-[24px] md:max-w-[480px] md:self-center md:w-full">
      <View className="items-center gap-[16px]">
        <Image
          source={require('@/assets/images/contact-empty.png')}
          className="w-[120px] h-[120px]"
          resizeMode="contain"
        />
        <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground text-center">
          No Contacts Added
        </Text>
        <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted text-center">
          Add someone you trust so they can be notified when air quality gets dangerous or you need help.
        </Text>
      </View>
      <View className="mt-[24px]">
        <Button title="Add contact" onPress={onAdd} />
      </View>
    </View>
  );
}

export default function Guardians() {
  const { guardians, isLoading } = useGuardians();
  const router = useRouter();
  // `openAdd` query param: when set to "1", we auto-open the add sheet on
  // mount. Used by the dashboard's SOS-not-ready flow so a single tap on
  // "Add a guardian" lands the user directly in the form instead of forcing
  // them to also tap the "+" button on this screen.
  const { openAdd: openAddParam } = useLocalSearchParams<{ openAdd?: string }>();
  const [formOpen, setFormOpen] = useState(false);
  // null = add mode; Guardian = edit mode for that guardian.
  // We don't reset this to null on close immediately — the sheet uses it on
  // its way out via the `useEffect` keyed on isOpen, so resetting too early
  // would clobber the closing animation. Cleared on the next open instead.
  const [editing, setEditing] = useState<Guardian | null>(null);

  // Auto-open the add sheet when navigated here with `?openAdd=1`. We clear
  // the param immediately via setParams so subsequent visits to this tab
  // (e.g. swiping back) don't keep re-opening the sheet.
  useEffect(() => {
    if (openAddParam === '1') {
      setEditing(null);
      setFormOpen(true);
      router.setParams({ openAdd: undefined });
    }
  }, [openAddParam, router]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (guardian: Guardian) => {
    setEditing(guardian);
    setFormOpen(true);
  };

  return (
    <View className="flex-1 bg-surface">
      {/* Background image + light darkening overlay.
          pointerEvents:none on both layers so they don't intercept touches. */}
      <ImageBackground
        source={require('@/assets/images/others-bg.png')}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
        imageStyle={bgStyles.image}
      />
      <LinearGradient
        colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.7)']}
        locations={[0, 0.5, 1]}
        style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
      />

      <SafeAreaView className="flex-1" edges={['top']}>
        {/* Header */}
        <View className="flex-row items-center justify-between px-[24px] pt-[24px] pb-[16px] md:max-w-[640px] md:self-center md:w-full">
          <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
            Guardians
          </Text>
          <Pressable
            onPress={openAdd}
            className="rounded-full p-[5px] overflow-hidden"
            style={{ backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 0.5, borderColor: 'white' }}
          >
            <Plus size={21} color="#FDFDFD" />
          </Pressable>
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#C7CEA1" />
          </View>
        ) : guardians.length === 0 ? (
          <EmptyState onAdd={openAdd} />
        ) : (
          <ScrollView
            className="flex-1 md:max-w-[640px] md:self-center md:w-full"
            contentContainerClassName="px-[24px] pb-[120px]"
            showsVerticalScrollIndicator={false}
          >
            <View
              className="rounded-[16px] px-[12px] py-[14px]"
              style={{ borderWidth: 0.5, borderColor: 'white', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 4 }}
            >
              {guardians.map((guardian, index) => (
                <GuardianRow
                  key={guardian.id}
                  guardian={guardian}
                  onPress={() => openEdit(guardian)}
                  isLast={index === guardians.length - 1}
                />
              ))}
            </View>
            {/* Hint that the row itself is tappable */}
            <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted text-center mt-[12px]">
              Tap a guardian to edit or remove them
            </Text>
          </ScrollView>
        )}
      </SafeAreaView>

      <GuardianFormSheet
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        guardian={editing}
        onDeleted={() => setEditing(null)}
      />
    </View>
  );
}

// Critical for Android: ImageBackground's inner <Image> needs explicit
// width/height in `imageStyle`, otherwise it measures to 0×0 and renders nothing.
const bgStyles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
