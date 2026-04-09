import { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  Image,
  ActivityIndicator,
  StatusBar,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions, type CameraType, type FlashMode } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import {
  X,
  Image as ImageIcon,
  RotateCcw,
  Crop,
  RotateCw,
  Zap,
  ZapOff,
  Trash2,
} from 'lucide-react-native';
import Toast from 'react-native-toast-message';

// Lazy-require the native cropper so a missing/outdated dev client doesn't
// crash the whole modal. Mirrors Closet Heritage's pattern verbatim.
type CropperModule = {
  openCropperAsync: (opts: {
    imageUri: string;
    shape?: 'rectangle' | 'circle';
    aspectRatio?: number;
    format?: 'jpeg' | 'png';
    compressImageQuality?: number;
    rotationEnabled?: boolean;
    rotationControlEnabled?: boolean;
    cancelButtonText?: string;
    doneButtonText?: string;
  }) => Promise<{ path: string }>;
};
let ExpoImageCropTool: CropperModule | null = null;
try {
  ExpoImageCropTool = require('expo-image-crop-tool').default;
} catch {
  /* native module not present in this dev client */
}

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Called with the URI of the user's chosen + cropped image. */
  onResult: (uri: string) => void;
  /**
   * When provided AND `hasCurrentImage` is true, the modal shows a "Remove
   * photo" link in camera mode. Confirming removes the avatar instead of
   * picking a new one. Use this for editable avatars on profile/guardian
   * screens that already have a value.
   */
  onRemove?: () => void;
  /** Whether the calling screen currently has an image set. */
  hasCurrentImage?: boolean;
  /** Title shown in the camera-mode top bar. */
  title?: string;
}

/**
 * Full-screen image capture experience modeled on Closet Heritage's
 * `app/onboarding/avatar-capture.tsx`. Two visual states driven by
 * `capturedUri`:
 *
 *   - **Camera mode**  (`capturedUri === null`): live preview + bottom bar
 *     with Gallery / Capture / Flip-camera. Top bar has Close + Flash. If
 *     `hasCurrentImage`, a small "Remove photo" pill appears above the bottom
 *     bar.
 *
 *   - **Preview mode** (`capturedUri !== null`): the captured/picked photo
 *     fills the screen. Top-right has Crop + Rotate. Bottom row has Retake +
 *     Use photo. The user can crop/rotate as many times as they want before
 *     confirming.
 *
 * Why a Modal instead of a route:
 *   - It can overlay a bottom sheet (e.g. the GuardianFormSheet) without
 *     unmounting it, so form state isn't lost when the user picks an avatar
 *     mid-edit.
 *   - We keep all picker entry points behaving identically (profile,
 *     edit-profile, guardian add/edit) without needing a global capture-result
 *     store.
 *
 * What we deliberately did NOT mirror from Closet Heritage:
 *   - Backend AI validation + breathing-logo processing overlay (not relevant)
 *   - Gender-specific framing guides (not relevant)
 *   - The do/don't onboarding modal (not relevant)
 */
