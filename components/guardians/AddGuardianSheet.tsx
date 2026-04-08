import { useState, useCallback, useRef, useEffect } from 'react';
import { View, Text, Keyboard, Pressable } from 'react-native';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import Toast from 'react-native-toast-message';

import { TextInput } from '@/components/ui/TextInput';
import { Button } from '@/components/ui/Button';
import { useGuardians } from '@/hooks/useGuardians';

interface AddGuardianSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AddGuardianSheet({ isOpen, onClose }: AddGuardianSheetProps) {
  const sheetRef = useRef<BottomSheet>(null);
  const { addGuardian } = useGuardians();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName('');
      setPhone('');
      sheetRef.current?.expand();
    } else {
      sheetRef.current?.close();
    }
  }, [isOpen]);

  const handleSheetChange = useCallback(
    (index: number) => {
      if (index === -1) onClose();
    },
    [onClose],
  );

  const formatGhanaPhone = (raw: string): string | null => {
    const digits = raw.replace(/\D/g, '');
    // +233XXXXXXXXX (already international, 12 digits)
    if (digits.startsWith('233') && digits.length === 12) return `+${digits}`;
    // 2330XXXXXXXXX (international with extra 0, 13 digits — strip the 0)
    if (digits.startsWith('2330') && digits.length === 13) return `+233${digits.slice(4)}`;
    // 0XXXXXXXXX (local Ghana format — drop leading 0, add +233)
    if (digits.startsWith('0') && digits.length === 10) return `+233${digits.slice(1)}`;
    // XXXXXXXXX (9 digits, no prefix)
    if (digits.length === 9) return `+233${digits}`;
    return null;
  };

  const handleAdd = async () => {
    Keyboard.dismiss();
    if (!name.trim()) {
      Toast.show({ type: 'error', text1: 'Name is required' });
      return;
    }
    if (!phone.trim()) {
      Toast.show({ type: 'error', text1: 'Phone number is required' });
      return;
    }
    const formatted = formatGhanaPhone(phone);
    if (!formatted) {
      Toast.show({ type: 'error', text1: 'Invalid phone number', text2: 'Enter a valid Ghana number (e.g., 024 123 4567)' });
      return;
    }
    await addGuardian.mutateAsync({ name: name.trim(), phoneNumber: formatted });
    onClose();
  };

  return (
    <BottomSheet
      ref={sheetRef}
      index={-1}
      snapPoints={['55%']}
      onChange={handleSheetChange}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: '#000000' }}
      handleIndicatorStyle={{ backgroundColor: '#414651' }}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
    >
      <BottomSheetView className="flex-1 px-[24px] pb-[24px]">
        <Text className="font-inter-medium text-[16px] text-foreground mb-[24px]">
          Add Guardian
        </Text>

        <Pressable className="flex-1" onPress={Keyboard.dismiss}>
          <View className="gap-[12px] mb-[32px]">
            <TextInput
              placeholder="Guardian's name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoFocus
            />
            <TextInput
              placeholder="Phone number"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
          </View>

          <View className="items-center">
            <Button
              title="Add contact"
              onPress={handleAdd}
              loading={addGuardian.isPending}
            />
          </View>
        </Pressable>
      </BottomSheetView>
    </BottomSheet>
  );
}
