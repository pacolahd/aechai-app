import { useState } from 'react';
import { View, Keyboard } from 'react-native';
import Toast from 'react-native-toast-message';

import { TextInput } from '@/components/ui/TextInput';
import { Button } from '@/components/ui/Button';
import { AppBottomSheet } from '@/components/ui/AppBottomSheet';
import { useGuardians } from '@/hooks/useGuardians';

interface AddGuardianSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AddGuardianSheet({ isOpen, onClose }: AddGuardianSheetProps) {
  const { addGuardian } = useGuardians();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  // Reset fields whenever the sheet opens
  if (isOpen && (name === '' && phone === '')) {
    // no-op — initial state already empty
  }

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
    setName('');
    setPhone('');
    onClose();
  };

  const handleClose = () => {
    setName('');
    setPhone('');
    onClose();
  };

  return (
    <AppBottomSheet
      isOpen={isOpen}
      onClose={handleClose}
      title="Add Guardian"
      keyboardBehavior="interactive"
    >
      <View className="gap-[12px] mb-[24px]">
        <TextInput
          placeholder="Guardian's name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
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
    </AppBottomSheet>
  );
}
