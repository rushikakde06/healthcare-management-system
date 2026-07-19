import React, { useState, useEffect, useRef } from 'react';
import { Bell, RefreshCw, Clock, Calendar, CheckCircle2, AlertCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { PatientNotification } from '@/hooks/usePatientNotifications';

interface PatientNotificationsProps {
  unreadCount: number;
  notifications: PatientNotification[];
  isLoading: boolean;
  refreshNotifications: () => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const PatientNotifications: React.FC<PatientNotificationsProps> = ({
  unreadCount,
  notifications,
  isLoading,
  refreshNotifications,
  markAllAsRead,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const unreadNotifications = notifications.filter(n => !n.is_read);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const cleanMessage = (msg?: string) => {
    if (!msg) return '';
    return msg.replace(/Join here:\s*https?:\/\/[^"]+/g, '').trim();
  };

  const parseDateSafe = (iso?: string) => {
    if (!iso) return new Date();
    const d = new Date(iso);
    if (!isNaN(d.getTime())) return d;
    return new Date(iso.replace(' ', 'T'));
  };

  const getIcon = (type?: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="text-emerald-500" size={14} />;
      case 'warning':
        return <AlertCircle className="text-orange-500" size={14} />;
      case 'info':
        return <Calendar className="text-blue-500" size={14} />;
      default:
        return <Bell className="text-slate-500" size={14} />;
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2.5 text-gray-500 hover:bg-gray-100 rounded-full transition-all focus:outline-none ${
          isOpen ? 'bg-gray-100 text-[#22C55E]' : ''
        }`}
        aria-label="Notifications"
      >
        <Bell size={22} className={unreadCount > 0 ? 'text-[#22C55E]' : 'text-gray-400'} />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 inline-flex items-center justify-center w-4 h-4 text-[9px] font-black text-white bg-red-500 rounded-full border-2 border-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 md:w-96 bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden z-50 animate-in fade-in slide-in-from-top-3 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-50 bg-slate-50/50">
            <div>
              <h4 className="font-bold text-gray-800 text-sm">Notifications</h4>
              <p className="text-[10px] text-gray-400 font-semibold mt-0.5">
                {unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await markAllAsRead();
                  }}
                  className="text-[10px] font-bold text-[#22C55E] hover:text-[#16a34a] transition-colors bg-white border border-[#22C55E]/20 px-2.5 py-1 rounded-full shadow-sm"
                >
                  Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => refreshNotifications()}
                className="p-1 hover:bg-white rounded-full border border-transparent hover:border-gray-100 text-gray-400 hover:text-gray-600 transition-all"
              >
                <RefreshCw size={12} className={isLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-[320px] overflow-y-auto custom-scrollbar divide-y divide-gray-50">
            {isLoading && unreadNotifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400 font-semibold">
                <RefreshCw size={18} className="animate-spin mx-auto mb-2 text-[#22C55E]" />
                Loading notifications...
              </div>
            ) : unreadNotifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-gray-400 font-semibold">
                No new notifications.
              </div>
            ) : (
              unreadNotifications.map((notification) => (
                <div
                  key={notification.id}
                  className="p-4 flex gap-3 transition-colors bg-[#22C55E]/5 hover:bg-[#22C55E]/10"
                >
                  <div className="flex-shrink-0 mt-0.5 w-7 h-7 rounded-xl bg-white border border-gray-50 flex items-center justify-center shadow-sm">
                    {getIcon(notification.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-gray-800 truncate">
                        {notification.title || notification.type?.replace(/_/g, ' ') || 'Notification'}
                      </p>
                      {!notification.is_read && (
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500 shrink-0 mt-1.5" />
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 mt-1 leading-normal break-words">
                      {cleanMessage(notification.message)}
                    </p>
                    <div className="mt-2 flex items-center gap-1.5 text-[9px] text-gray-400 font-bold">
                      <Clock size={8} />
                      {format(
                        parseDateSafe(notification.created_at || notification.scheduled_at),
                        'MMM dd, hh:mm a'
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="bg-slate-50 p-3 text-center border-t border-gray-50">
            <button
              onClick={() => {
                setIsOpen(false);
                navigate('/portal');
              }}
              className="text-[11px] font-black text-[#22C55E] hover:text-[#16a34a] transition-all uppercase tracking-wider"
            >
              View All Notifications
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientNotifications;
