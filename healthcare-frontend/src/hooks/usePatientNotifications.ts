import { useCallback, useEffect, useState } from "react";
import apiClient from "@/lib/apiClient";

export interface PatientNotification {
  id: number | string;
  type?: string;
  title?: string;
  message: string;
  meeting_link?: string;
  scheduled_at?: string;
  is_read?: boolean;
  created_at?: string;
}

export const usePatientNotifications = () => {
  const [notifications, setNotifications] = useState<PatientNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchNotifications = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiClient.get("/notifications/my");
      const data = response.data || {};
      const rawNotifications = Array.isArray(data.notifications)
        ? data.notifications
        : Array.isArray(data.data)
        ? data.data
        : [];

      const sortedNotifications = [...rawNotifications].sort((a, b) => {
        const aDate = a?.created_at || a?.scheduled_at || '';
        const bDate = b?.created_at || b?.scheduled_at || '';
        const aTime = aDate ? new Date(aDate).getTime() : 0;
        const bTime = bDate ? new Date(bDate).getTime() : 0;
        return bTime - aTime;
      });

      setNotifications(sortedNotifications);

      const unread = typeof data.unread === "number"
        ? data.unread
        : sortedNotifications.filter((notification) => notification.is_read === false).length;

      setUnreadCount(unread);
    } catch (err) {
      console.error("Failed to fetch notifications", err);
      setError("Unable to load notifications. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const markAllAsRead = async () => {
    try {
      await apiClient.put("/notifications/read-all");
      setNotifications((prev) =>
        prev.map((notification) => ({ ...notification, is_read: true }))
      );
      setUnreadCount(0);
    } catch (err) {
      console.error("Failed to mark all notifications as read", err);
    }
  };

  const deleteNotification = async (id: number | string) => {
    try {
      await apiClient.delete(`/notifications/${id}`);
      const removed = notifications.find((n) => n.id === id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      if (removed && !removed.is_read) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error("Failed to delete notification", err);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = window.setInterval(fetchNotifications, 60000);
    return () => window.clearInterval(interval);
  }, [fetchNotifications]);

  return {
    notifications,
    unreadCount,
    isLoading,
    error,
    refreshNotifications: fetchNotifications,
    markAllAsRead,
    deleteNotification,
  };
};
