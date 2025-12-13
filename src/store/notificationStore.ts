import { create } from "zustand";
import { persist } from "zustand/middleware";

interface Notification {
  id: string;
  type: "success" | "error" | "warning" | "info";
  title: string;
  message: string;
  duration?: number;
  isRead: boolean;
  isPersistent?: boolean;
  timestamp: Date;
}

interface NotificationState {
  notifications: Notification[];
  addNotification: (notification: Omit<Notification, "id" | "isRead" | "timestamp">) => void;
  removeNotification: (id: string) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotifications: () => void;
  getUnreadCount: () => number;
}

// Helper to normalize timestamps from localStorage (strings) to Date objects
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const normalizeNotifications = (notifications: any[]): Notification[] => {
  return notifications.map((n) => ({
    ...n,
    timestamp: n.timestamp instanceof Date 
      ? n.timestamp 
      : new Date(n.timestamp || Date.now()),
  }));
};

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      notifications: [],

      addNotification: (notification) => {
        // Check for duplicate notifications (same title and message within last 30 seconds)
        const state = get();
        const now = new Date();
        
        // Normalize timestamps to Date objects for comparison
        const normalizeTimestamp = (ts: Date | string): Date => {
          if (ts instanceof Date) {
            return ts;
          }
          if (typeof ts === "string") {
            return new Date(ts);
          }
          return new Date();
        };
        
        // Ensure all existing notifications have proper Date timestamps
        const normalizedNotifications = normalizeNotifications(state.notifications);
        
        const isDuplicate = normalizedNotifications.some((n) => {
          const notificationTime = normalizeTimestamp(n.timestamp);
          return (
            n.title === notification.title &&
            n.message === notification.message &&
            now.getTime() - notificationTime.getTime() < 30000 // 30 seconds
          );
        });

        if (isDuplicate) {
          return; // Don't add duplicate notification
        }

        const id = Math.random().toString(36).substr(2, 9);
        const newNotification: Notification = {
          ...notification,
          id,
          isRead: false,
          timestamp: new Date(),
        };

        set((state) => ({
          notifications: normalizeNotifications([newNotification, ...state.notifications]),
        }));
      },

      removeNotification: (id) => {
        set((state) => ({
          notifications: normalizeNotifications(
            state.notifications.filter((n) => n.id !== id)
          ),
        }));
      },

      markAsRead: (id) => {
        set((state) => ({
          notifications: normalizeNotifications(
            state.notifications.map((n) =>
              n.id === id ? { ...n, isRead: true } : n
            )
          ),
        }));
      },

      markAllAsRead: () => {
        set((state) => ({
          notifications: normalizeNotifications(
            state.notifications.map((n) => ({ ...n, isRead: true }))
          ),
        }));
      },

      clearNotifications: () => {
        set({ notifications: [] });
      },

      getUnreadCount: () => {
        return get().notifications.filter((n) => !n.isRead).length;
      },
    }),
    {
      name: "nanotask-notifications",
      partialize: (state) => ({ notifications: state.notifications }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      merge: (persistedState: any, currentState: NotificationState) => {
        // When loading from localStorage, normalize timestamps
        if (persistedState?.notifications) {
          return {
            ...currentState,
            notifications: normalizeNotifications(persistedState.notifications),
          };
        }
        return currentState;
      },
    }
  )
);
