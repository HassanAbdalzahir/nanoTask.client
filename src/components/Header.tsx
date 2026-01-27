"use client";

import { useAuthStore } from "@/store/authStore";
import { motion, AnimatePresence } from "framer-motion";
import {
  LogOut,
  User,
  Bell,
  Building,
  Settings,
  ChevronDown,
  Menu,
  X,
  CheckCircle,
  AlertCircle,
  Sparkles,
  Shield,
  Clock,
  LogIn,
} from "lucide-react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { disconnectSocket } from "@/lib/socket";
import DarkModeToggle from "@/components/DarkModeToggle";
import { useEffect, useState, useRef } from "react";
import axios from "@/lib/axios";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { useNotificationStore } from "@/store/notificationStore";
import { AttendanceCurrentStatus } from "@/types/attendance";

export default function Header() {
  const { user, workspace, logout, updateWorkspace } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const { notifications, removeNotification, markAllAsRead, getUnreadCount, addNotification } =
    useNotificationStore();
  const [showNotifications, setShowNotifications] = useState(false);
  const unreadCount = getUnreadCount();
  const [isCheckingAttendance, setIsCheckingAttendance] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceCurrentStatus | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(true);

  const fetchAttendanceStatus = async () => {
    try {
      setIsLoadingStatus(true);
      const res = await axios.get("/attendance/status");
      if (res.data?.success && res.data?.data) {
        setAttendanceStatus(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch attendance status:", err);
    } finally {
      setIsLoadingStatus(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchAttendanceStatus();
    }
  }, [user]);

  // Listen for socket events for real-time updates
  useEffect(() => {
    if (typeof window === "undefined") return;
    const socket = (window as { socket?: { on: (event: string, handler: (data: { data?: { userId?: string } }) => void) => void; off: (event: string, handler: (data: { data?: { userId?: string } }) => void) => void } }).socket;
    if (!socket) return;

    const handleCheckedIn = (data: { data?: { userId?: string } }) => {
      if (data.data?.userId === user?.id) {
        fetchAttendanceStatus();
      }
    };

    const handleCheckedOut = (data: { data?: { userId?: string } }) => {
      if (data.data?.userId === user?.id) {
        fetchAttendanceStatus();
      }
    };

    socket.on("attendance:checked_in", handleCheckedIn);
    socket.on("attendance:checked_out", handleCheckedOut);

    return () => {
      socket.off("attendance:checked_in", handleCheckedIn);
      socket.off("attendance:checked_out", handleCheckedOut);
    };
  }, [user]);

  const handleLogout = () => {
    disconnectSocket();
    logout();
    router.push("/login");
  };

  const handlePasswordChange = () => {
    setShowPasswordForm(true);
    setShowUserMenu(false);
    setShowMobileMenu(false);
  };

  const handlePasswordChangeSuccess = () => {
    setShowPasswordForm(false);
  };

  const handleAttendanceCheckIn = async () => {
    try {
      setIsCheckingAttendance(true);
      addNotification({
        type: "info",
        title: "Attendance",
        message: "Checking in...",
        duration: 3000,
      });

      let payload: { latitude?: number; longitude?: number; accuracy?: number; locationText?: string } = {};

      // Attempt geolocation first; fall back to no-location check-in
      if ("geolocation" in navigator) {
        try {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 8000,
              maximumAge: 0,
            });
          });
          const { latitude, longitude, accuracy } = position.coords;
          payload = { latitude, longitude, accuracy };
        } catch {
          addNotification({
            type: "info",
            title: "Attendance",
            message: "Location not available; checking in without location.",
            duration: 4000,
          });
          const note = typeof window !== "undefined" ? window.prompt("Add a location note (optional):") : "";
          if (note && note.trim()) {
            payload.locationText = note.trim();
          }
        }
      } else {
        addNotification({
          type: "info",
          title: "Attendance",
          message: "Geolocation unsupported; checking in without location.",
          duration: 4000,
        });
        const note = typeof window !== "undefined" ? window.prompt("Add a location note (optional):") : "";
        if (note && note.trim()) {
          payload.locationText = note.trim();
        }
      }

      const res = await axios.post("/attendance/check-in", payload);
      const alreadyCheckedInToday = Boolean(res.data?.data?.alreadyCheckedInToday);
      addNotification({
        type: alreadyCheckedInToday ? "info" : "success",
        title: "Attendance",
        message: alreadyCheckedInToday ? "Already checked in today." : "Checked in successfully.",
        duration: 4000,
      });
      await fetchAttendanceStatus();
    } catch (err: unknown) {
      const { message } = (await import("@/utils/apiError")).parseApiError(err);
      addNotification({
        type: "error",
        title: "Attendance",
        message: message || "Failed to check in attendance.",
        duration: 5000,
      });
    } finally {
      setIsCheckingAttendance(false);
      setShowUserMenu(false);
    }
  };

  const handleAttendanceCheckOut = async () => {
    try {
      setIsCheckingOut(true);
      addNotification({
        type: "info",
        title: "Attendance",
        message: "Checking out...",
        duration: 3000,
      });

      let payload: { latitude?: number; longitude?: number; accuracy?: number; locationText?: string } = {};

      // Attempt geolocation first; fall back to no-location check-out
      if ("geolocation" in navigator) {
        try {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 8000,
              maximumAge: 0,
            });
          });
          const { latitude, longitude, accuracy } = position.coords;
          payload = { latitude, longitude, accuracy };
        } catch {
          addNotification({
            type: "info",
            title: "Attendance",
            message: "Location not available; checking out without location.",
            duration: 4000,
          });
          const note = typeof window !== "undefined" ? window.prompt("Add a location note (optional):") : "";
          if (note && note.trim()) {
            payload.locationText = note.trim();
          }
        }
      } else {
        addNotification({
          type: "info",
          title: "Attendance",
          message: "Geolocation unsupported; checking out without location.",
          duration: 4000,
        });
        const note = typeof window !== "undefined" ? window.prompt("Add a location note (optional):") : "";
        if (note && note.trim()) {
          payload.locationText = note.trim();
        }
      }

      const res = await axios.post("/attendance/check-out", payload);
      const workingHours = res.data?.data?.workingHours;
      addNotification({
        type: "success",
        title: "Attendance",
        message: `Checked out successfully.${workingHours ? ` Worked ${workingHours.toFixed(2)} hours.` : ""}`,
        duration: 5000,
      });
      await fetchAttendanceStatus();
    } catch (err: unknown) {
      const { message } = (await import("@/utils/apiError")).parseApiError(err);
      addNotification({
        type: "error",
        title: "Attendance",
        message: message || "Failed to check out attendance.",
        duration: 5000,
      });
    } finally {
      setIsCheckingOut(false);
      setShowUserMenu(false);
    }
  };

  const closeMobileMenu = () => {
    setShowMobileMenu(false);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(event.target as Node)
      ) {
        setShowUserMenu(false);
      }
      if (
        mobileMenuRef.current &&
        !mobileMenuRef.current.contains(event.target as Node)
      ) {
        setShowMobileMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    const fetchWorkspace = async () => {
      if (user && !workspace) {
        try {
          const response = await axios.get("/auth/workspace");
          const workspaceData =
            response.data.data?.workspace || response.data.workspace;
          if (workspaceData) {
            updateWorkspace(workspaceData);
          }
        } catch {
          // Failed to fetch workspace
        }
      }
    };

    fetchWorkspace();
  }, [user, workspace, updateWorkspace]);

  const isActiveLink = (href: string) => {
    if (href === "/dashboard") {
      return pathname === "/dashboard";
    }
    if (href === "/tasks") {
      return pathname === "/tasks" || pathname.startsWith("/tasks/");
    }
    if (href === "/projects") {
      return pathname === "/projects";
    }
    if (href === "/users") {
      return pathname === "/users";
    }
    if (href === "/tasks/create") {
      return pathname === "/tasks/create";
    }
    return false;
  };

  const getMobileLinkStyles = (href: string) => {
    const isActive = isActiveLink(href);
    const baseStyles = "block px-4 py-3 text-sm font-semibold transition-all rounded-xl";

    if (isActive) {
      return `${baseStyles} text-purple-400 bg-purple-500/20 border border-purple-500/30`;
    }

    return `${baseStyles} text-gray-300 hover:text-white hover:bg-white/10`;
  };

  if (!user) return null;

  return (
    <>
      <header className="glass-card border-b border-gray-200 dark:border-purple-500/20 backdrop-blur-xl sticky top-0 z-40 shadow-sm dark:shadow-none bg-white/95 dark:bg-cosmic-dark/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            {/* Logo and Workspace */}
            <div className="flex items-center gap-6">
              <Link
                href="/dashboard"
                className="flex items-center gap-2 group"
              >
                <motion.div
                  whileHover={{ scale: 1.1, rotate: 5 }}
                  className="p-2 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600 glow-purple"
                >
                  <Sparkles className="h-5 w-5 text-white" />
                </motion.div>
                <span className="text-2xl font-bold text-gradient group-hover:scale-105 transition-transform">
                  NanoTask
                </span>
              </Link>
              {workspace && (
                <div className="hidden sm:flex items-center gap-2 px-4 py-2 glass-card rounded-xl border border-gray-200 dark:border-purple-500/20 shadow-sm dark:shadow-none bg-white/80 dark:bg-white/5">
                  <Building className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300 font-medium">{workspace.name}</span>
                </div>
              )}
            </div>

            {/* Desktop Navigation removed: now handled by AppDrawer */}

            {/* Right Side Actions */}
            <div className="hidden md:flex items-center gap-4">
              {/* Notification Bell */}
              <div className="relative">
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  className="p-3 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 rounded-xl transition-all relative"
                  onClick={() => {
                    setShowNotifications((prev) => !prev);
                    if (!showNotifications) {
                      markAllAsRead();
                    }
                  }}
                  aria-label="Show notifications"
                >
                  <Bell className="h-5 w-5" />
                  {unreadCount > 0 && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="absolute -top-1 -right-1 bg-gradient-to-r from-red-500 to-pink-500 text-white rounded-full text-xs w-5 h-5 flex items-center justify-center font-bold animate-pulse"
                    >
                      {unreadCount}
                    </motion.span>
                  )}
                </motion.button>
                
                {/* Notification Dropdown */}
                <AnimatePresence>
                  {showNotifications && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-96 glass-card rounded-2xl shadow-2xl border border-purple-500/30 py-2 z-50 max-h-96 overflow-hidden"
                    >
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center">
                          <Bell className="h-12 w-12 text-gray-400 dark:text-gray-600 mx-auto mb-3 opacity-50" />
                          <p className="text-sm text-gray-500 dark:text-gray-400">No notifications</p>
                        </div>
                      ) : (
                        <div className="max-h-80 overflow-y-auto">
                          {notifications.slice(0, 5).map((notification) => (
                            <div
                              key={notification.id}
                              className={`flex items-start px-4 py-3 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors border-b last:border-b-0 border-gray-200 dark:border-purple-500/10 ${
                                !notification.isRead
                                  ? "bg-purple-50 dark:bg-purple-500/10"
                                  : ""
                              }`}
                            >
                              <div className="mt-1 mr-3 flex-shrink-0">
                                {notification.type === "success" && (
                                  <CheckCircle className="h-5 w-5 text-green-400" />
                                )}
                                {notification.type === "error" && (
                                  <AlertCircle className="h-5 w-5 text-red-400" />
                                )}
                                {notification.type === "warning" && (
                                  <AlertCircle className="h-5 w-5 text-yellow-400" />
                                )}
                                {notification.type === "info" && (
                                  <Bell className="h-5 w-5 text-blue-400" />
                                )}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="font-semibold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                                  {notification.title}
                                  {!notification.isRead && (
                                    <span className="w-2 h-2 bg-purple-400 rounded-full"></span>
                                  )}
                                </div>
                                <div className="text-xs text-gray-600 dark:text-gray-400 break-words mt-1">
                                  {notification.message}
                                </div>
                                <div className="text-xs text-gray-600 dark:text-gray-500 mt-2">
                                  {new Date(
                                    notification.timestamp
                                  ).toLocaleTimeString()}
                                </div>
                              </div>
                              <button
                                className="ml-2 text-gray-600 dark:text-gray-500 hover:text-gray-800 dark:hover:text-gray-300 flex-shrink-0"
                                onClick={() =>
                                  removeNotification(notification.id)
                                }
                                aria-label="Dismiss notification"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>
                          ))}
                          {notifications.length > 5 && (
                            <div className="px-4 py-3 text-center border-t border-gray-200 dark:border-purple-500/10">
                              <Link
                                href="/notifications"
                                className="text-sm text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 font-semibold transition-colors"
                              >
                                View all {notifications.length} notifications →
                              </Link>
                            </div>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <DarkModeToggle />

              {/* User Menu */}
              <div className="relative" ref={userMenuRef}>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-3 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all hover:bg-gray-100 dark:hover:bg-white/10 glass-card border border-gray-200 dark:border-purple-500/20"
                >
                  <div className="p-2 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600">
                    <User className="h-4 w-4 text-white" />
                  </div>
                  <span>{user.name}</span>
                  <span className="text-xs bg-purple-500/20 text-purple-300 px-2 py-1 rounded-lg border border-purple-500/30">
                    {user.role}
                  </span>
                  <ChevronDown className="h-4 w-4" />
                </motion.button>

                <AnimatePresence>
                  {showUserMenu && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      className="absolute right-0 mt-2 w-56 glass-card rounded-2xl shadow-2xl py-2 z-50 border border-gray-200 dark:border-purple-500/30"
                    >
                      <Link
                        href="/login-logs"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-3 w-full px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                      >
                        <Shield className="h-4 w-4" />
                        <span>Login Logs</span>
                      </Link>
                      <div className="border-t border-purple-500/20 my-1" />
                      {/* Attendance Status Display */}
                      {attendanceStatus && (
                        <div className="px-4 py-2 mb-2">
                          <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
                            {attendanceStatus.status === "CHECKED_IN" ? (
                              <>
                                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                                <span>Checked In</span>
                                {attendanceStatus.checkedInAt && (
                                  <span className="ml-auto">
                                    {new Date(attendanceStatus.checkedInAt).toLocaleTimeString()}
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                <div className="w-2 h-2 bg-gray-400 rounded-full" />
                                <span>Checked Out</span>
                              </>
                            )}
                          </div>
                          {attendanceStatus.status === "CHECKED_IN" && attendanceStatus.checkedInAt && (
                            <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-500 mt-1">
                              <Clock className="h-3 w-3" />
                              <span>
                                {(() => {
                                  const hours = (Date.now() - new Date(attendanceStatus.checkedInAt).getTime()) / (1000 * 60 * 60);
                                  return `${hours.toFixed(1)}h`;
                                })()}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                      {/* Check In/Out Buttons */}
                      {attendanceStatus?.status === "CHECKED_IN" ? (
                        <button
                          onClick={handleAttendanceCheckOut}
                          className="flex items-center gap-3 w-full px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          disabled={isCheckingOut || isLoadingStatus}
                        >
                          <LogOut className="h-4 w-4" />
                          <span>{isCheckingOut ? "Checking out..." : "Check out attendance"}</span>
                        </button>
                      ) : (
                        <button
                          onClick={handleAttendanceCheckIn}
                          className="flex items-center gap-3 w-full px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          disabled={isCheckingAttendance || isLoadingStatus}
                        >
                          <LogIn className="h-4 w-4" />
                          <span>{isCheckingAttendance ? "Checking in..." : "Check in attendance"}</span>
                        </button>
                      )}
                      <div className="border-t border-purple-500/20 my-1" />
                      <button
                        onClick={handlePasswordChange}
                        className="flex items-center gap-3 w-full px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors"
                      >
                        <Settings className="h-4 w-4" />
                        <span>Change Password</span>
                      </button>
                      <div className="border-t border-purple-500/20 my-1" />
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 w-full px-4 py-3 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors"
                      >
                        <LogOut className="h-4 w-4" />
                        <span>Logout</span>
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden flex items-center gap-3">
              <DarkModeToggle />
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => setShowMobileMenu(!showMobileMenu)}
                className="p-2 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 rounded-xl transition-all"
              >
                {showMobileMenu ? (
                  <X className="h-6 w-6" />
                ) : (
                  <Menu className="h-6 w-6" />
                )}
              </motion.button>
            </div>
          </div>

          {/* Mobile Navigation Menu */}
          <AnimatePresence>
            {showMobileMenu && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="md:hidden border-t border-purple-500/20"
                ref={mobileMenuRef}
              >
                <div className="px-2 pt-4 pb-4 space-y-2">
                  {/* Workspace Info */}
                  {workspace && (
                    <div className="flex items-center gap-2 px-4 py-3 glass-card rounded-xl border border-purple-500/20 mb-2">
                      <Building className="h-4 w-4 text-purple-400" />
                      <span className="text-sm text-gray-300 font-medium">{workspace.name}</span>
                    </div>
                  )}

                  {/* Navigation Links */}
                  <Link
                    href="/dashboard"
                    onClick={closeMobileMenu}
                    className={getMobileLinkStyles("/dashboard")}
                  >
                    Dashboard
                  </Link>
                  <Link
                    href="/tasks"
                    onClick={closeMobileMenu}
                    className={getMobileLinkStyles("/tasks")}
                  >
                    Tasks
                  </Link>
                  <Link
                    href="/projects"
                    onClick={closeMobileMenu}
                    className={getMobileLinkStyles("/projects")}
                  >
                    Projects
                  </Link>
                  {user.role !== "Employee" && (
                    <Link
                      href="/tasks/create"
                      onClick={closeMobileMenu}
                      className={getMobileLinkStyles("/tasks/create")}
                    >
                      Create Task
                    </Link>
                  )}
                  <Link
                    href="/users"
                    onClick={closeMobileMenu}
                    className={getMobileLinkStyles("/users")}
                  >
                    Users
                  </Link>
                  <Link
                    href="/notifications"
                    onClick={closeMobileMenu}
                    className={getMobileLinkStyles("/notifications")}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span>Notifications</span>
                      {unreadCount > 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-gradient-to-r from-red-500 to-pink-500 text-white">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                  </Link>

                  {/* User Info */}
                  <div className="border-t border-purple-500/20 pt-4 mt-4">
                    <div className="px-4 py-3 glass-card rounded-xl border border-purple-500/20 mb-2">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600">
                          <User className="h-4 w-4 text-white" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-gray-900 dark:text-white">{user.name}</div>
                          <div className="text-xs text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-500/20 px-2 py-1 rounded-lg border border-purple-200 dark:border-purple-500/30 inline-block mt-1">
                            {user.role}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Mobile User Actions */}
                    <Link
                      href="/login-logs"
                      onClick={closeMobileMenu}
                      className="flex items-center gap-3 w-full px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors rounded-xl"
                    >
                      <Shield className="h-4 w-4" />
                      <span>Login Logs</span>
                    </Link>
                    <button
                      onClick={handlePasswordChange}
                      className="flex items-center gap-3 w-full px-4 py-3 text-sm text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-white/10 transition-colors rounded-xl"
                    >
                      <Settings className="h-4 w-4" />
                      <span>Change Password</span>
                    </button>
                    <button
                      onClick={handleLogout}
                      className="flex items-center gap-3 w-full px-4 py-3 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-colors rounded-xl"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Password Change Modal */}
      <AnimatePresence>
        {showPasswordForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={() => setShowPasswordForm(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card rounded-3xl shadow-2xl max-w-md w-full border border-purple-500/30 p-8"
            >
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gradient">Change Password</h2>
                <button
                  onClick={() => setShowPasswordForm(false)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="h-5 w-5 text-gray-400" />
                </button>
              </div>
              <ChangePasswordForm
                onSuccess={handlePasswordChangeSuccess}
                onCancel={() => setShowPasswordForm(false)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
