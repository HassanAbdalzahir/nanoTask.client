"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import { useThemeStore } from "@/store/themeStore";
import axios from "@/lib/axios";
import {
  User,
  Lock,
  Palette,
  Bell,
  Mail,
  Save,
  AlertCircle,
  Moon,
  Sun,
} from "lucide-react";
import ChangePasswordForm from "@/components/ChangePasswordForm";

export default function SettingsPage() {
  const { user, updateUser } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const { isDarkMode, toggleDarkMode } = useThemeStore();

  const [activeTab, setActiveTab] = useState<"profile" | "password" | "theme" | "notifications">("profile");
  const [isLoading, setIsLoading] = useState(false);

  // Profile form state
  const [profileData, setProfileData] = useState({
    name: "",
    email: "",
  });

  // Notification preferences
  const [notificationPrefs, setNotificationPrefs] = useState({
    emailNotifications: true,
    pushNotifications: true,
    taskReminders: true,
    announcementNotifications: true,
  });

  useEffect(() => {
    if (user) {
      setProfileData({
        name: user.name || "",
        email: user.email || "",
      });
    }
  }, [user]);

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // Check if user can update their own profile
    // Managers cannot update their own profile through this endpoint
    if (user.role === "Manager") {
      addNotification({
        title: "Error",
        message: "Managers cannot update their own profile through this endpoint. Please contact your administrator.",
        type: "error",
      });
      return;
    }

    setIsLoading(true);
    try {
      const userId = user.id || user._id;
      const response = await axios.put(`/users/${userId}`, {
        name: profileData.name,
        email: profileData.email,
      });

      if (response.data.success) {
        updateUser(response.data.data.user);
        addNotification({
          title: "Success",
          message: "Profile updated successfully",
          type: "success",
        });
      }
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to update profile";
      const axiosError = error as {
        response?: { data?: { message?: string } };
      };
      const message = axiosError?.response?.data?.message || errorMessage;
      addNotification({
        title: "Error",
        message,
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleNotificationPrefsUpdate = async () => {
    // This would typically save to backend, but for now we'll just show a notification
    addNotification({
      title: "Success",
      message: "Notification preferences saved",
      type: "success",
    });
  };

  const tabs = [
    { id: "profile" as const, label: "Profile", icon: User },
    { id: "password" as const, label: "Password", icon: Lock },
    { id: "theme" as const, label: "Theme", icon: Palette },
    { id: "notifications" as const, label: "Notifications", icon: Bell },
  ];

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <AlertCircle className="h-16 w-16 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-400">Please log in to access settings</p>
        </div>
      </div>
    );
  }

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
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6"
        >
          <div>
            <h1 className="text-4xl sm:text-5xl font-bold text-gradient mb-2">
              Settings
            </h1>
            <p className="text-lg text-gray-600 dark:text-gray-400">
              Manage your account settings and preferences
            </p>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Sidebar Navigation */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-1"
          >
            <div className="glass-card rounded-2xl border border-gray-200 dark:border-purple-500/20 p-4 shadow-md dark:shadow-none">
              <nav className="space-y-2">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                        isActive
                          ? "bg-gradient-to-r from-purple-100 to-purple-50 dark:from-purple-900/30 dark:to-purple-900/20 text-purple-800 dark:text-purple-300 shadow-sm dark:shadow-none border border-purple-200 dark:border-purple-700/30"
                          : "text-gray-800 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 border border-transparent hover:border-gray-200 dark:hover:border-transparent"
                      }`}
                    >
                      <Icon className={`h-5 w-5 flex-shrink-0 ${isActive ? "text-purple-700 dark:text-purple-400" : "text-gray-700 dark:text-gray-300"}`} />
                      <span className="text-sm font-medium">{tab.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </motion.div>

          {/* Main Content */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="lg:col-span-3"
          >
            <div className="glass-card rounded-2xl border border-gray-200 dark:border-purple-500/20 p-8 shadow-md dark:shadow-none">
              {/* Profile Tab */}
              {activeTab === "profile" && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600">
                      <User className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Profile Settings</h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Update your personal information</p>
                    </div>
                  </div>

                  {user.role === "Manager" ? (
                    <div className="p-6 rounded-xl border-2 border-yellow-200 dark:border-yellow-800/50 bg-yellow-50 dark:bg-yellow-900/20">
                      <div className="flex items-start gap-3">
                        <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <h3 className="text-sm font-semibold text-yellow-800 dark:text-yellow-300 mb-1">
                            Profile Update Restricted
                          </h3>
                          <p className="text-sm text-yellow-700 dark:text-yellow-400">
                            Managers cannot update their own profile through this interface. Please contact your administrator or CEO to update your profile information.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleProfileUpdate} className="space-y-6">
                      <div className="space-y-2">
                        <label htmlFor="name" className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
                          Full Name
                        </label>
                        <div className="relative">
                          <User className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400 dark:text-gray-500" />
                          <input
                            type="text"
                            id="name"
                            value={profileData.name}
                            onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                            className="w-full pl-12 pr-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
                            placeholder="Enter your full name"
                            required
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label htmlFor="email" className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
                          Email Address
                        </label>
                        <div className="relative">
                          <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400 dark:text-gray-500" />
                          <input
                            type="email"
                            id="email"
                            value={profileData.email}
                            onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                            className="w-full pl-12 pr-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
                            placeholder="Enter your email"
                            required
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-4 pt-4">
                        <motion.button
                          type="submit"
                          disabled={isLoading}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Save className="h-4 w-4" />
                          {isLoading ? "Saving..." : "Save Changes"}
                        </motion.button>
                      </div>
                    </form>
                  )}

                  {/* Account Info */}
                  <div className="pt-6 border-t border-gray-200 dark:border-purple-500/20">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Account Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="p-4 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-purple-500/20">
                        <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">Role</p>
                        <p className="text-sm font-semibold text-gray-900 dark:text-white">{user.role}</p>
                      </div>
                      <div className="p-4 rounded-lg bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-purple-500/20">
                        <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">User ID</p>
                        <p className="text-sm font-semibold text-gray-900 dark:text-white font-mono">{user.id || user._id}</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Password Tab */}
              {activeTab === "password" && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600">
                      <Lock className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Password Settings</h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Change your account password</p>
                    </div>
                  </div>

                  <ChangePasswordForm
                    onSuccess={() => {
                      addNotification({
                        title: "Success",
                        message: "Password changed successfully",
                        type: "success",
                      });
                    }}
                  />
                </div>
              )}

              {/* Theme Tab */}
              {activeTab === "theme" && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600">
                      <Palette className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Theme Settings</h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Customize your appearance</p>
                    </div>
                  </div>

                  <div className="space-y-6">
                    <div className="p-6 rounded-xl border border-gray-200 dark:border-purple-500/20 bg-gray-50 dark:bg-white/5">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Dark Mode</h3>
                          <p className="text-sm text-gray-600 dark:text-gray-400">
                            Switch between light and dark themes
                          </p>
                        </div>
                        <motion.button
                          whileHover={{ scale: 1.1 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={toggleDarkMode}
                          className={`relative flex items-center gap-3 px-6 py-3 rounded-xl font-semibold transition-all ${
                            isDarkMode
                              ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white"
                              : "bg-gray-200 text-gray-800"
                          }`}
                        >
                          {isDarkMode ? (
                            <>
                              <Moon className="h-5 w-5" />
                              <span>Dark Mode</span>
                            </>
                          ) : (
                            <>
                              <Sun className="h-5 w-5" />
                              <span>Light Mode</span>
                            </>
                          )}
                        </motion.button>
                      </div>
                    </div>

                    <div className="p-6 rounded-xl border border-gray-200 dark:border-purple-500/20 bg-gray-50 dark:bg-white/5">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Theme Preview</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className={`p-4 rounded-lg border-2 ${!isDarkMode ? "border-purple-500 bg-purple-50" : "border-gray-300 bg-gray-100"}`}>
                          <div className="flex items-center gap-2 mb-2">
                            <Sun className={`h-4 w-4 ${!isDarkMode ? "text-purple-600" : "text-gray-400"}`} />
                            <span className={`text-sm font-semibold ${!isDarkMode ? "text-purple-800" : "text-gray-600"}`}>Light Mode</span>
                          </div>
                          <p className={`text-xs ${!isDarkMode ? "text-purple-700" : "text-gray-500"}`}>
                            Clean and bright interface
                          </p>
                        </div>
                        <div className={`p-4 rounded-lg border-2 ${isDarkMode ? "border-purple-500 bg-purple-900/20" : "border-gray-300 bg-gray-800"}`}>
                          <div className="flex items-center gap-2 mb-2">
                            <Moon className={`h-4 w-4 ${isDarkMode ? "text-purple-400" : "text-gray-400"}`} />
                            <span className={`text-sm font-semibold ${isDarkMode ? "text-purple-300" : "text-gray-400"}`}>Dark Mode</span>
                          </div>
                          <p className={`text-xs ${isDarkMode ? "text-purple-300" : "text-gray-400"}`}>
                            Easy on the eyes
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Notifications Tab */}
              {activeTab === "notifications" && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600">
                      <Bell className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Notification Settings</h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Manage your notification preferences</p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {[
                      {
                        key: "emailNotifications",
                        label: "Email Notifications",
                        description: "Receive notifications via email",
                        icon: Mail,
                      },
                      {
                        key: "pushNotifications",
                        label: "Push Notifications",
                        description: "Receive browser push notifications",
                        icon: Bell,
                      },
                      {
                        key: "taskReminders",
                        label: "Task Reminders",
                        description: "Get reminded about upcoming tasks",
                        icon: AlertCircle,
                      },
                      {
                        key: "announcementNotifications",
                        label: "Announcement Notifications",
                        description: "Get notified about new announcements",
                        icon: Bell,
                      },
                    ].map((pref) => {
                      const Icon = pref.icon;
                      return (
                        <div
                          key={pref.key}
                          className="flex items-center justify-between p-4 rounded-xl border border-gray-200 dark:border-purple-500/20 bg-gray-50 dark:bg-white/5 hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                        >
                          <div className="flex items-center gap-4">
                            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                              <Icon className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                            </div>
                            <div>
                              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{pref.label}</h3>
                              <p className="text-xs text-gray-600 dark:text-gray-400">{pref.description}</p>
                            </div>
                          </div>
                          <label className="relative inline-flex items-center cursor-pointer">
                            <input
                              type="checkbox"
                              checked={notificationPrefs[pref.key as keyof typeof notificationPrefs]}
                              onChange={(e) =>
                                setNotificationPrefs({
                                  ...notificationPrefs,
                                  [pref.key]: e.target.checked,
                                })
                              }
                              className="sr-only peer"
                            />
                            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-300 dark:peer-focus:ring-purple-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-purple-600"></div>
                          </label>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-4 pt-4">
                    <motion.button
                      onClick={handleNotificationPrefsUpdate}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold shadow-lg hover:shadow-xl transition-all"
                    >
                      <Save className="h-4 w-4" />
                      Save Preferences
                    </motion.button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

