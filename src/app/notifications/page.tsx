"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNotificationStore } from "@/store/notificationStore";
import { Bell, CheckCircle, AlertCircle, X, Trash2, Check } from "lucide-react";

export default function NotificationsPage() {
  const { 
    notifications, 
    removeNotification, 
    markAsRead, 
    markAllAsRead, 
    clearNotifications,
    getUnreadCount 
  } = useNotificationStore();
  
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const unreadCount = getUnreadCount();

  const filteredNotifications = notifications.filter((notification) => {
    if (filter === "unread") return !notification.isRead;
    if (filter === "read") return notification.isRead;
    return true;
  });

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case "success":
        return <CheckCircle className="h-5 w-5 text-green-400" />;
      case "error":
        return <AlertCircle className="h-5 w-5 text-red-400" />;
      case "warning":
        return <AlertCircle className="h-5 w-5 text-yellow-400" />;
      case "info":
        return <Bell className="h-5 w-5 text-blue-400" />;
      default:
        return <Bell className="h-5 w-5 text-gray-400" />;
    }
  };

  const getNotificationStyles = (type: string) => {
    switch (type) {
      case "success":
        return "border-l-4 border-l-green-500 bg-green-500/10";
      case "error":
        return "border-l-4 border-l-red-500 bg-red-500/10";
      case "warning":
        return "border-l-4 border-l-yellow-500 bg-yellow-500/10";
      case "info":
        return "border-l-4 border-l-blue-500 bg-blue-500/10";
      default:
        return "border-l-4 border-l-gray-500 bg-gray-500/10";
    }
  };

  const formatTimestamp = (timestamp: Date) => {
    const now = new Date();
    const diff = now.getTime() - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return "Just now";
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString();
  };

  return (
    <div className="min-h-screen cosmic-gradient pb-12">
      {/* Background decorations */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }} />
      </div>

      <div className="space-y-8 relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
        >
          <div>
            <div className="flex items-center gap-3 mb-2">
              <motion.div
                animate={{ rotate: [0, 10, -10, 0] }}
                transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                className="p-3 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 glow-purple"
              >
                <Bell className="h-6 w-6 text-white" />
              </motion.div>
              <h1 className="text-4xl sm:text-5xl font-bold text-gradient">
                Notifications
              </h1>
            </div>
            <p className="text-lg text-gray-400">
              {notifications.length} total notifications • <span className="text-purple-400 font-semibold">{unreadCount}</span> unread
            </p>
          </div>
          <div className="flex items-center gap-4">
            {unreadCount > 0 && (
              <motion.button
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                onClick={markAllAsRead}
                className="inline-flex items-center gap-2 px-6 py-3 glass-card rounded-xl text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all"
              >
                <Check className="h-5 w-5" />
                Mark all read
              </motion.button>
            )}
            {notifications.length > 0 && (
              <motion.button
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                onClick={clearNotifications}
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-red-600 to-pink-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all"
              >
                <Trash2 className="h-5 w-5" />
                Clear all
              </motion.button>
            )}
          </div>
        </motion.div>

        {/* Filter Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-2"
        >
          <div className="flex gap-2">
            {[
              { id: "all", label: `All (${notifications.length})` },
              { id: "unread", label: `Unread (${unreadCount})` },
              { id: "read", label: `Read (${notifications.length - unreadCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id as typeof filter)}
                className={`flex-1 px-6 py-3 rounded-xl text-sm font-semibold transition-all ${
                  filter === tab.id
                    ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white glow-purple"
                    : "text-gray-400 hover:text-white hover:bg-white/10"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Notifications List */}
        <AnimatePresence mode="wait">
          {filteredNotifications.length === 0 ? (
            <motion.div
              key="empty"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="glass-card rounded-2xl border border-purple-500/20 p-12 text-center"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.2, type: "spring" }}
                className="inline-block mb-6"
              >
                <Bell className="h-20 w-20 text-gray-600 mx-auto opacity-50" />
              </motion.div>
              <h3 className="text-2xl font-bold text-white mb-3">
                {filter === "all" ? "No notifications yet" : `No ${filter} notifications`}
              </h3>
              <p className="text-gray-400">
                {filter === "all" 
                  ? "You will see notifications here when tasks are assigned or updated."
                  : `You do not have any ${filter} notifications.`
                }
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="notifications"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-4"
            >
              {filteredNotifications.map((notification, index) => (
                <motion.div
                  key={notification.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className={`glass-card rounded-2xl border border-purple-500/20 p-6 transition-all hover:border-purple-500/40 ${
                    getNotificationStyles(notification.type)
                  } ${!notification.isRead ? "ring-2 ring-purple-500/30" : ""}`}
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 mt-1">
                      {getNotificationIcon(notification.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3 flex-wrap">
                          <h3 className="text-base font-bold text-white">
                            {notification.title}
                          </h3>
                          {!notification.isRead && (
                            <span className="inline-flex items-center px-2 py-1 rounded-lg text-xs font-bold bg-gradient-to-r from-purple-500 to-blue-500 text-white">
                              New
                            </span>
                          )}
                          {notification.isPersistent && (
                            <span className="inline-flex items-center px-2 py-1 rounded-lg text-xs font-semibold bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                              Persistent
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-gray-500">
                            {formatTimestamp(notification.timestamp)}
                          </span>
                          {!notification.isRead && (
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => markAsRead(notification.id)}
                              className="text-blue-400 hover:text-blue-300 transition-colors"
                              title="Mark as read"
                            >
                              <Check className="h-4 w-4" />
                            </motion.button>
                          )}
                          <motion.button
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={() => removeNotification(notification.id)}
                            className="text-gray-500 hover:text-red-400 transition-colors"
                            title="Delete notification"
                          >
                            <X className="h-4 w-4" />
                          </motion.button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-400 leading-relaxed">
                        {notification.message}
                      </p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
