import { useRef, useState, useCallback, useEffect } from 'react';
import {
  View,
  TextInput,
  Pressable,
} from 'react-native';

interface OTPInputProps {
  length?: number;
  onComplete: (code: string) => void;
  onCodeChange?: (code: string) => void;
  autoFocus?: boolean;
}

export function OTPInput({
  length = 6,
  onComplete,
  onCodeChange,
  autoFocus = true,
}: OTPInputProps) {
  const [values, setValues] = useState<string[]>(Array(length).fill(''));
  const inputs = useRef<(TextInput | null)[]>([]);

  const updateValues = useCallback((newValues: string[]) => {
    setValues(newValues);
    const code = newValues.join('');
    onCodeChange?.(code);
    if (code.length === length && !newValues.includes('')) {
      onComplete(code);
    }
  }, [length, onComplete, onCodeChange]);

  const handleChange = useCallback((text: string, index: number) => {
    // Handle paste of full code
    if (text.length >= length) {
      const digits = text.replace(/\D/g, '').split('').slice(0, length);
      if (digits.length === length) {
        updateValues(digits);
        inputs.current[length - 1]?.focus();
        return;
      }
    }

    const digit = text.replace(/\D/g, '').slice(-1);
    const newValues = [...values];
    newValues[index] = digit;
    updateValues(newValues);

    if (digit && index < length - 1) {
      inputs.current[index + 1]?.focus();
    }
  }, [values, length, updateValues]);

  const handleKeyPress = useCallback((key: string, index: number) => {
    if (key === 'Backspace') {
      if (values[index]) {
        const newValues = [...values];
        newValues[index] = '';
        updateValues(newValues);
      } else if (index > 0) {
        const newValues = [...values];
        newValues[index - 1] = '';
        updateValues(newValues);
        inputs.current[index - 1]?.focus();
      }
    }
  }, [values, updateValues]);

  const getBorderRadius = (index: number) => {
    if (index === 0) return 'rounded-l-[8px]';
    if (index === length - 1) return 'rounded-r-[8px]';
    return '';
  };

  // Expose a reset method via clearing values
  useEffect(() => {
    // Reset on mount
    return () => setValues(Array(length).fill(''));
  }, [length]);

  return (
    <View className="flex-row items-center justify-center">
      {values.map((value, index) => (
        <Pressable
          key={index}
          onPress={() => inputs.current[index]?.focus()}
        >
          <TextInput
            ref={(ref) => {
              inputs.current[index] = ref;
            }}
            value={value}
            onChangeText={(text) => handleChange(text, index)}
            onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, index)}
            keyboardType="number-pad"
            maxLength={index === 0 ? length : 1}
            selectTextOnFocus
            autoFocus={autoFocus && index === 0}
            className={`w-[44px] h-[52px] border-[0.5px] border-gray-500 text-center font-inter-medium text-[20px] text-foreground ${getBorderRadius(index)}`}
            style={{ paddingVertical: 0 }}
            selectionColor="#C7CEA1"
          />
        </Pressable>
      ))}
    </View>
  );
}
