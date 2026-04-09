import { useState } from 'react';
import {
  View,
  TextInput as RNTextInput,
  Pressable,
  TextInputProps as RNTextInputProps,
} from 'react-native';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { Eye, EyeOff } from 'lucide-react-native';

interface TextInputProps extends Omit<RNTextInputProps, 'style'> {
  isPassword?: boolean;
  className?: string;
  /**
   * Set this to `true` when rendering the input inside a gorhom bottom sheet.
   *
   * Why it matters: a plain RN `TextInput` inside a BottomSheetModal doesn't
   * register with gorhom's keyboard manager, so even with
   * `keyboardBehavior="interactive"` the sheet has no clue which field is
   * focused and can't move it above the keyboard. `BottomSheetTextInput` is
   * a drop-in wrapper that hooks the input into the sheet's layout + scroll
   * context so the focused row gets shifted above the keyboard automatically.
   *
   * The prop is opt-in rather than always-on because `BottomSheetTextInput`
   * pulls in sheet context, so rendering it OUTSIDE a bottom sheet (e.g. in a
   * normal screen) errors at runtime.
   */
  insideBottomSheet?: boolean;
}

export function TextInput({
  isPassword = false,
  className = '',
  insideBottomSheet = false,
  ...props
}: TextInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  // Swap the underlying component based on whether we're inside a sheet.
  // The two components share the same prop surface, so the rest of the JSX
  // is identical.
  const InputComponent = insideBottomSheet ? BottomSheetTextInput : RNTextInput;

  return (
    <View
      className={`bg-surface-secondary rounded-[18px] h-[48px] flex-row items-center px-[14px] ${className}`}
    >
      <InputComponent
        {...props}
        secureTextEntry={isPassword && !showPassword}
        placeholderTextColor="#A4A7AE"
        // NOTE: don't set lineHeight here. On iOS, RN's TextInput treats
        // lineHeight as a hard text-box height, which clips descenders
        // (g, j, p, q, y) inside a fixed-height parent. Let the font's
        // natural descent handle vertical metrics.
        className="flex-1 font-inter text-[14px] tracking-[-0.16px] text-foreground"
        style={{ paddingVertical: 0 }}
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
