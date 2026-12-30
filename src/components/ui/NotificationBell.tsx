import React, { useEffect, useRef, useState } from 'react';
import { Bell, Check, Trash2, FileText, Calendar, Briefcase, ClipboardList, Receipt, Info, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../contexts/AppContext';
import type { NotificationType } from '../../types/platform';

const TYPE_ICON: Record<NotificationType, React.ReactNode> = {
  request: <ClipboardList className="w-4 h-4 text-peg" />,
  quotation: <Receipt className="w-4 h-4 text-contour" />,
  schedule: <Calendar className="w-4 h-4 text-navy" />,
  project: <Briefcase className="w-4 h-4 text-contour" />,
  document: <FileText className="w-4 h-4 text-navy" />,
  system: <Info className="w-4 h-4 text-peg" />,
};

export const NotificationBell: React.FC = () => {
  const {
    user,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
  } = useApp();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  if (!user) return null;

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        aria-label={`Notifications (${unreadCount} unread)`}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-gridline bg-paper-pure text-navy hover:border-peg transition-colors"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-peg px-1 text-[10px] font-bold text-white tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="fixed inset-x-3 top-16 sm:inset-x-auto sm:absolute sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-96 rounded-xl border border-gridline bg-paper-pure shadow-instrument z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gridline bg-paper">
            <div>
              <h3 className="font-display text-sm font-bold text-navy">Notifications</h3>
              <span className="text-[11px] font-semibold text-ink-muted tabular-nums">
                {unreadCount} unread
              </span>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllNotificationsRead()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-contour hover:underline"
              >
                <CheckCheck className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gridline">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-ink-muted">
                No notifications yet. Updates about your requests, quotations, and site visits will appear here.
              </p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3.5 flex gap-3 items-start transition-colors ${
                    n.read ? 'bg-paper-pure' : 'bg-peg-pale/40'
                  }`}
                >
                  <div className="mt-0.5 shrink-0">{TYPE_ICON[n.type]}</div>
                  <button
                    type="button"
                    className="flex-1 text-left"
                    onClick={() => {
                      if (!n.read) void markNotificationRead(n.id);
                      if (n.link) {
                        navigate(n.link);
                        setOpen(false);
                      }
                    }}
                  >
                    <p className="text-xs font-bold text-navy">{n.title}</p>
                    <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">{n.message}</p>
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    {!n.read && (
                      <button
                        type="button"
                        title="Mark read"
                        onClick={() => void markNotificationRead(n.id)}
                        className="p-1 text-contour hover:bg-contour-pale rounded"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Delete notification"
                      onClick={() => void deleteNotification(n.id)}
                      className="p-1 text-ink-subtle hover:text-peg rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
