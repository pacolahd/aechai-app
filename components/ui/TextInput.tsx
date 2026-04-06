import { useState } from 'react';
import {
  View,
  TextInput as RNTextInput,
  Pressable,
  TextInputProps as RNTextInputProps,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';

interface TextInputProps extends Omit<RNTextInputProps, 'style'> {
  isPassword?: boolean;
  className?: string;
}

export function TextInput({
  isPassword = false,
  className = '',
  ...props
}: TextInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <View
      className={`bg-surface-secondary rounded-[50px] h-[48px] flex-row items-center px-[14px] ${className}`}
    >
      <RNTextInput
        {...props}
        secureTextEntry={isPassword && !showPassword}
        placeholderTextColor="#A4A7AE"
        className="flex-1 font-inter text-[14px] leading-[20px] tracking-[-0.16px] text-foreground"
      />
      {isPassword && (
        <Pressable
          onPress={() => setShowPassword(!showPassword)}
          hitSlop={8}
        >
          {showPassword ? (
            <EyeOff size={16} color="#A4A7AE" />
          ) : (
            <Eye size={16} color="#A4A7AE" />
          )}
        </Pressable>
      )}
    </View>
  );
}
