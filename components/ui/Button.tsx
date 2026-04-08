import { Pressable, Text, ActivityIndicator } from 'react-native';

type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'cancel' | 'ghost';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
}

// All button variants use rounded-[18px] to match the carousel buttons.

const containerClasses: Record<ButtonVariant, string> = {
  primary: 'bg-btn-primary rounded-[18px] px-[10px] py-[16px]',
  secondary: 'bg-btn-secondary border border-white rounded-[18px] px-[10px] py-[14px]',
  destructive: 'bg-btn-destructive rounded-[18px] px-[10px] py-[16px]',
  cancel: 'bg-btn-secondary border border-white rounded-[18px] px-[10px] py-[14px]',
  ghost: 'rounded-[18px] px-[10px] py-[14px]',
};

const textClasses: Record<ButtonVariant, string> = {
  primary: 'text-btn-primary-text font-inter-semibold text-[16px] leading-[22px] tracking-[-0.18px]',
  secondary: 'text-white font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px]',
  destructive: 'text-foreground font-inter-semibold text-[16px] leading-[22px] tracking-[-0.18px]',
  cancel: 'text-white font-inter-semibold text-[16px] leading-[22px] tracking-[-0.18px]',
  ghost: 'text-foreground-muted font-inter-semibold text-[14px] leading-[20px] tracking-[-0.16px]',
};

const loaderColors: Record<ButtonVariant, string> = {
  primary: '#252B37',
  secondary: '#FFFFFF',
  destructive: '#FDFDFD',
  cancel: '#FFFFFF',
  ghost: '#A4A7AE',
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = false,
  className = '',
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      className={`items-center justify-center ${containerClasses[variant]} ${fullWidth ? 'w-full' : 'w-[236px]'} ${isDisabled ? 'opacity-60' : ''} ${className}`}
    >
      {loading ? (
        <ActivityIndicator size="small" color={loaderColors[variant]} />
      ) : (
        <Text className={textClasses[variant]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}
