import { View, Text, Dimensions } from 'react-native';
import type { ToastConfig } from 'react-native-toast-message';

/**
 * Custom dark-themed toast config matching the AeChai app theme.
 * Replaces react-native-toast-message's white default styling.
 *
 * Minimal: colored left border + title/subtitle text. No icons.
 *
 * Usage in _layout.tsx:
 *   <Toast topOffset={60} config={toastConfig} />
 */

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TOAST_HORIZONTAL_MARGIN = 12;
const TOAST_WIDTH = SCREEN_WIDTH - TOAST_HORIZONTAL_MARGIN * 2;

interface ToastContentProps {
  text1?: string;
  text2?: string;
}

function ToastContainer({
  borderColor,
  text1,
  text2,
}: ToastContentProps & {
  borderColor: string;
}) {
  return (
    <View
      className="px-[18px] py-[14px] rounded-[12px] bg-surface-secondary border-l-[3px]"
      style={{
        borderLeftColor: borderColor,
        width: TOAST_WIDTH,
        marginHorizontal: TOAST_HORIZONTAL_MARGIN,
        // Subtle shadow so it lifts off the dark background
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
        elevation: 6,
      }}
    >
      {text1 ? (
        <Text className="font-inter-medium text-[14px] text-foreground">{text1}</Text>
      ) : null}
      {text2 ? (
        <Text className="font-inter text-[12px] text-foreground-muted mt-[2px]">{text2}</Text>
      ) : null}
    </View>
  );
}

export const toastConfig: ToastConfig = {
  success: ({ text1, text2 }) => (
    <ToastContainer borderColor="#22C55E" text1={text1} text2={text2} />
  ),
  error: ({ text1, text2 }) => (
    <ToastContainer borderColor="#F04438" text1={text1} text2={text2} />
  ),
  info: ({ text1, text2 }) => (
    <ToastContainer borderColor="#C7CEA1" text1={text1} text2={text2} />
  ),
  warning: ({ text1, text2 }) => (
    <ToastContainer borderColor="#F6BC2F" text1={text1} text2={text2} />
  ),
};