export function ImageCaptureModal({
  visible,
  onClose,
  onResult,
  onRemove,
  hasCurrentImage = false,
  title = 'Take a photo',
}: Props) {
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);

  const [permission, requestPermission] = useCameraPermissions();
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  // Kept separately so re-crops always start from the original (otherwise
  // each crop progressively bakes in the previous crop's compression).
  const [originalUri, setOriginalUri] = useState<string | null>(null);
  const [cameraFacing, setCameraFacing] = useState<CameraType>('front');
  const [flashMode, setFlashMode] = useState<FlashMode>('off');
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  // Forced-remount key for the CameraView. Incremented whenever we need
  // React to throw away the existing camera instance and mount a fresh
  // one — see handleFlipCamera for the bug we're working around.
  const [cameraKey, setCameraKey] = useState(0);

  // Reset transient state every time the modal opens, so a previous capture
  // doesn't bleed into the next session. We also bump the camera key here
  // so the modal re-presenting always gets a freshly initialized camera —
  // expo-camera on the new RN architecture has a known issue where the
  // CameraView instance can be reused across mounts in a way that leaves
  // it stuck in an uninitialized state, with `onCameraReady` never firing.
  useEffect(() => {
    if (visible) {
      setCapturedUri(null);
      setOriginalUri(null);
      setIsCameraReady(false);
      setCameraKey((k) => k + 1);
    }
  }, [visible]);

  // Auto-request camera permission on first open. We don't gate the modal
  // open on this — the modal renders, and either shows the camera (granted),
  // a denied screen (denied), or a black loading screen (still resolving).
  useEffect(() => {
    if (visible && permission && !permission.granted && permission.canAskAgain) {
      requestPermission();
    }
  }, [visible, permission, requestPermission]);

  const handleCapture = async () => {
    if (!cameraRef.current || isCapturing || !isCameraReady) return;
    setIsCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 1 });
      if (photo?.uri) {
        setCapturedUri(photo.uri);
        setOriginalUri(photo.uri);
      }
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Could not take photo',
        text2: e?.message ?? 'Please try again',
      });
    } finally {
      setIsCapturing(false);
    }
  };

  const handleGallery = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Toast.show({
        type: 'error',
        text1: 'Photo access denied',
        text2: 'Enable Photos in Settings to choose a picture.',
      });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: false,
      quality: 1,
    });
    if (!result.canceled && result.assets?.[0]) {
      setCapturedUri(result.assets[0].uri);
      setOriginalUri(result.assets[0].uri);
    }
  };

  const handleFlipCamera = () => {
    // Force a full remount of the CameraView by changing its `key` prop.
    //
    // The naive approach (just toggling `facing`) hits a known bug in
    // expo-camera 17.x on React Native's new architecture: changing the
    // `facing` prop in place doesn't trigger a fresh init of the
    // underlying AVCaptureSession, so `onCameraReady` is NEVER called
    // again after the first mount. With our capture button gated on
    // `isCameraReady`, this leaves the spinner spinning forever and the
    // shutter unresponsive — exactly the symptom you reported.
    //
    // The documented workaround (expo/expo#31597 and others) is to
    // remount the CameraView entirely. Bumping a key prop on the
    // CameraView causes React to unmount the old instance and mount a
    // fresh one, which goes through the full init cycle and fires
    // onCameraReady normally.
    //
    // Closet Heritage uses the same setIsCameraReady(false) +
    // setCameraFacing pattern WITHOUT the key bump and likely has the
    // same latent bug — they just rarely flip the camera (avatars are
    // typically captured front-facing) so it goes unnoticed.
    setIsCameraReady(false);
    setCameraFacing((c) => (c === 'front' ? 'back' : 'front'));
    setCameraKey((k) => k + 1);
  };

  const handleToggleFlash = () => {
    setFlashMode((f) => (f === 'off' ? 'on' : f === 'on' ? 'auto' : 'off'));
  };

  const handleCrop = async () => {
    if (!capturedUri) return;
    if (!ExpoImageCropTool) {
      Toast.show({
        type: 'info',
        text1: 'Update required',
        text2: 'Rebuild the app to enable cropping.',
      });
      return;
    }
    try {
      const result = await ExpoImageCropTool.openCropperAsync({
        // Always start from the ORIGINAL — re-cropping the cropped image
        // bakes in the previous crop and slowly degrades quality.
        imageUri: originalUri ?? capturedUri,
        shape: 'circle',
        aspectRatio: 1,
        rotationEnabled: true,
        format: 'jpeg',
        compressImageQuality: 0.95,
        doneButtonText: 'Done',
        cancelButtonText: 'Cancel',
      });
      if (result?.path) setCapturedUri(result.path);
    } catch {
      // User cancelled the cropper — leave capturedUri alone.
    }
  };

  const handleRotate = async () => {
    if (!capturedUri || isRotating) return;
    setIsRotating(true);
    try {
      const ctx = ImageManipulator.manipulate(capturedUri);
      ctx.rotate(90);
      const ref = await ctx.renderAsync();
      const result = await ref.saveAsync({ format: SaveFormat.JPEG, compress: 1 });
      setCapturedUri(result.uri);
      // The original also rotates so future crops start from a correctly-
      // oriented base.
      if (originalUri) {
        const oCtx = ImageManipulator.manipulate(originalUri);
        oCtx.rotate(90);
        const oRef = await oCtx.renderAsync();
        const oResult = await oRef.saveAsync({ format: SaveFormat.JPEG, compress: 1 });
        setOriginalUri(oResult.uri);
      }
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Rotation failed',
        text2: e?.message ?? 'Please try again',
      });
    } finally {
      setIsRotating(false);
    }
  };

  const handleRetake = () => {
    setCapturedUri(null);
    setOriginalUri(null);
  };

  const handleConfirm = () => {
    if (!capturedUri) return;
    onResult(capturedUri);
    onClose();
  };

  const handleRemove = () => {
    Alert.alert(
      'Remove photo?',
      'Your current picture will be cleared.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            onRemove?.();
            onClose();
          },
        },
      ],
    );
  };

  const FlashIcon = flashMode === 'off' ? ZapOff : Zap;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <StatusBar barStyle="light-content" />
      <View className="flex-1 bg-black">
        {/* PERMISSION DENIED — terminal state */}
        {permission?.status === 'denied' && !capturedUri ? (
          <View
            className="flex-1 items-center justify-center px-[32px]"
            style={{ paddingTop: insets.top + 24 }}
          >
            <Pressable
              onPress={onClose}
              className="absolute left-[20px] size-[40px] rounded-full bg-white/10 items-center justify-center"
              style={{ top: insets.top + 12 }}
            >
              <X size={22} color="#fff" />
            </Pressable>
            <Text className="font-inter-semibold text-[18px] text-white text-center mb-[8px]">
              Camera access required
            </Text>
            <Text className="font-inter text-[14px] tracking-[-0.16px] text-foreground-muted text-center mb-[24px]">
              Enable camera access in your device settings to take a photo.
              You can still pick one from your gallery.
            </Text>
            <Pressable
              onPress={handleGallery}
              className="flex-row items-center gap-[8px] px-[24px] py-[12px] rounded-[18px]"
              style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
            >
              <ImageIcon size={18} color="#fff" />
              <Text className="font-inter-medium text-[14px] tracking-[-0.16px] text-white">
                Choose from gallery
              </Text>
            </Pressable>
          </View>
        ) : !capturedUri ? (
          // ───────────────────── CAMERA MODE ─────────────────────
          <>
            <CameraView
              // The `key` prop is what makes the flip-camera fix work.
              // Bumping the key in handleFlipCamera (and on every modal
              // (re)open via the visible-effect) forces React to throw
              // away the old CameraView instance and mount a brand new
              // one — which is the only way to reliably re-trigger
              // `onCameraReady` on expo-camera 17 + new RN architecture.
              // See handleFlipCamera for the full bug + workaround context.
              key={cameraKey}
              ref={cameraRef}
              style={{ flex: 1 }}
              facing={cameraFacing}
              flash={flashMode}
              onCameraReady={() => setIsCameraReady(true)}
            />

            {/* Top bar — Close (left), Title (center), Flash (right) */}
            <View
              className="absolute left-0 right-0 flex-row items-center justify-between px-[20px]"
              style={{ top: insets.top + 12 }}
            >
              <Pressable
                onPress={onClose}
                className="size-[40px] rounded-full items-center justify-center"
                style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
              >
                <X size={22} color="#fff" />
              </Pressable>
              <View
                className="px-[12px] py-[6px] rounded-full"
                style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
              >
                <Text className="font-inter-medium text-[13px] text-white">{title}</Text>
              </View>
              <Pressable
                onPress={handleToggleFlash}
                className="size-[40px] rounded-full items-center justify-center"
                style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
              >
                <FlashIcon size={20} color="#fff" />
              </Pressable>
            </View>

            {/* Optional remove pill — only when there's an existing avatar */}
            {hasCurrentImage && onRemove ? (
              <View
                className="absolute left-0 right-0 items-center"
                style={{ bottom: insets.bottom + 160 }}
                pointerEvents="box-none"
              >
                <Pressable
                  onPress={handleRemove}
                  className="flex-row items-center gap-[6px] px-[14px] py-[8px] rounded-full"
                  style={{ backgroundColor: 'rgba(0,0,0,0.6)', borderWidth: 0.5, borderColor: 'rgba(255,255,255,0.2)' }}
                >
                  <Trash2 size={14} color="#F04438" />
                  <Text className="font-inter-medium text-[13px] tracking-[-0.16px] text-btn-destructive">
                    Remove current photo
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* Bottom control bar — Gallery / Capture / Flip */}
            <View
              className="absolute left-0 right-0 pt-[16px]"
              style={{
                bottom: 0,
                paddingBottom: insets.bottom + 20,
                backgroundColor: 'rgba(0,0,0,0.7)',
              }}
            >
              <View className="flex-row items-center justify-between px-[32px]">
                <Pressable
                  onPress={handleGallery}
                  className="size-[56px] rounded-[16px] items-center justify-center"
                  style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
                >
                  <ImageIcon size={26} color="#fff" />
                </Pressable>

                {/* Capture button — outer ring + inner disc, disabled until camera is ready */}
                <Pressable
                  onPress={handleCapture}
                  disabled={isCapturing || !isCameraReady}
                  className="size-[80px] rounded-full items-center justify-center"
                  style={{ opacity: isCameraReady ? 1 : 0.4 }}
                >
                  <View
                    className="size-[80px] rounded-full items-center justify-center"
                    style={{ borderWidth: 4, borderColor: '#fff' }}
                  >
                    {isCapturing || !isCameraReady ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <View className="size-[64px] rounded-full bg-white" />
                    )}
                  </View>
                </Pressable>

                <Pressable
                  onPress={handleFlipCamera}
                  className="size-[56px] rounded-[16px] items-center justify-center"
                  style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
                >
                  <RotateCcw size={26} color="#fff" />
                </Pressable>
              </View>
            </View>
          </>
        ) : (
          // ───────────────────── PREVIEW MODE ─────────────────────
          <>
            <Image
              source={{ uri: capturedUri }}
              style={{ flex: 1 }}
              resizeMode="contain"
            />

            {/* Top bar — Close (left), Crop + Rotate (right) */}
            <View
              className="absolute left-0 right-0 flex-row items-center justify-between px-[20px]"
              style={{ top: insets.top + 12 }}
            >
              <Pressable
                onPress={onClose}
                className="size-[40px] rounded-full items-center justify-center"
                style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
              >
                <X size={22} color="#fff" />
              </Pressable>
              <View className="flex-row gap-[8px]">
                <Pressable
                  onPress={handleRotate}
                  disabled={isRotating}
                  className="size-[40px] rounded-full items-center justify-center"
                  style={{ backgroundColor: 'rgba(0,0,0,0.5)', opacity: isRotating ? 0.5 : 1 }}
                >
                  {isRotating ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <RotateCw size={20} color="#fff" />
                  )}
                </Pressable>
                <Pressable
                  onPress={handleCrop}
                  className="size-[40px] rounded-full items-center justify-center"
                  style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
                >
                  <Crop size={20} color="#fff" />
                </Pressable>
              </View>
            </View>

            {/* Bottom bar — Retake + Use photo */}
            <View
              className="absolute left-0 right-0 pt-[16px]"
              style={{
                bottom: 0,
                paddingBottom: insets.bottom + 20,
                backgroundColor: 'rgba(0,0,0,0.7)',
              }}
            >
              <View className="flex-row items-center justify-center gap-[12px] px-[24px]">
                <Pressable
                  onPress={handleRetake}
                  className="flex-1 h-[52px] rounded-[18px] items-center justify-center"
                  style={{ backgroundColor: 'rgba(255,255,255,0.15)' }}
                >
                  <Text className="font-inter-medium text-[15px] tracking-[-0.16px] text-white">
                    Retake
                  </Text>
                </Pressable>
                <Pressable
                  onPress={handleConfirm}
                  className="flex-1 h-[52px] rounded-[18px] items-center justify-center"
                  style={{ backgroundColor: '#C7CEA1' }}
                >
                  <Text className="font-inter-semibold text-[15px] tracking-[-0.16px] text-btn-primary-text">
                    Use this photo
                  </Text>
                </Pressable>
              </View>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}
