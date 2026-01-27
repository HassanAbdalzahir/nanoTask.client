"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { LoginLog } from "@/types/loginLog";
import { User } from "@/types/user";
import {
  Clock,
  CheckCircle,
  XCircle,
  Filter,
  RefreshCw,
  Sparkles,
  Shield,
  Globe,
  Monitor,
  Eye,
  X,
} from "lucide-react";
import axios from "@/lib/axios";
import { parseApiError } from "@/utils/apiError";
import { useNotificationStore } from "@/store/notificationStore";
import { format } from "date-fns";

export default function LoginLogsPage() {
  const { user, isAuthenticated } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const router = useRouter();
  const [logs, setLogs] = useState<LoginLog[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [pagination, setPagination] = useState({
    total: 0,
    limit: 50,
    offset: 0,
  });
  const [filters, setFilters] = useState({
    userId: "",
    success: "",
  });
  const [selectedLog, setSelectedLog] = useState<LoginLog | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const fetchUsers = useCallback(async () => {
    if (user?.role === "CEO") {
      try {
        const response = await axios.get("/users");
        const usersData = response.data.data?.users || response.data.users || [];
        setUsers(Array.isArray(usersData) ? usersData : []);
      } catch (err) {
        console.error("Failed to fetch users:", err);
      }
    } else if (user?.role === "Manager") {
      try {
        const response = await axios.get("/users/subordinates");
        const usersData = response.data.data?.subordinates || response.data.subordinates || [];
        setUsers(Array.isArray(usersData) ? usersData : []);
      } catch (err) {
        console.error("Failed to fetch subordinates:", err);
      }
    }
  }, [user?.role]);

  const fetchLogs = useCallback(async () => {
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
      if (filters.success !== "") {
        params.append("success", filters.success);
      }

      const response = await axios.get(`/login-logs?${params.toString()}`);
      const logsData = response.data.data || [];
      const paginationData = response.data.pagination || {};

      setLogs(Array.isArray(logsData) ? logsData : []);
      setPagination({
        ...pagination,
        ...paginationData,
      });
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      const errorMessage = message || "Failed to load login logs";
      setError(errorMessage);
      addNotification({
        type: "error",
        title: "Failed to Load Login Logs",
        message: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, addNotification]);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    fetchUsers();
  }, [isAuthenticated, router, fetchUsers]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchLogs();
    }
  }, [isAuthenticated, fetchLogs]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPagination((prev) => ({ ...prev, offset: 0 }));
  };

  const handlePageChange = (newOffset: number) => {
    setPagination((prev) => ({ ...prev, offset: newOffset }));
  };

  const handleViewDetails = (log: LoginLog) => {
    setSelectedLog(log);
    setShowDetails(true);
  };

  if (!isAuthenticated) {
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
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6"
        >
          <div>
            <h1 className="text-4xl sm:text-5xl font-bold text-gradient mb-2">
              Login Logs
            </h1>
            <p className="text-lg text-gray-400">
              View login attempt history and security logs
            </p>
          </div>
          <motion.button
            whileHover={{ scale: 1.05, y: -2 }}
            whileTap={{ scale: 0.95 }}
            onClick={fetchLogs}
            className="inline-flex items-center gap-2 px-6 py-3 glass-card rounded-xl text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all"
          >
            <RefreshCw className="h-5 w-5" />
            Refresh
          </motion.button>
        </motion.div>

        {/* Filters */}
        {(user?.role === "CEO" || user?.role === "Manager") && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="glass-card rounded-2xl border border-purple-500/20 p-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* User Filter */}
              {users.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-300">
                    Filter by User
                  </label>
                  <div className="relative">
                    <Filter className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 z-10" />
                    <select
                      value={filters.userId}
                      onChange={(e) => handleFilterChange("userId", e.target.value)}
                      className="w-full pl-12 pr-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15"
                    >
                      <option value="" className="bg-gray-800">All Users</option>
                      {users.map((u) => {
                        const userId = ("id" in u ? (u as { id: string }).id : undefined) || ("_id" in u ? (u as { _id: string })._id : undefined) || "";
                        return (
                          <option key={userId} value={userId} className="bg-gray-800">
                            {u.name} ({u.email})
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>
              )}

              {/* Success Filter */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-gray-300">
                  Filter by Status
                </label>
                <select
                  value={filters.success}
                  onChange={(e) => handleFilterChange("success", e.target.value)}
                  className="w-full px-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15"
                >
                  <option value="" className="bg-gray-800">All Attempts</option>
                  <option value="true" className="bg-gray-800">Successful Only</option>
                  <option value="false" className="bg-gray-800">Failed Only</option>
                </select>
              </div>
            </div>
          </motion.div>
        )}

        {/* Results Summary */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="glass-card rounded-xl px-6 py-3 border border-purple-500/20"
        >
          <span className="text-gray-300">
            Showing <span className="text-purple-400 font-semibold">{logs.length}</span> of{" "}
            <span className="text-purple-400 font-semibold">{pagination.total}</span> login attempts
          </span>
        </motion.div>

        {/* Loading State */}
        <AnimatePresence>
          {isLoading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center justify-center py-20"
            >
              <div className="relative">
                <div className="animate-spin rounded-full h-16 w-16 border-4 border-purple-500 border-t-transparent glow-purple"></div>
                <Sparkles className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 h-8 w-8 text-purple-400 animate-pulse" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error State */}
        <AnimatePresence>
          {error && !isLoading && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card border-2 border-red-500/40 rounded-2xl p-5 bg-red-500/10"
            >
              <p className="text-sm text-red-400">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Logs Table */}
        {!isLoading && !error && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="glass-card rounded-2xl border border-purple-500/20 overflow-hidden"
          >
            {logs.length === 0 ? (
              <div className="text-center py-12">
                <Shield className="h-16 w-16 text-gray-600 mx-auto opacity-50 mb-4" />
                <p className="text-gray-400">No login logs found</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-white/5 border-b border-purple-500/20">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider">
                        User
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider">
                        IP Address
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider">
                        User Agent
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider">
                        Failure Reason
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider">
                        Timestamp
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-semibold text-gray-300 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-500/10">
                    {logs.map((log, index) => (
                      <motion.tr
                        key={log.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="hover:bg-white/5 transition-colors cursor-pointer"
                        onClick={() => handleViewDetails(log)}
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          {log.success ? (
                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-green-500/20 text-green-300 border border-green-500/50">
                              <CheckCircle className="h-4 w-4" />
                              Success
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-red-500/20 text-red-300 border border-red-500/50">
                              <XCircle className="h-4 w-4" />
                              Failed
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-white font-medium">
                            {log.user?.name || log.email}
                          </div>
                          {log.user && (
                            <div className="text-xs text-gray-400">{log.user.email}</div>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2 text-sm text-gray-300">
                            <Globe className="h-4 w-4 text-purple-400" />
                            {log.ipAddress || "N/A"}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2 text-sm text-gray-300 max-w-md truncate">
                            <Monitor className="h-4 w-4 text-purple-400 flex-shrink-0" />
                            <span className="truncate">{log.userAgent || "N/A"}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-300">
                            {log.failureReason || "-"}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-2 text-sm text-gray-300">
                            <Clock className="h-4 w-4 text-purple-400" />
                            {format(new Date(log.createdAt), "MMM dd, yyyy HH:mm:ss")}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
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
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {pagination.total > pagination.limit && (
              <div className="px-6 py-4 border-t border-purple-500/20 flex items-center justify-between">
                <div className="text-sm text-gray-400">
                  Page {Math.floor(pagination.offset / pagination.limit) + 1} of{" "}
                  {Math.ceil(pagination.total / pagination.limit)}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handlePageChange(Math.max(0, pagination.offset - pagination.limit))}
                    disabled={pagination.offset === 0}
                    className="px-4 py-2 glass-card rounded-lg text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => handlePageChange(pagination.offset + pagination.limit)}
                    disabled={pagination.offset + pagination.limit >= pagination.total}
                    className="px-4 py-2 glass-card rounded-lg text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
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
                <h2 className="text-2xl font-bold text-white">Login Log Details</h2>
                <button
                  onClick={() => setShowDetails(false)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="h-5 w-5 text-gray-400" />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Status</label>
                  {selectedLog.success ? (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-green-500/20 text-green-300 border border-green-500/50">
                      <CheckCircle className="h-4 w-4" />
                      Success
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-red-500/20 text-red-300 border border-red-500/50">
                      <XCircle className="h-4 w-4" />
                      Failed
                    </span>
                  )}
                </div>

                <div>
                  <label className="text-xs text-gray-400 mb-1 block">User</label>
                  {selectedLog.user ? (
                    <div>
                      <p className="text-white font-semibold">{selectedLog.user.name}</p>
                      <p className="text-sm text-gray-400">{selectedLog.user.email}</p>
                    </div>
                  ) : (
                    <p className="text-white">{selectedLog.email}</p>
                  )}
                </div>

                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Email</label>
                  <p className="text-white">{selectedLog.email}</p>
                </div>

                <div>
                  <label className="text-xs text-gray-400 mb-1 block">IP Address</label>
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-purple-400" />
                    <p className="text-white font-mono">{selectedLog.ipAddress || "N/A"}</p>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-gray-400 mb-1 block">User Agent</label>
                  <div className="flex items-center gap-2">
                    <Monitor className="h-4 w-4 text-purple-400" />
                    <p className="text-white break-all">{selectedLog.userAgent || "N/A"}</p>
                  </div>
                </div>

                {selectedLog.failureReason && (
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Failure Reason</label>
                    <div className="glass-card rounded-xl border border-red-500/20 p-4 bg-red-500/10">
                      <p className="text-red-300">{selectedLog.failureReason}</p>
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs text-gray-400 mb-1 block">Timestamp</label>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-purple-400" />
                    <p className="text-white">{format(new Date(selectedLog.createdAt), "PPpp")}</p>
                  </div>
                </div>

                {selectedLog.user && (
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">User ID</label>
                    <p className="text-white font-mono text-sm">{selectedLog.user.id || selectedLog.userId || "N/A"}</p>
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

