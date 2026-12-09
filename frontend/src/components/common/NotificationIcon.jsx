import React from 'react';
import { Bell } from 'lucide-react';

export default function NotificationIcon({ count = 0, onClick, isOpen = false }) {
  const safeCount = Number.isFinite(count) ? count : 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="topbar-glass-button"
      aria-label="Notifications"
      aria-expanded={isOpen}
      title="Notifications"
    >
      <Bell aria-hidden="true" />
      {safeCount > 0 && (
        <span
          className="absolute top-1.5 right-1.5 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#7f84b4]"
          aria-label={`${safeCount} notifications`}
        />
      )}
    </button>
  );
}
