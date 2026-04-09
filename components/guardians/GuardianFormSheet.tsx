import { useEffect, useState } from 'react';
import { View, Text, Pressable, Keyboard, Alert, InputAccessoryView, Platform } from 'react-native';
import { UserPlus } from 'lucide-react-native';
import * as Contacts from 'expo-contacts';
import Toast from 'react-native-toast-message';

import { TextInput } from '@/components/ui/TextInput';
import { Button } from '@/components/ui/Button';
import { AppBottomSheet } from '@/components/ui/AppBottomSheet';
import { Avatar } from '@/components/ui/Avatar';
import { ImageCaptureModal } from '@/components/capture/ImageCaptureModal';
import { useGuardians, type Guardian } from '@/hooks/useGuardians';
import { useAuthStore } from '@/stores/auth.store';
import {
  uploadAvatar,
  deleteAvatar,
  guardianAvatarPath,
  pathFromAvatarUrl,
} from '@/lib/avatars';
import { formatGhanaPhone, isLikelyNonGhanaPhone } from '@/lib/guardianPhone';

// A single nativeID we reference from both the name + phone inputs so iOS
// shows one Done toolbar above whichever keyboard is open. We need this
// specifically for the phone-pad — iOS's numeric keyboards have NO return key
// at all, so there's no other way to dismiss them from the keyboard itself.
// On Android the prop is ignored; both keyboards use the standard return key
// via returnKeyType="done" instead.
const DONE_ACCESSORY_ID = 'guardian-form-done';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /** When set, the sheet opens in EDIT mode prefilled with this guardian. */
  guardian?: Guardian | null;
  /** Called after a successful delete (so the parent can clear its selection). */
  onDeleted?: () => void;
}

/**
 * Unified add/edit guardian form. Modes:
 *
 *   - **add**  (no `guardian` prop): blank form, "Pick from Contacts" button
 *     at the top, "Add guardian" CTA at the bottom.
 *   - **edit** (`guardian` provided): prefilled form, no contact picker, with
 *     a "Save changes" CTA AND a destructive "Delete guardian" row.
 *
 * Both modes share:
 *   - Tappable circular avatar at the top (camera/gallery/remove sheet).
 *   - Phone normalization to E.164 (`+233…`) via `formatGhanaPhone`.
 *
 * Avatar handling has two distinct phases:
 *   1. The user picks an image — we hold its LOCAL URI in `localAvatarUri`
 *      and render it optimistically. Nothing is uploaded yet.
 *   2. On submit, we upload the local URI to Supabase Storage at the
 *      guardian's deterministic path, then write the resulting public URL
 *      onto the guardians row in the same DB call as the rest of the form.
 *
 * For ADD mode, the upload happens AFTER the row is inserted because the
 * storage path includes the new guardian's id (we don't have it until insert).
 * For EDIT mode, we upload first (we already have the id), then patch the row.
 */
