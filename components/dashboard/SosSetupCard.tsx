import { View, Text, Pressable } from 'react-native';
import { ShieldAlert, MapPin, MapPinOff, Users, ArrowRight } from 'lucide-react-native';

interface Props {
  /** Permission denied (app not allowed to use location). */
  missingPermission: boolean;
  /** Location services (GPS) turned off at the OS level. */
  locationServicesOff: boolean;
  missingGuardians: boolean;
  onEnablePermission: () => void;
  onEnableServices: () => void;
  onAddGuardian: () => void;
  variant?: 'inline' | 'bare';
}

/**
 * Reusable "Finish setting up SOS" card. Used in two places:
 *
 *   1. Inline on the dashboard, above the SOS button. Variant: `inline`.
 *      Visible whenever the SOS prereqs aren't met. Disappears once the
 *      user satisfies all of them.
 *
 *   2. Inside the SosNotReadySheet, which opens when a user taps the
 *      dimmed SOS button. Variant: `bare` so the sheet's own background
 *      and title are used instead.
 *
 * Both layers show identical row content so the user sees the SAME
 * actionable items wherever they hit them — no learning two different UIs.
 */
export function SosSetupCard({
  missingPermission,
  locationServicesOff,
  missingGuardians,
  onEnablePermission,
  onEnableServices,
  onAddGuardian,
  variant = 'inline',
}: Props) {
  const body = (
    <View className="gap-[16px]">
      {/* Permission and services are separate issues with separate fixes:
          - Permission denied → app settings (toggle the AeChai switch)
          - Services off → system settings (toggle the master GPS switch)
          Both can be true simultaneously. Show both rows if so. */}
      {missingPermission ? (
        <SetupRow
          icon={MapPin}
          title="Allow location access"
          body="AeChai needs permission to share your location with guardians during emergencies."
          ctaLabel="Enable permission"
          onPress={onEnablePermission}
        />
      ) : null}
      {locationServicesOff ? (
        <SetupRow
          icon={MapPinOff}
          title="Turn on location services"
          body="Your phone's GPS is turned off. AeChai needs it to share your position during emergencies."
          ctaLabel="Open location settings"
          onPress={onEnableServices}
        />
      ) : null}
      {missingGuardians ? (
        <SetupRow
          icon={Users}
          title="Add at least one guardian"
          body="Guardians get an SMS with your location when you trigger SOS."
          ctaLabel="Add a guardian"
          onPress={onAddGuardian}
        />
      ) : null}
    </View>
  );

  if (variant === 'bare') return body;

  return (
    // Solid dark surface so the card reads clearly against any underlying
    // dashboard content. We deliberately do NOT use a translucent yellow
    // tint here — earlier iterations used `rgba(246, 188, 47, 0.10)` which
    // disappeared into the dark background image and became unreadable.
    // The yellow is reserved for the accent strip + icons + border, not
    // the body fill.
    <View
      className="rounded-[16px] overflow-hidden"
      style={{
        backgroundColor: '#1A1A1A',
        borderWidth: 1,
        borderColor: 'rgba(246, 188, 47, 0.55)',
        // Bottom shadow so the card visibly lifts off the dashboard bg image
        // on iOS. Android picks this up via elevation below.
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
        elevation: 6,
      }}
    >
      {/* Accent header strip — yellow so the warning state reads at a glance.
          This is the only place we use the tinted yellow background; the body
          stays solid so the row content has high contrast. */}
      <View
        className="flex-row items-center gap-[8px] px-[16px] py-[12px]"
        style={{
          backgroundColor: 'rgba(246, 188, 47, 0.12)',
          borderBottomWidth: 0.5,
          borderBottomColor: 'rgba(246, 188, 47, 0.4)',
        }}
      >
        <ShieldAlert size={18} color="#F6BC2F" />
        <Text className="font-inter-semibold text-[15px] tracking-[-0.16px] text-foreground flex-1">
          Finish setting up SOS
        </Text>
      </View>

      {/* Body — solid surface, full opacity, normal text contrast */}
      <View className="px-[16px] py-[16px] gap-[16px]">
        <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted">
          Your SOS button isn&apos;t ready yet. Complete the steps below so guardians can reach you in an emergency.
        </Text>
        {body}
      </View>
    </View>
  );
}

function SetupRow({
  icon: Icon,
  title,
  body,
  ctaLabel,
  onPress,
}: {
  icon: typeof MapPin;
  title: string;
  body: string;
  ctaLabel: string;
  onPress: () => void;
}) {
  return (
    <View className="gap-[10px]">
      <View className="flex-row items-start gap-[10px]">
        <View
          className="size-[28px] rounded-full items-center justify-center mt-[2px]"
          style={{ backgroundColor: 'rgba(246, 188, 47, 0.15)' }}
        >
          <Icon size={14} color="#F6BC2F" />
        </View>
        <View className="flex-1 gap-[2px]">
          <Text className="font-inter-medium text-[14px] leading-[20px] tracking-[-0.16px] text-foreground">
            {title}
          </Text>
          <Text className="font-inter text-[12px] leading-[16px] tracking-[-0.12px] text-foreground-muted">
            {body}
          </Text>
        </View>
      </View>
      <Pressable
        onPress={onPress}
        className="flex-row items-center justify-center gap-[6px] py-[10px] rounded-[12px]"
        style={{
          backgroundColor: 'rgba(199, 206, 161, 0.15)',
          borderWidth: 0.5,
          borderColor: '#C7CEA1',
        }}
      >
        <Text className="font-inter-semibold text-[13px] tracking-[-0.16px] text-btn-primary">
          {ctaLabel}
        </Text>
        <ArrowRight size={14} color="#C7CEA1" />
      </Pressable>
    </View>
  );
}
