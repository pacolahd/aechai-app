import { AppBottomSheet } from '@/components/ui/AppBottomSheet';
import { SosSetupCard } from './SosSetupCard';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  missingPermission: boolean;
  locationServicesOff: boolean;
  missingGuardians: boolean;
  onEnablePermission: () => void;
  onEnableServices: () => void;
  onAddGuardian: () => void;
}

export function SosNotReadySheet({
  isOpen,
  onClose,
  missingPermission,
  locationServicesOff,
  missingGuardians,
  onEnablePermission,
  onEnableServices,
  onAddGuardian,
}: Props) {
  return (
    <AppBottomSheet isOpen={isOpen} onClose={onClose} title="SOS isn't ready yet">
      <SosSetupCard
        variant="bare"
        missingPermission={missingPermission}
        locationServicesOff={locationServicesOff}
        missingGuardians={missingGuardians}
        onEnablePermission={onEnablePermission}
        onEnableServices={onEnableServices}
        onAddGuardian={() => {
          onClose();
          onAddGuardian();
        }}
      />
    </AppBottomSheet>
  );
}
