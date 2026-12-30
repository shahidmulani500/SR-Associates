import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-md bg-navy text-paper px-3.5 py-2 text-xs font-semibold shadow-instrument border border-peg"
    >
      <WifiOff className="w-3.5 h-3.5 text-peg" />
      <span>Offline mode — showing cached app shell</span>
    </div>
  );
};
