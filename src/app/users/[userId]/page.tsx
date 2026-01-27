"use client";

import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/authStore";
import axios from "@/lib/axios";
import { useRouter, useParams } from "next/navigation";
import { motion } from "framer-motion";
import { useNotificationStore } from "@/store/notificationStore";
import { UserStatistics, TimeRangeOption } from "@/types/statistics";
import type { User } from "@/types/user";
import { AttendanceRecord, AttendanceCurrentStatus } from "@/types/attendance";
import {
  ArrowLeft,
  Clock,
  CheckCircle,
  TrendingUp,
  MessageSquare,
  Calendar,
  Sparkles,
  BarChart3,
  LogIn,
  LogOut,
  History,
  X,
} from "lucide-react";
import { parseApiError } from "@/utils/apiError";
import { AnimatePresence } from "framer-motion";

export default function UserProfilePage() {
  const { isAuthenticated, user: currentUser } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const router = useRouter();
  const params = useParams();
  const userId = params?.userId as string;

  const [statistics, setStatistics] = useState<UserStatistics | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ role: "", managerId: "" });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState("");
  const [managers, setManagers] = useState<User[]>([]);
    // Fetch managers for assignment (for managers only)
    useEffect(() => {
      const fetchManagers = async () => {
        if (!currentUser) return;
        try {
          let res;
          if (currentUser.role === "CEO") {
            res = await axios.get("/users/available-managers", { params: { excludeUserId: userId } });
          } else if (currentUser.role === "Manager") {
            res = await axios.get("/users/subordinates");
            // Managers can assign to themselves or their subordinates
            setManagers([{ id: currentUser.id, name: currentUser.name }, ...(res.data.data?.subordinates || [])]);
            return;
          } else {
            setManagers([]);
            return;
          }
          setManagers(res.data.data?.managers || []);
        } catch {
          setManagers([]);
        }
      };
      fetchManagers();
    }, [currentUser, userId]);
    // Check if current user can edit this user (CEO: any user except self, Manager: subtree)
    const canEdit = () => {
      if (!currentUser || !statistics) return false;
      if (statistics.userId === currentUser.id) return false;
      if (currentUser.role === "CEO") return true;
      if (currentUser.role === "Manager") return true; // managers: backend enforces subtree
      return false;
    };
    const openEditModal = () => {
      // Try to get managerId as string (may be object or string)
      let managerIdValue = "";
      if (statistics?.managerId) {
        if (typeof statistics.managerId === "string") managerIdValue = statistics.managerId;
        else if (typeof statistics.managerId === "object" && statistics.managerId.id) managerIdValue = statistics.managerId.id;
        else if (typeof statistics.managerId === "object" && statistics.managerId._id) managerIdValue = statistics.managerId._id;
      }
      setEditForm({
        role: statistics?.userRole || "",
        managerId: managerIdValue,
      });
      setEditError("");
      setEditModalOpen(true);
    };

    const handleEditChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setEditForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const handleEditSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setEditLoading(true);
      setEditError("");
      try {
        await axios.put(`/users/${userId}`, {
          role: editForm.role,
          managerId: editForm.managerId,
        });
        setEditModalOpen(false);
        fetchStatistics();
        addNotification({
          type: "success",
          title: "User updated",
          message: "User details updated successfully.",
          duration: 4000,
        });
      } catch (err: unknown) {
        const error = err as { response?: { data?: { message?: string } } };
        setEditError(error?.response?.data?.message || "Failed to update user");
      } finally {
        setEditLoading(false);
      }
    };
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [timeRange, setTimeRange] = useState<TimeRangeOption>("30d");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceCurrentStatus | null>(null);
  const [attendanceHistory, setAttendanceHistory] = useState<AttendanceRecord[]>([]);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const getDateRange = (range: TimeRangeOption) => {
    const endDate = new Date();
    const startDate = new Date();
    
    switch (range) {
      case "7d":
        startDate.setDate(endDate.getDate() - 7);
        break;
      case "30d":
        startDate.setDate(endDate.getDate() - 30);
        break;
      case "90d":
        startDate.setDate(endDate.getDate() - 90);
        break;
      case "custom":
        if (customStartDate && customEndDate) {
          return {
            startDate: new Date(customStartDate),
            endDate: new Date(customEndDate),
          };
        }
        startDate.setDate(endDate.getDate() - 30);
        break;
    }
    
    return { startDate, endDate };
  };

  const fetchStatistics = async () => {
    try {
      setIsLoading(true);
      setError("");

      const { startDate, endDate } = getDateRange(timeRange);
      const params = new URLSearchParams({
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      });

      const response = await axios.get(`/statistics/user/${userId}?${params.toString()}`);
      setStatistics(response.data.data);
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      const errorMessage = message || "Failed to load statistics";
      setError(errorMessage);
      addNotification({
        type: "error",
        title: "Failed to Load Statistics",
        message: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAttendanceStatus = async () => {
    if (!userId) return;
    try {
      const res = await axios.get(`/attendance/status?userId=${userId}`);
      setAttendanceStatus(res.data?.data || null);
    } catch (err) {
      console.error("Failed to fetch attendance status:", err);
      setAttendanceStatus({
        status: "CHECKED_OUT",
        checkedInAt: null,
        checkedOutAt: null,
        workingHours: null,
        isBreak: false,
        onBreak: false,
      });
    }
  };

  const fetchAttendanceHistory = async () => {
    if (!userId) return;
    try {
      setLoadingAttendance(true);
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const params: Record<string, string> = {
        userId,
        from: thirtyDaysAgo.toISOString(),
        limit: "100",
      };

      const res = await axios.get("/attendance", { params });
      const records =
        res.data.data?.records ||
        res.data.records ||
        res.data.data ||
        [];

      setAttendanceHistory(Array.isArray(records) ? records : []);
    } catch (err) {
      console.error("Failed to load attendance history:", err);
      setAttendanceHistory([]);
    } finally {
      setLoadingAttendance(false);
    }
  };

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    if (userId) {
      fetchStatistics();
      fetchAttendanceStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, router, userId, timeRange, customStartDate, customEndDate]);

  if (!isAuthenticated) {
    return null;
  }

  const stats = statistics;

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
          className="flex items-center gap-4"
        >
          <motion.button
            whileHover={{ scale: 1.05, x: -5 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => router.back()}
            className="p-2 glass-card rounded-xl border border-purple-500/30 hover:border-purple-500/50 transition-all"
          >
            <ArrowLeft className="h-5 w-5 text-white" />
          </motion.button>
          <div>
            <h1 className="text-4xl sm:text-5xl font-bold text-gradient mb-2">
              User Statistics
            </h1>
            <p className="text-lg text-gray-400">
              Performance metrics and activity statistics
            </p>
          </div>
        </motion.div>

        {/* Time Range Filter */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-6"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <label className="text-sm font-semibold text-gray-300">Time Range</label>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={timeRange}
                onChange={(e) => setTimeRange(e.target.value as TimeRangeOption)}
                className="px-4 py-2 glass-card rounded-lg text-white font-semibold border border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              >
                <option value="7d" className="bg-gray-800">Last 7 days</option>
                <option value="30d" className="bg-gray-800">Last 30 days</option>
                <option value="90d" className="bg-gray-800">Last 90 days</option>
                <option value="custom" className="bg-gray-800">Custom Range</option>
              </select>
              {timeRange === "custom" && (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    className="px-4 py-2 glass-card rounded-lg text-white border border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                  <span className="text-gray-400">to</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    className="px-4 py-2 glass-card rounded-lg text-white border border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Loading State */}
        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center justify-center py-20"
          >
            <div className="relative">
              <div className="animate-spin rounded-full h-16 w-16 border-4 border-purple-500 border-t-transparent glow-purple"></div>
              <Sparkles className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 h-8 w-8 text-purple-400 animate-pulse" />
            </div>
          </motion.div>
        )}

        {/* Error State */}
        {error && !isLoading && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card border-2 border-red-500/40 rounded-2xl p-5 bg-red-500/10"
          >
            <p className="text-sm text-red-400">{error}</p>
          </motion.div>
        )}

        {/* Statistics */}
        {!isLoading && !error && stats && (
          <>
            {/* User Info Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="glass-card rounded-2xl border border-purple-500/20 p-6"
            >
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center glow-purple">
                  <span className="text-2xl font-bold text-white">
                    {stats.userName.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1">
                  <h2 className="text-2xl font-bold text-white">{stats.userName}</h2>
                  <p className="text-gray-400">{stats.userEmail}</p>
                  <div className="flex items-center gap-3 mt-2">
                    <span className="inline-block px-3 py-1 text-xs font-semibold rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      {stats.userRole}
                    </span>
                    {attendanceStatus && (
                      <>
                        {attendanceStatus.status === "CHECKED_IN" ? (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-green-500/20 text-green-300 text-xs font-semibold border border-green-500/50">
                            <LogIn className="h-3 w-3" />
                            Checked In
                            {attendanceStatus.checkedInAt && (
                              <span className="text-xs text-gray-400 ml-1">
                                since {new Date(attendanceStatus.checkedInAt).toLocaleTimeString()}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-gray-500/20 text-gray-300 text-xs font-semibold border border-gray-500/50">
                            <LogOut className="h-3 w-3" />
                            Checked Out
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  {canEdit() && (
                    <button
                      className="mt-3 px-4 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition"
                      onClick={openEditModal}
                    >
                      Edit User
                    </button>
                  )}
                </div>
                <button
                  onClick={() => {
                    fetchAttendanceHistory();
                    setShowHistoryModal(true);
                  }}
                  className="px-4 py-2 glass-card rounded-xl border border-purple-500/20 hover:border-purple-500/50 transition-all flex items-center gap-2 text-white font-semibold"
                >
                  <History className="h-4 w-4" />
                  View History
                </button>
              </div>
            </motion.div>
      {/* Edit User Modal */}
      {editModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-gray-900 text-white rounded-2xl p-8 w-full max-w-md shadow-lg relative">
            <button className="absolute top-2 right-2 text-gray-400 hover:text-gray-200 text-2xl font-bold" onClick={() => setEditModalOpen(false)}>&times;</button>
            <h2 className="text-xl font-bold mb-4 text-white">Edit User</h2>
            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-1 text-gray-200">Role</label>
                <select
                  name="role"
                  value={editForm.role}
                  onChange={handleEditChange}
                  className="w-full px-3 py-2 border border-gray-700 rounded-lg focus:outline-none bg-gray-800 text-white"
                  required
                >
                  <option value="Employee">Employee</option>
                  <option value="Manager">Manager</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1 text-gray-200">Manager</label>
                <select
                  name="managerId"
                  value={editForm.managerId}
                  onChange={handleEditChange}
                  className="w-full px-3 py-2 border border-gray-700 rounded-lg focus:outline-none bg-gray-800 text-white"
                  required
                >
                  <option value="">Select manager</option>
                  {managers.map((m) => (
                    <option key={m.id || m._id} value={m.id || m._id}>{m.name}</option>
                  ))}
                </select>
              </div>
              {editError && <div className="text-red-400 text-sm">{editError}</div>}
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 transition disabled:opacity-50"
                disabled={editLoading}
              >
                {editLoading ? "Saving..." : "Save Changes"}
              </button>
            </form>
          </div>
        </div>
      )}

            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                {
                  label: "Total Tasks",
                  value: stats.totalTasks,
                  icon: BarChart3,
                  color: "from-blue-500 to-cyan-500",
                  bgColor: "from-blue-500/10 to-cyan-500/10",
                },
                {
                  label: "Completed",
                  value: stats.completedTasks,
                  icon: CheckCircle,
                  color: "from-green-500 to-emerald-500",
                  bgColor: "from-green-500/10 to-emerald-500/10",
                },
                {
                  label: "Completion Rate",
                  value: `${stats.completionRate.toFixed(1)}%`,
                  icon: TrendingUp,
                  color: "from-purple-500 to-pink-500",
                  bgColor: "from-purple-500/10 to-pink-500/10",
                },
                {
                  label: "Avg. Completion Time",
                  value: `${stats.averageCompletionTime.toFixed(1)}h`,
                  icon: Clock,
                  color: "from-orange-500 to-red-500",
                  bgColor: "from-orange-500/10 to-red-500/10",
                },
              ].map((metric, index) => {
                const Icon = metric.icon;
                return (
                  <motion.div
                    key={metric.label}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.3 + index * 0.1 }}
                    className="glass-card rounded-2xl border border-purple-500/20 p-6 hover:border-purple-500/40 transition-all"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className={`p-3 rounded-xl bg-gradient-to-br ${metric.color} glow-purple`}>
                        <Icon className="h-6 w-6 text-white" />
                      </div>
                    </div>
                    <div className="text-3xl font-bold text-white mb-1">{metric.value}</div>
                    <div className="text-sm text-gray-400">{metric.label}</div>
                  </motion.div>
                );
              })}
            </div>

            {/* Detailed Statistics */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.7 }}
                className="glass-card rounded-2xl border border-purple-500/20 p-6"
              >
                <h3 className="text-xl font-bold text-white mb-6">Task Status Breakdown</h3>
                <div className="space-y-4">
                  {[
                    { label: "Pending", value: stats.pendingTasks, color: "bg-yellow-500" },
                    { label: "In Progress", value: stats.inProgressTasks, color: "bg-blue-500" },
                    { label: "Completed", value: stats.completedTasks, color: "bg-green-500" },
                    { label: "Overdue", value: stats.overdueTasks, color: "bg-red-500" },
                  ].map((status) => (
                    <div key={status.label}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-gray-300">{status.label}</span>
                        <span className="text-white font-semibold">{status.value}</span>
                      </div>
                      <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${status.color} transition-all duration-500`}
                          style={{
                            width: stats.totalTasks > 0 ? `${(status.value / stats.totalTasks) * 100}%` : "0%",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.8 }}
                className="glass-card rounded-2xl border border-purple-500/20 p-6"
              >
                <h3 className="text-xl font-bold text-white mb-6">Activity Overview</h3>
                <div className="space-y-4">
                  {[
                    { label: "Tasks Created", value: stats.tasksCreated, icon: BarChart3 },
                    { label: "Tasks Assigned", value: stats.tasksAssigned, icon: CheckCircle },
                    { label: "Total Comments", value: stats.totalComments, icon: MessageSquare },
                    { label: "Active Days", value: stats.activeDays, icon: Calendar },
                  ].map((activity) => {
                    const Icon = activity.icon;
                    return (
                      <div key={activity.label} className="flex items-center justify-between p-3 rounded-lg bg-white/5">
                        <div className="flex items-center gap-3">
                          <Icon className="h-5 w-5 text-purple-400" />
                          <span className="text-gray-300">{activity.label}</span>
                        </div>
                        <span className="text-white font-bold text-lg">{activity.value}</span>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            </div>
          </>
        )}

        {/* Attendance History Modal */}
        <AnimatePresence>
          {showHistoryModal && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => setShowHistoryModal(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="glass-card rounded-2xl border border-purple-500/20 p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto"
              >
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className="text-2xl font-bold text-white">Check-in History</h2>
                    <p className="text-sm text-gray-400 mt-1">{stats?.userName}</p>
                  </div>
                  <button
                    onClick={() => setShowHistoryModal(false)}
                    className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                  >
                    <X className="h-5 w-5 text-gray-400" />
                  </button>
                </div>

                {loadingAttendance ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent" />
                  </div>
                ) : attendanceHistory.length === 0 ? (
                  <div className="text-center py-12 text-gray-400">No check-in history found.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="text-xs text-gray-400 border-b border-purple-500/20">
                          <th className="py-3 pr-4">Date</th>
                          <th className="py-3 pr-4">Check-in</th>
                          <th className="py-3 pr-4">Check-out</th>
                          <th className="py-3 pr-4">Hours</th>
                          <th className="py-3 pr-4">Status</th>
                          <th className="py-3 pr-4">Location</th>
                        </tr>
                      </thead>
                      <tbody className="text-sm text-gray-200">
                        {attendanceHistory.map((record) => (
                          <tr
                            key={record.id}
                            className="border-b border-purple-500/10 hover:bg-white/5 transition-colors"
                          >
                            <td className="py-3 pr-4">
                              {new Date(record.checkedInAt).toLocaleDateString()}
                            </td>
                            <td className="py-3 pr-4">
                              {new Date(record.checkedInAt).toLocaleTimeString()}
                            </td>
                            <td className="py-3 pr-4">
                              {record.checkedOutAt
                                ? new Date(record.checkedOutAt).toLocaleTimeString()
                                : "-"}
                            </td>
                            <td className="py-3 pr-4">
                              {record.workingHours
                                ? `${record.workingHours.toFixed(2)}h`
                                : "-"}
                            </td>
                            <td className="py-3 pr-4">
                              {record.status === "CHECKED_IN" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-green-500/20 text-green-300 text-xs font-semibold border border-green-500/50">
                                  <CheckCircle className="h-3 w-3" />
                                  Checked In
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-gray-500/20 text-gray-300 text-xs font-semibold border border-gray-500/50">
                                  Checked Out
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-4">
                              {record.locationText ? (
                                <span className="text-xs text-gray-400">{record.locationText}</span>
                              ) : record.latitude && record.longitude ? (
                                <a
                                  href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-purple-400 hover:underline"
                                >
                                  View on map
                                </a>
                              ) : (
                                <span className="text-xs text-gray-500">-</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

