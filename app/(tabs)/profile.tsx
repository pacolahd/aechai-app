import { useState, useCallback, useEffect } from 'react';
import { View, Text, Pressable, ScrollView, ImageBackground, StyleSheet, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bluetooth,
  Clock,
  SprayCan,
  LogOut,
  Trash2,
  ChevronRight,
  ChevronDown,
} from 'lucide-react-native';

import { useBluetooth } from '@/hooks/useBluetooth';
import { useDeviceData } from '@/hooks/useDeviceData';
import { useAuth } from '@/hooks/useAuth';
import { useUserAvatar } from '@/hooks/useUserAvatar';
import { useAuthStore } from '@/stores/auth.store';
import { supabase } from '@/lib/supabase';
import { SprayModeSheet } from '@/components/profile/SprayModeSheet';
import { ConfirmModal } from '@/components/profile/ConfirmModal';
import { ProfilePhotoViewer } from '@/components/profile/ProfilePhotoViewer';
import { DeviceScannerSheet } from '@/components/bluetooth/DeviceScannerSheet';
import { Avatar } from '@/components/ui/Avatar';
import { ImageCaptureModal } from '@/components/capture/ImageCaptureModal';

const SPRAY_LABELS: Record<string, string> = {
  auto: 'Auto', turbo: 'Turbo', eco: 'Eco', pulse: 'Pulse',
};

