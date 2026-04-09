import { useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, Image, ImageBackground, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Plus, User } from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import { useGuardians, type Guardian } from '@/hooks/useGuardians';
import { AddGuardianSheet } from '@/components/guardians/AddGuardianSheet';
import { ConfirmModal } from '@/components/profile/ConfirmModal';

function GuardianRow({
  guardian,
  onRemove,
  isLast,
}: {
  guardian: Guardian;
  onRemove: () => void;
  isLast: boolean;
}) {
  return (
    <>
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-[6px]">
          <View className="size-[40px] rounded-full bg-surface-secondary items-center justify-center overflow-hidden">
            <User size={20} color="#A4A7AE" />
          </View>
          <View className="gap-[4px]">
            <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground">
              {guardian.name}
            </Text>
            <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted">
              {guardian.phone_number}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={onRemove}
          className="bg-surface-darker rounded-[8px] px-[10px] py-[6px]"
        >
          <Text className="font-inter-medium text-[12px] leading-[16px] tracking-[-0.12px] text-white">
            Remove
          </Text>
        </Pressable>
      </View>
      {!isLast && <View className="h-[0.5px] bg-app-border my-[16px]" />}
    </>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <View className="flex-1 items-center justify-center px-[24px]">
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
  const { guardians, isLoading, removeGuardian } = useGuardians();
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<Guardian | null>(null);

  const handleConfirmRemove = async () => {
    if (!removeTarget) return;
    setRemoveTarget(null);
    await removeGuardian.mutateAsync(removeTarget.id);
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
        <View className="flex-row items-center justify-between px-[24px] pt-[24px] pb-[16px]">
          <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
            Guardians
          </Text>
          <Pressable
            onPress={() => setAddSheetOpen(true)}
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
          <EmptyState onAdd={() => setAddSheetOpen(true)} />
        ) : (
          <ScrollView
            className="flex-1"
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
                  onRemove={() => setRemoveTarget(guardian)}
                  isLast={index === guardians.length - 1}
                />
              ))}
            </View>
          </ScrollView>
        )}
      </SafeAreaView>

      {/* Add sheet */}
      <AddGuardianSheet
        isOpen={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
      />

      {/* Remove confirmation */}
      <ConfirmModal
        isOpen={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        icon={User}
        title={`Remove ${removeTarget?.name ?? 'guardian'}?`}
        body="This person will no longer be notified during emergencies."
        confirmLabel="Remove"
        confirmVariant="destructive"
        onConfirm={handleConfirmRemove}
      />
    </View>
  );
}

// Critical for Android: ImageBackground's inner <Image> needs explicit
// width/height in `imageStyle`, otherwise it measures to 0×0 and renders nothing.
const bgStyles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