export function GuardianFormSheet({ isOpen, onClose, guardian, onDeleted }: Props) {
  const user = useAuthStore((s) => s.user);
  const { addGuardian, updateGuardian, removeGuardian } = useGuardians();
  const isEdit = !!guardian;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  // The currently displayed avatar — either a remote URL (already on the row)
  // or a local file:// URI from the picker that we'll upload on submit.
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  // Local URI staged for upload. null means "don't upload anything new".
  const [localAvatarUri, setLocalAvatarUri] = useState<string | null>(null);
  // Sentinel: user explicitly removed the existing avatar — clear column on save.
  const [clearAvatar, setClearAvatar] = useState(false);
  // Independent loading states so the Save and Delete buttons each show their
  // own spinner. Sharing one `submitting` flag made the Save button spin
  // during a delete, which read like Save was the action firing.
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [avatarSheetOpen, setAvatarSheetOpen] = useState(false);

  // Sync sheet state to the incoming guardian (or reset for add mode) every
  // time the sheet opens. We key off `isOpen` so a stale form from a previous
  // edit doesn't bleed into the next open.
  useEffect(() => {
    if (!isOpen) return;
    if (guardian) {
      setName(guardian.name);
      setPhone(guardian.phone_number);
      setAvatarPreview(guardian.avatar_url);
      setLocalAvatarUri(null);
      setClearAvatar(false);
    } else {
      setName('');
      setPhone('');
      setAvatarPreview(null);
      setLocalAvatarUri(null);
      setClearAvatar(false);
    }
  }, [isOpen, guardian]);

  const handleClose = () => {
    onClose();
  };

  const handlePickedAvatar = (uri: string) => {
    setLocalAvatarUri(uri);
    setAvatarPreview(uri);
    setClearAvatar(false);
  };

  const handleRemoveAvatar = () => {
    setLocalAvatarUri(null);
    setAvatarPreview(null);
    setClearAvatar(true);
  };

  const handlePickFromContacts = async () => {
    const perm = await Contacts.requestPermissionsAsync();
    if (perm.status !== 'granted') {
      Toast.show({
        type: 'error',
        text1: 'Contacts access denied',
        text2: 'Enable Contacts in Settings to import a guardian.',
      });
      return;
    }
    try {
      const picked = await Contacts.presentContactPickerAsync();
      if (!picked) return; // user cancelled

      // The picker doesn't reliably populate every field — on iOS it omits
      // `image` for performance unless you explicitly request it, and on
      // Android the shape varies between OEMs. Re-fetch the full contact by
      // id with the exact fields we care about so the image is always there
      // when it should be.
      const contact =
        (await Contacts.getContactByIdAsync(picked.id, [
          Contacts.Fields.Name,
          Contacts.Fields.FirstName,
          Contacts.Fields.LastName,
          Contacts.Fields.PhoneNumbers,
          Contacts.Fields.Image,
          Contacts.Fields.ImageAvailable,
        ])) ?? picked;

      // Build a name from whatever fields are present. Some Android contacts
      // omit `name` and only have first/last.
      const composedName =
        contact.name?.trim() ||
        [contact.firstName, contact.lastName].filter(Boolean).join(' ').trim();

      // ─── Phone validation FIRST, prefill SECOND ───────────────────────────
      // We never want to commit a name/photo from a contact whose number we
      // can't use — that would just stage a half-imported guardian the user
      // would later have to clean up manually.
      //
      // We try every phone number on the contact (primary first, then the
      // rest) and use the first one that normalizes to a valid Ghana mobile.
      // If none of them normalize, we abort the whole import with a clear
      // toast that distinguishes "all foreign" from "all unrecognized".
      const numbers = contact.phoneNumbers ?? [];
      const candidates = [
        ...numbers.filter((p) => p.isPrimary && p.number),
        ...numbers.filter((p) => !p.isPrimary && p.number),
      ]
        .map((p) => p.number!)
        .filter(Boolean);

      if (candidates.length === 0) {
        Toast.show({
          type: 'error',
          text1: 'No phone number',
          text2: `${composedName || 'This contact'} doesn't have a phone number on file.`,
        });
        return;
      }

      let normalizedPhone: string | null = null;
      let everyCandidateLooksForeign = true;
      for (const num of candidates) {
        const result = formatGhanaPhone(num);
        if (result) {
          normalizedPhone = result;
          break;
        }
        // Track whether ALL the failing candidates look foreign vs ambiguous,
        // so we can pick the more specific error message below.
        if (!isLikelyNonGhanaPhone(num)) everyCandidateLooksForeign = false;
      }

      if (!normalizedPhone) {
        // Bump visibilityTime above the ~4s default — these messages are
        // multi-line and explain *why* the contact was rejected, so the
        // user needs more time to read them than a quick success toast.
        if (everyCandidateLooksForeign) {
          Toast.show({
            type: 'error',
            text1: 'Only Ghana numbers are supported',
            text2: `${composedName || 'This contact'} doesn't have a Ghana number on file.`,
            visibilityTime: 6000,
          });
        } else {
          Toast.show({
            type: 'error',
            text1: "Can't use that contact",
            text2: "Their number isn't a valid Ghana mobile number. Pick another contact or type one manually.",
            visibilityTime: 6000,
          });
        }
        return;
      }

      // ─── Commit prefills ─────────────────────────────────────────────────
      // Phone is valid — only now do we touch state. This way a failed
      // validation never leaves the form half-populated with stale data.
      if (composedName) setName(composedName);
      setPhone(normalizedPhone);

      // Contact image — flows through the same upload pipeline as
      // camera/gallery picks. We don't gate on `imageAvailable` because some
      // platforms leave it undefined while still populating `image.uri`.
      //
      // iOS quirk: expo-contacts returns the image URI as a BARE absolute
      // path (e.g. `/var/mobile/.../Data.png`) rather than `file:///...`.
      // Without the `file://` scheme, RN's image loader prints a noisy
      // "RCTBlobManager and RCTDataRequestHandler reported equal priority"
      // warning every time the image is rendered, because both URL request
      // handlers claim the unscheme'd path. Normalizing once here makes the
      // warning go away and routes the load unambiguously through the file
      // handler. Camera/gallery URIs already include the scheme, so this
      // is a no-op for those.
      const rawImageUri = contact.image?.uri;
      if (rawImageUri) {
        const imageUri = rawImageUri.startsWith('/') ? `file://${rawImageUri}` : rawImageUri;
        setLocalAvatarUri(imageUri);
        setAvatarPreview(imageUri);
        setClearAvatar(false);
      }
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Could not open contacts',
        text2: error?.message ?? 'Please try again',
      });
    }
  };

  const handleSubmit = async () => {
    Keyboard.dismiss();
    if (!user) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      Toast.show({ type: 'error', text1: 'Name is required' });
      return;
    }
    if (!phone.trim()) {
      Toast.show({ type: 'error', text1: 'Phone number is required' });
      return;
    }
    const formattedPhone = formatGhanaPhone(phone);
    if (!formattedPhone) {
      // Distinguish between a non-Ghana international number and a malformed
      // Ghana number — the user needs different actions in each case (pick
      // a different contact vs fix the digits).
      if (isLikelyNonGhanaPhone(phone)) {
        Toast.show({
          type: 'error',
          text1: 'Only Ghana numbers are supported',
          text2: 'Guardians must have a Ghana phone number to receive SMS alerts.',
        });
      } else {
        Toast.show({
          type: 'error',
          text1: 'Invalid phone number',
          text2: 'Enter a valid Ghana number (e.g., 024 123 4567)',
        });
      }
      return;
    }

    setSaving(true);
    try {
      if (isEdit && guardian) {
        // EDIT path: we already have the guardian id, so we can upload first
        // and patch the row in one shot.
        let avatarPatch: string | null | undefined; // undefined = don't touch
        if (localAvatarUri) {
          try {
            avatarPatch = await uploadAvatar(
              localAvatarUri,
              guardianAvatarPath(user.id, guardian.id),
            );
          } catch (e: any) {
            Toast.show({
              type: 'error',
              text1: 'Photo upload failed',
              text2: e?.message ?? 'Saving without the new photo',
            });
            avatarPatch = undefined;
          }
        } else if (clearAvatar) {
          avatarPatch = null;
          // Best-effort cleanup of the old file. We do this in the background
          // — its success doesn't gate the row update.
          const oldPath =
            pathFromAvatarUrl(guardian.avatar_url) ??
            guardianAvatarPath(user.id, guardian.id);
          deleteAvatar(oldPath);
        }
        await updateGuardian.mutateAsync({
          id: guardian.id,
          name: trimmedName,
          phoneNumber: formattedPhone,
          avatarUrl: avatarPatch,
        });
      } else {
        // ADD path: insert the row first to get the id, then upload+patch the
        // avatar if there is one. We deliberately don't roll back the insert if
        // the upload fails — the guardian is still useful without a photo, and
        // the user can re-pick from the edit sheet.
        const created = await addGuardian.mutateAsync({
          name: trimmedName,
          phoneNumber: formattedPhone,
        });
        if (localAvatarUri && created) {
          try {
            const url = await uploadAvatar(
              localAvatarUri,
              guardianAvatarPath(user.id, created.id),
            );
            await updateGuardian.mutateAsync({
              id: created.id,
              name: trimmedName,
              phoneNumber: formattedPhone,
              avatarUrl: url,
            });
          } catch (e: any) {
            Toast.show({
              type: 'error',
              text1: 'Photo upload failed',
              text2: 'Guardian saved without the photo. You can add it later.',
            });
          }
        }
      }
      onClose();
    } catch {
      // mutations already toast their own errors
    } finally {
      setSaving(false);
    }
  };

  // We use a native Alert (rather than another bottom sheet) for delete
  // confirmation because stacking a second AppBottomSheet on top of this one
  // fights gorhom's portal stacking and tends to leak the lower sheet's
  // backdrop on Android. A platform Alert presents cleanly above the sheet.
  const handleDelete = () => {
    if (!guardian || !user) return;
    Alert.alert(
      `Remove ${guardian.name}?`,
      'This person will no longer be notified during emergencies.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await removeGuardian.mutateAsync(guardian.id);
              const oldPath =
                pathFromAvatarUrl(guardian.avatar_url) ??
                guardianAvatarPath(user.id, guardian.id);
              await deleteAvatar(oldPath);
              onDeleted?.();
              onClose();
            } catch {
              /* mutation toasts on error */
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  };

  return (
    <>
      <AppBottomSheet
        isOpen={isOpen}
        onClose={handleClose}
        title={isEdit ? 'Edit guardian' : 'Add guardian'}
        keyboardBehavior="interactive"
      >
        {/* Avatar (tappable) */}
        <View className="items-center mb-[16px]">
          <Avatar
            uri={avatarPreview}
            size={80}
            editable
            onPress={() => setAvatarSheetOpen(true)}
          />
        </View>

        {/* Pick from contacts — only in add mode. In edit mode the user is
            already past the "import a person" step, so this would just be
            confusing. */}
        {!isEdit ? (
          <Pressable
            onPress={handlePickFromContacts}
            className="flex-row items-center justify-center gap-[8px] rounded-[14px] mb-[16px] py-[12px]"
            style={{
              backgroundColor: 'rgba(199, 206, 161, 0.12)',
              borderWidth: 0.5,
              borderColor: '#C7CEA1',
            }}
          >
            <UserPlus size={18} color="#C7CEA1" />
            <Text className="font-inter-medium text-[14px] tracking-[-0.16px] text-btn-primary">
              Pick from Contacts
            </Text>
          </Pressable>
        ) : null}

        <View className="gap-[12px] mb-[20px]">
          <TextInput
            insideBottomSheet
            placeholder="Guardian's name"
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            returnKeyType="done"
            onSubmitEditing={() => Keyboard.dismiss()}
            inputAccessoryViewID={Platform.OS === 'ios' ? DONE_ACCESSORY_ID : undefined}
          />
          <TextInput
            insideBottomSheet
            placeholder="Phone number"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            returnKeyType="done"
            onSubmitEditing={() => Keyboard.dismiss()}
            inputAccessoryViewID={Platform.OS === 'ios' ? DONE_ACCESSORY_ID : undefined}
          />
        </View>

        {/* iOS Done toolbar shown above the keyboard. InputAccessoryView is a
            platform view that renders at the system layer (not in-tree) so
            placement inside BottomSheetView is fine — iOS composites it above
            whatever keyboard is active. Android ignores the prop, so we only
            render the accessory on iOS. */}
        {Platform.OS === 'ios' ? (
          <InputAccessoryView nativeID={DONE_ACCESSORY_ID}>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'flex-end',
                backgroundColor: '#1A1A1A',
                borderTopWidth: 0.5,
                borderTopColor: 'rgba(255,255,255,0.15)',
                paddingVertical: 6,
                paddingHorizontal: 12,
              }}
            >
              <Pressable
                onPress={() => Keyboard.dismiss()}
                hitSlop={8}
                style={{ paddingHorizontal: 12, paddingVertical: 6 }}
              >
                <Text className="font-inter-semibold text-[15px] tracking-[-0.16px] text-btn-primary">
                  Done
                </Text>
              </Pressable>
            </View>
          </InputAccessoryView>
        ) : null}

        {/* Buttons.
            - Add mode: a single full-width "Add guardian" CTA.
            - Edit mode: Delete + Save as a horizontal pair, each with its
              OWN loading state. Sharing a single `submitting` flag made the
              Save button spin while a delete was in flight, which read like
              the Save action was firing. Each button is also disabled while
              the OTHER one is busy so the user can't kick off both at once. */}
        {isEdit ? (
          <View className="flex-row gap-[8px]">
            <View className="flex-1">
              <Button
                title="Delete"
                variant="destructive"
                onPress={handleDelete}
                loading={deleting}
                disabled={saving}
                fullWidth
              />
            </View>
            <View className="flex-1">
              <Button
                title="Save changes"
                onPress={handleSubmit}
                loading={saving}
                disabled={deleting}
                fullWidth
              />
            </View>
          </View>
        ) : (
          <View className="items-center">
            <Button
              title="Add guardian"
              onPress={handleSubmit}
              loading={saving}
            />
          </View>
        )}
      </AppBottomSheet>

      <ImageCaptureModal
        visible={avatarSheetOpen}
        onClose={() => setAvatarSheetOpen(false)}
        onResult={handlePickedAvatar}
        onRemove={avatarPreview ? handleRemoveAvatar : undefined}
        hasCurrentImage={!!avatarPreview}
        title="Guardian photo"
      />
    </>
  );
}
