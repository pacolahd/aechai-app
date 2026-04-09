import { AppBottomSheet } from '@/components/ui/AppBottomSheet';
import { SosSetupCard } from './SosSetupCard';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  missingLocation: boolean;
  missingGuardians: boolean;
  onEnableLocation: () => void;
  onAddGuardian: () => void;
}

/**
 * Reactive blocker shown when the user taps the SOS button while prereqs
 * aren't met. Wraps the same `SosSetupCard` content the dashboard already
 * shows inline — same rows, same CTAs — but in a forced-focus bottom sheet
 * so the user can't ignore it the way they might ignore an inline card.
 *
 * Why we duplicate the inline card here instead of just relying on the
 * dashboard one: the inline card is "ambient information" — easy to scroll
 * past, easy to miss when the user is panicking. The sheet is "interruption
 * UX" — it forces a decision before the user can do anything else. Both
 * layers protect against different failure modes (forgetting to set up
 * vs trying to use it without setup).
 */
export function SosNotReadySheet({
  isOpen,
  onClose,
  missingLocation,
  missingGuardians,
  onEnableLocation,
  onAddGuardian,
}: Props) {
  return (
    <AppBottomSheet isOpen={isOpen} onClose={onClose} title="SOS isn't ready yet">
      <SosSetupCard
        variant="bare"
        missingLocation={missingLocation}
        missingGuardians={missingGuardians}
        onEnableLocation={() => {
          onEnableLocation();
          // Don't auto-close — the OS permission prompt opens on top of
          // the sheet and the user comes back here. We re-render based on
          // the readiness state, so the row simply disappears once granted
          // and the user can dismiss the sheet manually if both items get
          // satisfied without a follow-up tap.
        }}
        onAddGuardian={() => {
          // Close BEFORE navigating so the sheet doesn't sit on top of the
          // guardians screen during the navigation animation.
          onClose();
          onAddGuardian();
        }}
      />
    </AppBottomSheet>
  );
}
