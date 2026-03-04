"use client";

import { useState, useEffect, useCallback } from "react";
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
  Layers,
  Plus,
  Edit,
  Trash2,
  GripVertical,
  X,
  Clock,
} from "lucide-react";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { TaskPhase } from "@/types/task";
import { AttendancePolicy } from "@/types/attendance";

export default function SettingsPage() {
  const { user, updateUser } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const { isDarkMode, toggleDarkMode } = useThemeStore();

  const [activeTab, setActiveTab] = useState<"profile" | "password" | "theme" | "notifications" | "phases" | "attendance">("profile");
  const [isLoading, setIsLoading] = useState(false);
  
  // Phases management state
  const [phases, setPhases] = useState<TaskPhase[]>([]);
  const [isLoadingPhases, setIsLoadingPhases] = useState(false);
  const [isPhaseFormOpen, setIsPhaseFormOpen] = useState(false);
  const [isSavingPhase, setIsSavingPhase] = useState(false);
  const [editingPhaseId, setEditingPhaseId] = useState<string | null>(null);
  const [draggedPhaseId, setDraggedPhaseId] = useState<string | null>(null);
  const [phaseForm, setPhaseForm] = useState({
    name: "",
    description: "",
    color: "#8B5CF6", // Default purple color
  });

  // Attendance policy state
  const [, setAttendancePolicy] = useState<AttendancePolicy | null>(null);
  const [isLoadingPolicy, setIsLoadingPolicy] = useState(false);
  const [isSavingPolicy, setIsSavingPolicy] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    expectedCheckInTime: "",
    expectedCheckOutTime: "",
    lateArrivalThreshold: "",
    earlyDepartureThreshold: "",
    workingHoursPerDay: "",
  });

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
    { id: "phases" as const, label: "Phases", icon: Layers },
    ...(user?.role === "CEO" ? [{ id: "attendance" as const, label: "Attendance Policy", icon: Clock }] : []),
  ];

  // Fetch phases
  const fetchPhases = useCallback(async () => {
    try {
      setIsLoadingPhases(true);
      const response = await axios.get("/phases");
      const phasesData = response.data.data?.phases || response.data.phases || [];
      let sortedPhases = Array.isArray(phasesData)
        ? [...phasesData].sort((a: TaskPhase, b: TaskPhase) => {
            // First sort by order, then by createdAt if orders are equal
            if (a.order !== b.order) {
              return a.order - b.order;
            }
            return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          })
        : [];
      
      // Fix duplicate orders by reassigning sequential orders
      const hasDuplicates = sortedPhases.some((phase, index) => {
        if (index === 0) return false;
        return phase.order === sortedPhases[index - 1].order;
      });

      if (hasDuplicates && sortedPhases.length > 0) {
        // Reassign orders sequentially
        const phaseOrders = sortedPhases.map((phase, index) => ({
          id: phase.id,
          order: index,
        }));

        try {
          await axios.put("/phases/reorder", { phaseOrders });
          // Refetch after fixing
          const refreshResponse = await axios.get("/phases");
          const refreshData = refreshResponse.data.data?.phases || refreshResponse.data.phases || [];
          sortedPhases = Array.isArray(refreshData)
            ? [...refreshData].sort((a: TaskPhase, b: TaskPhase) => a.order - b.order)
            : [];
        } catch (reorderError) {
          console.error("Failed to fix duplicate orders:", reorderError);
          // Continue with current data even if reorder fails
        }
      }

      setPhases(sortedPhases);
    } catch (error) {
      console.error("Failed to fetch phases:", error);
      addNotification({
        type: "error",
        title: "Failed to load phases",
        message: "Could not load task phases. Please refresh the page.",
        duration: 5000,
      });
    } finally {
      setIsLoadingPhases(false);
    }
  }, [addNotification]);

  // Fetch attendance policy
  const fetchAttendancePolicy = useCallback(async () => {
    if (user?.role !== "CEO") return;
    try {
      setIsLoadingPolicy(true);
      const response = await axios.get("/attendance/policy");
      const policy = response.data?.data || null;
      setAttendancePolicy(policy);
      if (policy) {
        setPolicyForm({
          expectedCheckInTime: policy.expectedCheckInTime || "",
          expectedCheckOutTime: policy.expectedCheckOutTime || "",
          lateArrivalThreshold: policy.lateArrivalThreshold?.toString() || "",
          earlyDepartureThreshold: policy.earlyDepartureThreshold?.toString() || "",
          workingHoursPerDay: policy.workingHoursPerDay?.toString() || "",
        });
      }
    } catch (error) {
      console.error("Failed to fetch attendance policy:", error);
      addNotification({
        title: "Error",
        message: "Failed to load attendance policy",
        type: "error",
      });
    } finally {
      setIsLoadingPolicy(false);
    }
  }, [user, addNotification]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (user?.role !== "CEO") return;

    setIsSavingPolicy(true);
    try {
      const payload: {
        expectedCheckInTime?: string;
        expectedCheckOutTime?: string;
        lateArrivalThreshold?: number;
        earlyDepartureThreshold?: number;
        workingHoursPerDay?: number;
      } = {};
      if (policyForm.expectedCheckInTime) payload.expectedCheckInTime = policyForm.expectedCheckInTime;
      if (policyForm.expectedCheckOutTime) payload.expectedCheckOutTime = policyForm.expectedCheckOutTime;
      if (policyForm.lateArrivalThreshold) payload.lateArrivalThreshold = parseInt(policyForm.lateArrivalThreshold);
      if (policyForm.earlyDepartureThreshold) payload.earlyDepartureThreshold = parseInt(policyForm.earlyDepartureThreshold);
      if (policyForm.workingHoursPerDay) payload.workingHoursPerDay = parseFloat(policyForm.workingHoursPerDay);

      const response = await axios.post("/attendance/policy", payload);
      if (response.data.success) {
        setAttendancePolicy(response.data.data);
        addNotification({
          title: "Success",
          message: "Attendance policy saved successfully",
          type: "success",
        });
      }
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Failed to save attendance policy";
      const axiosError = error as { response?: { data?: { message?: string } } };
      const message = axiosError?.response?.data?.message || errorMessage;
      addNotification({
        title: "Error",
        message,
        type: "error",
      });
    } finally {
      setIsSavingPolicy(false);
    }
  };

  useEffect(() => {
    if (activeTab === "phases") {
      fetchPhases();
    } else if (activeTab === "attendance") {
      fetchAttendancePolicy();
    }
  }, [activeTab, fetchPhases, fetchAttendancePolicy]);

  // Create phase
  const handleCreatePhase = async () => {
    if (!phaseForm.name.trim()) {
      addNotification({
        type: "error",
        title: "Validation Error",
        message: "Phase name is required",
        duration: 3000,
      });
      return;
    }

    try {
      setIsSavingPhase(true);
      // Calculate next order value to avoid duplicates
      const maxOrder = phases.length > 0 ? Math.max(...phases.map(p => p.order)) : -1;
      const nextOrder = maxOrder + 1;
      
      const response = await axios.post("/phases", {
        name: phaseForm.name.trim(),
        description: phaseForm.description.trim() || null,
        color: phaseForm.color,
        order: nextOrder,
      });

      if (response.data.success) {
        addNotification({
          type: "success",
          title: "Success",
          message: "Phase created successfully",
          duration: 3000,
        });
        setPhaseForm({ name: "", description: "", color: "#8B5CF6" });
        setIsPhaseFormOpen(false);
        fetchPhases();
      }
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { error?: string } }; message?: string })?.response?.data?.error || (error as { message?: string })?.message || "Failed to create phase";
      addNotification({
        type: "error",
        title: "Error",
        message,
        duration: 5000,
      });
    } finally {
      setIsSavingPhase(false);
    }
  };

  // Update phase
  const handleUpdatePhase = async (phaseId: string) => {
    if (!phaseForm.name.trim()) {
      addNotification({
        type: "error",
        title: "Validation Error",
        message: "Phase name is required",
        duration: 3000,
      });
      return;
    }

    try {
      setIsSavingPhase(true);
      const response = await axios.put(`/phases/${phaseId}`, {
        name: phaseForm.name.trim(),
        description: phaseForm.description.trim() || null,
        color: phaseForm.color,
      });

      if (response.data.success) {
        addNotification({
          type: "success",
          title: "Success",
          message: "Phase updated successfully",
          duration: 3000,
        });
        setEditingPhaseId(null);
        setPhaseForm({ name: "", description: "", color: "#8B5CF6" });
        fetchPhases();
      }
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { error?: string } }; message?: string })?.response?.data?.error || (error as { message?: string })?.message || "Failed to update phase";
      addNotification({
        type: "error",
        title: "Error",
        message,
        duration: 5000,
      });
    } finally {
      setIsSavingPhase(false);
    }
  };

  // Delete phase
  const handleDeletePhase = async (phaseId: string, phaseName: string) => {
    if (!confirm(`Are you sure you want to delete the phase "${phaseName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await axios.delete(`/phases/${phaseId}`);
      if (response.data.success) {
        addNotification({
          type: "success",
          title: "Success",
          message: "Phase deleted successfully",
          duration: 3000,
        });
        fetchPhases();
      }
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { error?: string } }; message?: string })?.response?.data?.error || (error as { message?: string })?.message || "Failed to delete phase";
      addNotification({
        type: "error",
        title: "Error",
        message,
        duration: 5000,
      });
    }
  };

  // Start editing
  const startEditing = (phase: TaskPhase) => {
    setEditingPhaseId(phase.id);
    setPhaseForm({
      name: phase.name,
      description: phase.description || "",
      color: phase.color,
    });
  };

  // Cancel editing
  const cancelEditing = () => {
    setEditingPhaseId(null);
    setPhaseForm({ name: "", description: "", color: "#8B5CF6" });
  };

  // Handle drag start
  const handleDragStart = (phaseId: string) => {
    setDraggedPhaseId(phaseId);
  };

  // Handle drag over
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  // Handle drop
  const handleDrop = async (e: React.DragEvent, targetPhaseId: string) => {
    e.preventDefault();
    
    if (!draggedPhaseId || draggedPhaseId === targetPhaseId) {
      setDraggedPhaseId(null);
      return;
    }

    const draggedIndex = phases.findIndex(p => p.id === draggedPhaseId);
    const targetIndex = phases.findIndex(p => p.id === targetPhaseId);

    if (draggedIndex === -1 || targetIndex === -1) {
      setDraggedPhaseId(null);
      return;
    }

    // Reorder phases locally
    const newPhases = [...phases];
    const [draggedPhase] = newPhases.splice(draggedIndex, 1);
    newPhases.splice(targetIndex, 0, draggedPhase);

    // Update orders
    const phaseOrders = newPhases.map((phase, index) => ({
      id: phase.id,
      order: index,
    }));

    // Update local state immediately for better UX
    setPhases(newPhases.map((phase, index) => ({ ...phase, order: index })));

    try {
      const response = await axios.put("/phases/reorder", {
        phaseOrders,
      });

      if (response.data.success) {
        addNotification({
          type: "success",
          title: "Success",
          message: "Phases reordered successfully",
          duration: 3000,
        });
        // Refresh to ensure sync
        fetchPhases();
      }
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { error?: string } }; message?: string })?.response?.data?.error || (error as { message?: string })?.message || "Failed to reorder phases";
      addNotification({
        type: "error",
        title: "Error",
        message,
        duration: 5000,
      });
      // Revert on error
      fetchPhases();
    } finally {
      setDraggedPhaseId(null);
    }
  };

  // Handle drag end
  const handleDragEnd = () => {
    setDraggedPhaseId(null);
  };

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

              {/* Phases Tab */}
              {activeTab === "phases" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600">
                        <Layers className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Task Phases</h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Manage task phases for your workspace</p>
                      </div>
                    </div>
                    {!editingPhaseId && (
                      <motion.button
                        onClick={() => {
                          setPhaseForm({ name: "", description: "", color: "#8B5CF6" });
                          setIsPhaseFormOpen(true);
                        }}
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold shadow-lg hover:shadow-xl transition-all"
                      >
                        <Plus className="h-4 w-4" />
                        Add Phase
                      </motion.button>
                    )}
                  </div>

                  {/* Create/Edit Form */}
                  {(isPhaseFormOpen || editingPhaseId) && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-6 rounded-xl border-2 border-purple-500/30 bg-gradient-to-br from-purple-50/50 to-blue-50/50 dark:from-purple-900/20 dark:to-blue-900/20"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                          {editingPhaseId ? "Edit Phase" : "Create New Phase"}
                        </h3>
                        <button
                          onClick={editingPhaseId ? cancelEditing : () => setIsPhaseFormOpen(false)}
                          className="p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                            Phase Name *
                          </label>
                          <input
                            type="text"
                            value={phaseForm.name}
                            onChange={(e) => setPhaseForm({ ...phaseForm, name: e.target.value })}
                            className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60"
                            placeholder="e.g., To Do, In Progress, Done"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                            Description
                          </label>
                          <textarea
                            value={phaseForm.description}
                            onChange={(e) => setPhaseForm({ ...phaseForm, description: e.target.value })}
                            className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60"
                            placeholder="Optional description for this phase"
                            rows={3}
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                            Color
                          </label>
                          <div className="flex items-center gap-4">
                            <input
                              type="color"
                              value={phaseForm.color}
                              onChange={(e) => setPhaseForm({ ...phaseForm, color: e.target.value })}
                              className="w-16 h-10 rounded-lg border-2 border-gray-200 dark:border-purple-500/30 cursor-pointer"
                            />
                            <input
                              type="text"
                              value={phaseForm.color}
                              onChange={(e) => setPhaseForm({ ...phaseForm, color: e.target.value })}
                              className="flex-1 px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 font-mono text-sm"
                              placeholder="#8B5CF6"
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-3 pt-2">
                          <motion.button
                            onClick={() => editingPhaseId ? handleUpdatePhase(editingPhaseId) : handleCreatePhase()}
                            disabled={isSavingPhase}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg text-white font-semibold shadow-lg hover:shadow-xl transition-all disabled:opacity-50"
                          >
                            <Save className="h-4 w-4" />
                            {isSavingPhase ? "Saving..." : editingPhaseId ? "Update Phase" : "Create Phase"}
                          </motion.button>
                          <button
                            onClick={editingPhaseId ? cancelEditing : () => setIsPhaseFormOpen(false)}
                            className="px-6 py-2 bg-gray-200 dark:bg-white/10 rounded-lg text-gray-700 dark:text-gray-300 font-semibold hover:bg-gray-300 dark:hover:bg-white/20 transition-all"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Phases List */}
                  {isLoadingPhases ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
                    </div>
                  ) : phases.length === 0 ? (
                    <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                      <Layers className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No phases yet. Create your first phase to get started!</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {phases.map((phase) => (
                        <motion.div
                          key={phase.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ 
                            opacity: draggedPhaseId === phase.id ? 0.5 : 1,
                            y: 0,
                          }}
                          draggable
                          onDragStart={() => handleDragStart(phase.id)}
                          onDragOver={handleDragOver}
                          onDrop={(e) => handleDrop(e, phase.id)}
                          onDragEnd={handleDragEnd}
                          className={`p-4 rounded-xl border-2 transition-all cursor-move ${
                            draggedPhaseId === phase.id
                              ? "border-purple-500/60 bg-purple-50/50 dark:bg-purple-900/20 shadow-lg"
                              : "border-gray-200 dark:border-purple-500/20 bg-white dark:bg-white/5 hover:bg-gray-50 dark:hover:bg-white/10"
                          }`}
                        >
                          {editingPhaseId === phase.id ? (
                            <div className="flex items-center gap-3">
                              <div
                                className="w-4 h-4 rounded-full flex-shrink-0"
                                style={{ backgroundColor: phaseForm.color }}
                              />
                              <div className="flex-1">
                                <input
                                  type="text"
                                  value={phaseForm.name}
                                  onChange={(e) => setPhaseForm({ ...phaseForm, name: e.target.value })}
                                  className="w-full px-3 py-1 bg-white dark:bg-white/10 border border-gray-300 dark:border-purple-500/30 rounded text-gray-900 dark:text-white text-sm font-semibold"
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-4">
                              <GripVertical className="h-5 w-5 text-gray-400 dark:text-gray-500 flex-shrink-0 cursor-grab active:cursor-grabbing" />
                              <div
                                className="w-4 h-4 rounded-full flex-shrink-0"
                                style={{ backgroundColor: phase.color }}
                              />
                              <div className="flex-1 min-w-0">
                                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                                  {phase.name}
                                </h3>
                                {phase.description && (
                                  <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                                    {phase.description}
                                  </p>
                                )}
                                <div className="flex items-center gap-4 mt-2 text-xs text-gray-500 dark:text-gray-400">
                                  <span>Order: {phase.order}</span>
                                  <span className="font-mono">{phase.color}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <motion.button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    startEditing(phase);
                                  }}
                                  whileHover={{ scale: 1.1 }}
                                  whileTap={{ scale: 0.9 }}
                                  className="p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                                  title="Edit phase"
                                >
                                  <Edit className="h-4 w-4" />
                                </motion.button>
                                <motion.button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeletePhase(phase.id, phase.name);
                                  }}
                                  whileHover={{ scale: 1.1 }}
                                  whileTap={{ scale: 0.9 }}
                                  className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                                  title="Delete phase"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </motion.button>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Attendance Policy Tab */}
              {activeTab === "attendance" && user?.role === "CEO" && (
                <div className="space-y-6">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600">
                      <Clock className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Attendance Policy</h2>
                      <p className="text-sm text-gray-600 dark:text-gray-400">Configure workspace attendance rules</p>
                    </div>
                  </div>

                  {isLoadingPolicy ? (
                    <div className="flex items-center justify-center py-12">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
                    </div>
                  ) : (
                    <form onSubmit={handleSavePolicy} className="space-y-6">
                      <div className="glass-card rounded-xl border border-gray-200 dark:border-purple-500/20 p-6 space-y-6">
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Working Hours</h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Expected Check-in Time
                              </label>
                              <input
                                type="time"
                                value={policyForm.expectedCheckInTime}
                                onChange={(e) => setPolicyForm({ ...policyForm, expectedCheckInTime: e.target.value })}
                                className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                                placeholder="09:00"
                              />
                              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Format: HH:MM (24-hour)</p>
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Expected Check-out Time
                              </label>
                              <input
                                type="time"
                                value={policyForm.expectedCheckOutTime}
                                onChange={(e) => setPolicyForm({ ...policyForm, expectedCheckOutTime: e.target.value })}
                                className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                                placeholder="17:00"
                              />
                              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Format: HH:MM (24-hour)</p>
                            </div>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Thresholds</h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Late Arrival Threshold (minutes)
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={policyForm.lateArrivalThreshold}
                                onChange={(e) => setPolicyForm({ ...policyForm, lateArrivalThreshold: e.target.value })}
                                className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                                placeholder="15"
                              />
                              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                Minutes after expected check-in time to consider late
                              </p>
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Early Departure Threshold (minutes)
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={policyForm.earlyDepartureThreshold}
                                onChange={(e) =>
                                  setPolicyForm({ ...policyForm, earlyDepartureThreshold: e.target.value })
                                }
                                className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                                placeholder="30"
                              />
                              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                Minutes before expected check-out time to consider early
                              </p>
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Expected Working Hours Per Day
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={policyForm.workingHoursPerDay}
                            onChange={(e) => setPolicyForm({ ...policyForm, workingHoursPerDay: e.target.value })}
                            className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                            placeholder="8.0"
                          />
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Expected working hours per day (e.g., 8.0 for 8 hours)</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <motion.button
                          type="submit"
                          disabled={isSavingPolicy}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold shadow-lg hover:shadow-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <Save className="h-5 w-5" />
                          {isSavingPolicy ? "Saving..." : "Save Policy"}
                        </motion.button>
                      </div>
                    </form>
                  )}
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

