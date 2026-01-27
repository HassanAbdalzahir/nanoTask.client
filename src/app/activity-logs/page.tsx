"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { ActivityLog, ActivityLogType } from "@/types/activityLog";
import { User } from "@/types/user";
import {
  Clock,
  Filter,
  RefreshCw,
  Shield,
  Eye,
  X,
  User as UserIcon,
  FileText,
  CheckCircle,
  XCircle,
  Info,
  AlertCircle,
} from "lucide-react";
import axios from "@/lib/axios";
import { parseApiError } from "@/utils/apiError";
import { useNotificationStore } from "@/store/notificationStore";

export default function ActivityLogsPage() {
  const { user, isAuthenticated } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const router = useRouter();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [total, setTotal] = useState(0);
  const [selectedLog, setSelectedLog] = useState<ActivityLog | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [filters, setFilters] = useState({
    userId: "",
    type: "",
    entityType: "",
    from: "",
    to: "",
  });
  const [pagination, setPagination] = useState({
    limit: 100,
    offset: 0,
  });

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    if (user?.role !== "CEO") {
      addNotification({
        type: "error",
        title: "Access Denied",
        message: "Only CEO can view activity logs",
        duration: 5000,
      });
      router.push("/dashboard");
      return;
    }
  }, [isAuthenticated, user, router, addNotification]);

  const fetchUsers = useCallback(async () => {
    if (user?.role === "CEO") {
      try {
        const response = await axios.get("/users");
        const usersData = response.data.data?.users || response.data.users || [];
        setUsers(Array.isArray(usersData) ? usersData : []);
      } catch (err) {
        console.error("Failed to fetch users:", err);
      }
    }
  }, [user?.role]);

  const fetchLogs = useCallback(async () => {
    if (user?.role !== "CEO") return;

    try {
      setIsLoading(true);
      setError("");

      const params = new URLSearchParams({
        limit: pagination.limit.toString(),
        offset: pagination.offset.toString(),
      });

      if (filters.userId) {
        params.append("userId", filters.userId);
      }
      if (filters.type) {
        params.append("type", filters.type);
      }
      if (filters.entityType) {
        params.append("entityType", filters.entityType);
      }
      if (filters.from) {
        params.append("from", new Date(filters.from).toISOString());
      }
      if (filters.to) {
        params.append("to", new Date(filters.to + "T23:59:59").toISOString());
      }

      const response = await axios.get(`/activity-logs?${params.toString()}`);
      const data = response.data.data || {};
      const logsData = data.activities || [];
      const totalCount = data.total || 0;

      setLogs(Array.isArray(logsData) ? logsData : []);
      setTotal(totalCount);
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      const errorMessage = message || "Failed to load activity logs";
      setError(errorMessage);
      addNotification({
        type: "error",
        title: "Failed to Load Activity Logs",
        message: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  }, [user?.role, filters, pagination, addNotification]);

  useEffect(() => {
    if (user?.role === "CEO" && isAuthenticated) {
      fetchUsers();
    }
  }, [user?.role, isAuthenticated, fetchUsers]);

  useEffect(() => {
    if (user?.role === "CEO" && isAuthenticated) {
      fetchLogs();
    }
  }, [user?.role, isAuthenticated, filters, pagination, fetchLogs]);

  const getActivityIcon = (type: ActivityLogType) => {
    switch (type) {
      case "TASK_CREATED":
      case "TASK_UPDATED":
      case "TASK_STATUS_CHANGED":
      case "TASK_ASSIGNED":
      case "TASK_COMMENT_ADDED":
        return FileText;
      case "USER_CREATED":
      case "USER_UPDATED":
      case "USER_DELETED":
        return UserIcon;
      case "ATTENDANCE_CHECK_IN":
      case "ATTENDANCE_CHECK_OUT":
        return Clock;
      case "PROJECT_CREATED":
      case "PROJECT_UPDATED":
      case "PROJECT_DELETED":
        return FileText;
      case "FORM_CREATED":
      case "FORM_RESPONSE_SUBMITTED":
        return FileText;
      case "LOGIN_SUCCESS":
        return CheckCircle;
      case "LOGIN_FAILED":
        return XCircle;
      case "ANNOUNCEMENT_CREATED":
      case "ANNOUNCEMENT_UPDATED":
      case "ANNOUNCEMENT_DELETED":
        return AlertCircle;
      default:
        return Info;
    }
  };

  const getActivityColor = (type: ActivityLogType) => {
    if (type.includes("TASK")) return "text-blue-400";
    if (type.includes("USER")) return "text-purple-400";
    if (type.includes("ATTENDANCE")) return "text-green-400";
    if (type.includes("PROJECT")) return "text-orange-400";
    if (type.includes("FORM")) return "text-cyan-400";
    if (type.includes("LOGIN")) return type.includes("SUCCESS") ? "text-green-400" : "text-red-400";
    if (type.includes("ANNOUNCEMENT")) return "text-yellow-400";
    return "text-gray-400";
  };

  const handleViewDetails = (log: ActivityLog) => {
    setSelectedLog(log);
    setShowDetails(true);
  };

  const resetFilters = () => {
    setFilters({
      userId: "",
      type: "",
      entityType: "",
      from: "",
      to: "",
    });
    setPagination({ limit: 100, offset: 0 });
  };

  if (!isAuthenticated || user?.role !== "CEO") {
    return null;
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
          className="glass-card rounded-2xl border border-purple-500/20 p-6"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-gradient-to-br from-purple-600 to-blue-600">
                <Shield className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-4xl sm:text-5xl font-bold text-gradient mb-2">Activity Logs</h1>
                <p className="text-lg text-gray-400">Complete workspace activity history</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={fetchLogs}
                disabled={isLoading}
                className="px-4 py-2 glass-card rounded-xl border border-purple-500/20 text-white font-semibold hover:border-purple-500/50 transition-all disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 inline mr-2 ${isLoading ? "animate-spin" : ""}`} />
                Refresh
              </motion.button>
            </div>
          </div>
        </motion.div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-6"
        >
          <div className="flex items-center gap-3 mb-4">
            <Filter className="h-5 w-5 text-purple-400" />
            <h2 className="text-xl font-bold text-white">Filters</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">User</label>
              <select
                value={filters.userId}
                onChange={(e) => setFilters({ ...filters, userId: e.target.value })}
                className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              >
                <option value="" className="bg-gray-800">All Users</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id} className="bg-gray-800">
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Activity Type</label>
              <select
                value={filters.type}
                onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              >
                <option value="" className="bg-gray-800">All Types</option>
                <option value="TASK_CREATED" className="bg-gray-800">Task Created</option>
                <option value="TASK_UPDATED" className="bg-gray-800">Task Updated</option>
                <option value="TASK_STATUS_CHANGED" className="bg-gray-800">Task Status Changed</option>
                <option value="USER_CREATED" className="bg-gray-800">User Created</option>
                <option value="USER_DELETED" className="bg-gray-800">User Deleted</option>
                <option value="ATTENDANCE_CHECK_IN" className="bg-gray-800">Check In</option>
                <option value="ATTENDANCE_CHECK_OUT" className="bg-gray-800">Check Out</option>
                <option value="PROJECT_CREATED" className="bg-gray-800">Project Created</option>
                <option value="LOGIN_SUCCESS" className="bg-gray-800">Login Success</option>
                <option value="LOGIN_FAILED" className="bg-gray-800">Login Failed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Entity Type</label>
              <select
                value={filters.entityType}
                onChange={(e) => setFilters({ ...filters, entityType: e.target.value })}
                className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              >
                <option value="" className="bg-gray-800">All Entities</option>
                <option value="Task" className="bg-gray-800">Task</option>
                <option value="User" className="bg-gray-800">User</option>
                <option value="Attendance" className="bg-gray-800">Attendance</option>
                <option value="Project" className="bg-gray-800">Project</option>
                <option value="Form" className="bg-gray-800">Form</option>
                <option value="Login" className="bg-gray-800">Login</option>
                <option value="Announcement" className="bg-gray-800">Announcement</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">From Date</label>
              <input
                type="date"
                value={filters.from}
                onChange={(e) => setFilters({ ...filters, from: e.target.value })}
                className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">To Date</label>
              <input
                type="date"
                value={filters.to}
                onChange={(e) => setFilters({ ...filters, to: e.target.value })}
                className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              />
            </div>
          </div>
          <div className="flex items-center gap-3 mt-4">
            <button
              onClick={fetchLogs}
              className="px-5 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all"
            >
              Apply Filters
            </button>
            <button
              onClick={resetFilters}
              className="px-5 py-3 glass-card rounded-xl text-gray-900 dark:text-white font-semibold border border-gray-200 dark:border-purple-500/30 hover:border-purple-500/50 transition-all"
            >
              Reset
            </button>
          </div>
        </motion.div>

        {/* Activity Logs Table */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-white">Activity History</h2>
            <div className="text-sm text-gray-400">
              {isLoading ? "Loading..." : `${total} total activities`}
            </div>
          </div>

          {error && (
            <div className="glass-card border-2 border-red-500/40 rounded-2xl p-5 bg-red-500/10 mb-4">
              <p className="text-sm text-red-300">{error}</p>
            </div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent" />
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-gray-400">No activity logs found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-xs text-gray-400 border-b border-purple-500/20">
                    <th className="py-3 pr-4">Time</th>
                    <th className="py-3 pr-4">Type</th>
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 pr-4">Activity</th>
                    <th className="py-3 pr-4">Entity</th>
                    <th className="py-3 pr-4">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-sm text-gray-200">
                  {logs.map((log) => {
                    const Icon = getActivityIcon(log.type);
                    const iconColor = getActivityColor(log.type);
                    return (
                      <tr
                        key={log.id}
                        className="border-b border-purple-500/10 hover:bg-white/5 transition-colors cursor-pointer"
                        onClick={() => handleViewDetails(log)}
                      >
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-gray-500" />
                            <span>{new Date(log.createdAt).toLocaleString()}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-2">
                            <Icon className={`h-4 w-4 ${iconColor}`} />
                            <span className="text-xs text-gray-400">{log.type.replace(/_/g, " ")}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          {log.userName ? (
                            <div>
                              <div className="font-semibold text-white">{log.userName}</div>
                              <div className="text-xs text-gray-400">{log.userEmail}</div>
                            </div>
                          ) : (
                            <span className="text-gray-500">System</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="max-w-md truncate">{log.description}</div>
                        </td>
                        <td className="py-3 pr-4">
                          {log.entityType && log.entityName ? (
                            <div>
                              <div className="text-xs text-gray-400">{log.entityType}</div>
                              <div className="font-semibold text-white">{log.entityName}</div>
                            </div>
                          ) : (
                            <span className="text-gray-500">-</span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleViewDetails(log);
                            }}
                            className="px-3 py-1.5 bg-purple-500/20 hover:bg-purple-500/30 rounded-lg text-purple-400 text-xs font-semibold transition-colors flex items-center gap-1"
                          >
                            <Eye className="h-3 w-3" />
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {!isLoading && logs.length > 0 && (
            <div className="flex items-center justify-between mt-6 pt-4 border-t border-purple-500/20">
              <div className="text-sm text-gray-400">
                Showing {pagination.offset + 1} - {Math.min(pagination.offset + pagination.limit, total)} of {total}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    if (pagination.offset > 0) {
                      setPagination({ ...pagination, offset: Math.max(0, pagination.offset - pagination.limit) });
                    }
                  }}
                  disabled={pagination.offset === 0}
                  className="px-4 py-2 glass-card rounded-xl border border-purple-500/20 text-white font-semibold hover:border-purple-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  onClick={() => {
                    if (pagination.offset + pagination.limit < total) {
                      setPagination({ ...pagination, offset: pagination.offset + pagination.limit });
                    }
                  }}
                  disabled={pagination.offset + pagination.limit >= total}
                  className="px-4 py-2 glass-card rounded-xl border border-purple-500/20 text-white font-semibold hover:border-purple-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Details Modal */}
      <AnimatePresence>
        {showDetails && selectedLog && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowDetails(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-card rounded-2xl border border-purple-500/20 p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-white">Activity Details</h2>
                <button
                  onClick={() => setShowDetails(false)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="h-5 w-5 text-gray-400" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Activity Type</label>
                  <div className="flex items-center gap-2">
                    {(() => {
                      const Icon = getActivityIcon(selectedLog.type);
                      const iconColor = getActivityColor(selectedLog.type);
                      return <Icon className={`h-5 w-5 ${iconColor}`} />;
                    })()}
                    <span className="text-white font-semibold">{selectedLog.type.replace(/_/g, " ")}</span>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Description</label>
                  <p className="text-white">{selectedLog.description}</p>
                </div>

                <div>
                  <label className="text-xs text-gray-400 mb-1 block">User</label>
                  {selectedLog.userName ? (
                    <div>
                      <p className="text-white font-semibold">{selectedLog.userName}</p>
                      <p className="text-sm text-gray-400">{selectedLog.userEmail}</p>
                    </div>
                  ) : (
                    <p className="text-gray-500">System</p>
                  )}
                </div>

                {selectedLog.entityType && (
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Entity</label>
                    <div>
                      <p className="text-xs text-gray-400">{selectedLog.entityType}</p>
                      <p className="text-white font-semibold">{selectedLog.entityName || "N/A"}</p>
                      {selectedLog.entityId && (
                        <p className="text-xs text-gray-500 font-mono mt-1">ID: {selectedLog.entityId}</p>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Timestamp</label>
                  <p className="text-white">{new Date(selectedLog.createdAt).toLocaleString()}</p>
                </div>

                {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 && (
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Additional Details</label>
                    <div className="glass-card rounded-xl border border-purple-500/20 p-4 bg-white/5">
                      <pre className="text-xs text-gray-300 overflow-x-auto">
                        {JSON.stringify(selectedLog.metadata, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