export default function Profile() {
  const router = useRouter();
  const { isConnected, disconnect } = useBluetooth();
  const { sprayMode } = useDeviceData();
  const { signOut } = useAuth();
  const user = useAuthStore((s) => s.user);

  const [profileName, setProfileName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [spraySheetOpen, setSpraySheetOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [disconnectModalOpen, setDisconnectModalOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);

  // Tap-to-view pattern: tapping the avatar opens the photo viewer FIRST
  // (where the user can also choose to edit or remove). Only when there's
  // no photo to view do we skip straight to the camera capture flow —
  // there's nothing to view in that case.
  const handleAvatarTap = useCallback(() => {
    if (avatarUrl) {
      setPhotoViewerOpen(true);
    } else {
      setAvatarSheetOpen(true);
    }
  }, [avatarUrl]);

  const { upload: uploadAvatar, remove: removeAvatar, uploading: avatarUploading } =
    useUserAvatar(avatarUrl, setAvatarUrl);

  // Refresh profile name + avatar from DB on every focus, so changes made on
  // edit-profile or after a fresh upload are reflected when we come back here.
  useFocusEffect(
    useCallback(() => {
      if (!user) return;
      supabase
        .from('profiles')
        .select('full_name, avatar_url')
        .eq('id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.full_name) setProfileName(data.full_name);
          setAvatarUrl(data?.avatar_url ?? null);
        });
    }, [user]),
  );

  const handleLogout = useCallback(async () => {
    setLogoutModalOpen(false);
    try {
      await signOut();
    } finally {
      // Navigate DIRECTLY to an auth screen instead of going through `/`.
      // The root index.tsx has its own redirect logic that races with the
      // onAuthStateChange listener — by jumping straight to onboarding we
      // bypass the race entirely. signOut() also resets the auth store
      // synchronously so the auth navigator can mount cleanly.
      router.replace('/(auth)/onboarding');
    }
  }, [signOut, router]);

  const handleDisconnect = useCallback(async () => {
    setDisconnectModalOpen(false);
    try {
      await disconnect();
    } catch {
      // disconnect already shows toast
    }
  }, [disconnect]);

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
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-[24px] pb-[120px]"
          showsVerticalScrollIndicator={false}
        >
          {/* Header: Name + Edit tag + Avatar */}
          <View className="flex-row items-center justify-between mt-[43px]">
            <View className="gap-[6px]">
              <Text className="font-inter-medium text-[20px] leading-[24px] text-foreground">
                {profileName || 'User'}
              </Text>
              <Pressable
                onPress={() => router.push('/edit-profile')}
                className="bg-surface-secondary rounded-[12px] px-[12px] py-[6px] self-start"
              >
                <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-light">
                  Edit profile
                </Text>
              </Pressable>
            </View>
            <Avatar
              uri={avatarUrl}
              size={70}
              editable
              loading={avatarUploading}
              onPress={handleAvatarTap}
              onEditPress={() => setAvatarSheetOpen(true)}
            />
          </View>

          {/* Cards section */}
          <View className="gap-[18px] mt-[32px]">
            {/* Device status card */}
            <View
              className="rounded-[16px] p-[16px] gap-[24px] overflow-hidden"
              style={{ backgroundColor: 'rgba(0,0,0,0.1)', borderWidth: 0.5, borderColor: 'white' }}
            >
              <View className="flex-row items-center justify-between">
                <View className="gap-[12px]">
                  <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-white">
                    Device status
                  </Text>
                  <View className="flex-row items-center gap-[6px] bg-surface-secondary rounded-[25px] px-[12px] py-[6px]">
                    <View className={`size-[12px] rounded-full ${isConnected ? 'bg-btn-primary' : 'bg-btn-destructive'}`} />
                    <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
                      {isConnected ? 'Connected' : 'Not connected'}
                    </Text>
                  </View>
                </View>
                <Image
                  source={
                    isConnected
                      ? require('@/assets/images/device-connected.png')
                      : require('@/assets/images/device-disconnected.png')
                  }
                  className="h-[68px] w-[51px]"
                  resizeMode="contain"
                />
              </View>
              <Pressable
                onPress={() => (isConnected ? setDisconnectModalOpen(true) : setScannerOpen(true))}
                className="bg-surface-darker rounded-[8px] p-[10px] items-center"
              >
                <Text
                  className={`font-inter text-[16px] leading-[22px] tracking-[-0.18px] ${isConnected ? 'text-btn-destructive' : 'text-btn-primary'}`}
                >
                  {isConnected ? 'Disconnect' : 'Connect'}
                </Text>
              </Pressable>
            </View>

            {/* History row */}
            <Pressable
              onPress={() => router.push('/monitor-history')}
              className="rounded-[16px] p-[16px] overflow-hidden"
              style={{ backgroundColor: 'rgba(0,0,0,0.1)', borderWidth: 0.5, borderColor: 'white' }}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-[8px]">
                  <Clock size={16} color="#FDFDFD" />
                  <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-white">
                    History
                  </Text>
                </View>
                <ChevronRight size={16} color="#A4A7AE" />
              </View>
            </Pressable>

            {/* Spray mode row */}
            <Pressable
              onPress={() => setSpraySheetOpen(true)}
              className="rounded-[16px] p-[16px] overflow-hidden"
              style={{ backgroundColor: 'rgba(0,0,0,0.1)', borderWidth: 0.5, borderColor: 'white' }}
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-start gap-[8px]">
                  <View className="bg-surface-darker rounded-[6px] p-[4px]">
                    <SprayCan size={16} color="#FDFDFD" />
                  </View>
                  <View className="gap-[4px]">
                    <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground-muted">
                      Spray mode
                    </Text>
                    <Text className="font-inter text-[16px] leading-[22px] tracking-[-0.18px] text-white">
                      {SPRAY_LABELS[sprayMode] ?? sprayMode}
                    </Text>
                  </View>
                </View>
                <ChevronDown size={16} color="#A4A7AE" />
              </View>
            </Pressable>
          </View>

          {/* Logout + Delete section */}
          <View className="border border-white rounded-[16px] p-[12px] gap-[12px] mt-[24px]">
            <Pressable
              onPress={() => setLogoutModalOpen(true)}
              className="flex-row items-center justify-between"
            >
              <View className="flex-row items-center gap-[8px]">
                <LogOut size={16} color="#FDFDFD" />
                <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-white">
                  Logout
                </Text>
              </View>
              <ChevronRight size={16} color="#A4A7AE" />
            </Pressable>
            <View className="h-[0.5px] bg-app-border" />
            <Pressable
              onPress={() => router.push('/delete-account')}
              className="flex-row items-center justify-between"
            >
              <View className="flex-row items-center gap-[8px]">
                <Trash2 size={16} color="#F04438" />
                <Text className="font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-white">
                  Delete account
                </Text>
              </View>
              <ChevronRight size={16} color="#A4A7AE" />
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>

      {/* Modals + sheets */}
      <SprayModeSheet isOpen={spraySheetOpen} onClose={() => setSpraySheetOpen(false)} />
      <DeviceScannerSheet isOpen={scannerOpen} onClose={() => setScannerOpen(false)} />
      <ConfirmModal
        isOpen={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        icon={LogOut}
        title="Logout?"
        body="You're about to log out. You can sign back in whenever you like."
        confirmLabel="Logout"
        confirmVariant="destructive"
        onConfirm={handleLogout}
      />
      <ProfilePhotoViewer
        visible={photoViewerOpen}
        uri={avatarUrl}
        onClose={() => setPhotoViewerOpen(false)}
        onEdit={() => setAvatarSheetOpen(true)}
        onRemove={removeAvatar}
      />
      <ImageCaptureModal
        visible={avatarSheetOpen}
        onClose={() => {
          // Close BOTH this modal and the viewer underneath. The viewer
          // stays mounted while the capture is active (so there's no
          // flash of the settings page between them); when the capture
          // is dismissed, we tear down both layers so the user lands
          // back on the settings page, not back at the viewer.
          // setPhotoViewerOpen(false) is a no-op when the viewer wasn't
          // the entry point (e.g. user with no avatar tapping the badge
          // directly), so it's safe to always call.
          setAvatarSheetOpen(false);
          setPhotoViewerOpen(false);
        }}
        onResult={uploadAvatar}
        onRemove={avatarUrl ? removeAvatar : undefined}
        hasCurrentImage={!!avatarUrl}
        title="Profile picture"
      />
      <ConfirmModal
        isOpen={disconnectModalOpen}
        onClose={() => setDisconnectModalOpen(false)}
        icon={Bluetooth}
        title="Disconnect device"
        body="Once you disconnect, this device will no longer send data to your account. You can reconnect anytime."
        confirmLabel="Disconnect"
        confirmVariant="destructive"
        onConfirm={handleDisconnect}
      />
    </View>
  );
}

// Critical for Android: ImageBackground's inner <Image> needs explicit
// width/height in `imageStyle`, otherwise it measures to 0×0 and renders nothing.
const bgStyles = StyleSheet.create({
  image: { width: '100%', height: '100%' },
});
