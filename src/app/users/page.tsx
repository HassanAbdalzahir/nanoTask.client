"use client";

import { useState, useEffect, useCallback } from "react";
import UsersTabs from "./UsersTabs";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { User } from "@/types/user";
import { Search, Users as UsersIcon, Building, Sparkles, Crown } from "lucide-react";
import axios from "@/lib/axios";
import UserList from "@/components/UserList";
import { initializeSocket } from "@/lib/socket";
import { UserWithStatus } from "@/types/loginLog";
import { AttendanceRecord, AttendanceStats, AttendanceCurrentStatus } from "@/types/attendance";
import { Clock, TrendingUp, AlertTriangle, CheckCircle2, X } from "lucide-react";

type UserIdLike = { id?: string; _id?: string; name: string };
const getId = (u: UserIdLike): string => (u.id && typeof u.id === "string" ? u.id : "") || (u._id && typeof u._id === "string" ? u._id : "") || "";

export default function UsersPage() {
  const { isAuthenticated, workspace, user } = useAuthStore();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [usersWithStatus, setUsersWithStatus] = useState<UserWithStatus[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserWithStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<"status" | "attendance">("status");

  const canSeeAttendanceTab =
    user?.role === "CEO" || user?.role === "Manager" || user?.canViewAllAttendance === true;

  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [attendanceStats, setAttendanceStats] = useState<AttendanceStats | null>(null);
  const [attendanceIsLoading, setAttendanceIsLoading] = useState(false);
  const [attendanceError, setAttendanceError] = useState("");
  const [attendanceFrom, setAttendanceFrom] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10); // YYYY-MM-DD
  });
  const [attendanceTo, setAttendanceTo] = useState(() => {
    const d = new Date();
    return d.toISOString().slice(0, 10);
  });
  const [attendanceUserId, setAttendanceUserId] = useState<string>("");
  const [userAttendanceStatuses, setUserAttendanceStatuses] = useState<Record<string, AttendanceCurrentStatus>>({});
  const [selectedUserHistory, setSelectedUserHistory] = useState<{ userId: string; userName: string } | null>(null);
  const [userHistoryRecords, setUserHistoryRecords] = useState<AttendanceRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const filterUsers = useCallback(() => {
    // Use usersWithStatus if available, otherwise fall back to users
    const usersToFilter = usersWithStatus.length > 0 ? usersWithStatus : users;
    
    if (!usersToFilter || !Array.isArray(usersToFilter)) {
      setFilteredUsers([]);
      return;
    }

    let filtered: UserWithStatus[] = usersToFilter as UserWithStatus[];

    if (searchTerm) {
      filtered = filtered.filter(
        (user) =>
          user.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          user.email?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (roleFilter !== "all") {
      filtered = filtered.filter((user) => user.role === roleFilter);
    }

    setFilteredUsers(filtered);
  }, [usersWithStatus, users, searchTerm, roleFilter]);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    if (user) {
      const token = localStorage.getItem("accessToken");
      if (token) {
        const socket = initializeSocket(token);
        socket.on("user:created", () => {
          silentUpdateUsers();
        });
      }
    }

    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, router]);

  const silentUpdateUsers = useCallback(async () => {
    try {
      // Fetch users with status
      const statusResponse = await axios.get("/login-logs/users-status?activeMinutes=5");
      const statusData = statusResponse.data.data || [];
      const fetchedUsersWithStatus = Array.isArray(statusData) ? statusData : [];
      setUsersWithStatus(fetchedUsersWithStatus);

      // Also fetch regular users for compatibility
      let response;
      if (user?.role === "CEO") {
        response = await axios.get("/users");
        const usersData = response.data.data?.users || [];
        const fetchedUsers = Array.isArray(usersData) ? usersData : [];
        setUsers(fetchedUsers);
      } else if (user?.role === "Manager") {
        response = await axios.get("/users/subordinates");
        const usersData = response.data.data?.subordinates || [];
        const fetchedUsers = Array.isArray(usersData) ? usersData : [];
        setUsers(fetchedUsers);
      } else {
        setUsers([]);
      }
    } catch {
      // Silent fail
    }
  }, [user?.role]);

  useEffect(() => {
    filterUsers();
  }, [filterUsers]);

  const fetchUsers = async () => {
    try {
      setIsLoading(true);

      // Fetch users with online/offline status
      const statusResponse = await axios.get("/login-logs/users-status?activeMinutes=5");
      const statusData = statusResponse.data.data || [];
      const fetchedUsersWithStatus = Array.isArray(statusData) ? statusData : [];
      setUsersWithStatus(fetchedUsersWithStatus);

      // Also fetch regular users for compatibility
      let response;
      if (user?.role === "CEO") {
        response = await axios.get("/users");
        const usersData = response.data.data?.users || [];
        const fetchedUsers = Array.isArray(usersData) ? usersData : [];
        setUsers(fetchedUsers);
      } else if (user?.role === "Manager") {
        response = await axios.get("/users/subordinates");
        const usersData = response.data.data?.subordinates || [];
        const fetchedUsers = Array.isArray(usersData) ? usersData : [];
        setUsers(fetchedUsers);
      } else {
        setUsers([]);
        setError("Access denied. Only managers can view users.");
      }
    } catch {
      setError("Failed to load users");
      setUsers([]);
      setUsersWithStatus([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchUserAttendanceStatuses = useCallback(async () => {
    if (!canSeeAttendanceTab) return;
    try {
      const statuses: Record<string, AttendanceCurrentStatus> = {};
      const usersToCheck = usersWithStatus.length > 0 ? usersWithStatus : users;
      
      await Promise.all(
        usersToCheck.map(async (u) => {
          const userId = getId(u);
          if (!userId) return;
          
          try {
            const res = await axios.get(`/attendance/status?userId=${userId}`);
            const status = res.data?.data || null;
            if (status) {
              statuses[userId] = status;
            }
          } catch {
            // User might not have any attendance records
            statuses[userId] = {
              status: "CHECKED_OUT",
              checkedInAt: null,
              checkedOutAt: null,
              workingHours: null,
              isBreak: false,
              onBreak: false,
            };
          }
        })
      );
      
      setUserAttendanceStatuses(statuses);
    } catch (err) {
      console.error("Failed to fetch attendance statuses:", err);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canSeeAttendanceTab, usersWithStatus, users]);

  const fetchAttendance = useCallback(async () => {
    if (!canSeeAttendanceTab) return;
    try {
      setAttendanceIsLoading(true);
      setAttendanceError("");

      const fromDate = attendanceFrom ? new Date(`${attendanceFrom}T00:00:00`) : undefined;
      const toDate = attendanceTo ? new Date(`${attendanceTo}T23:59:59.999`) : undefined;

      const params: Record<string, string> = {};
      if (fromDate) params.from = fromDate.toISOString();
      if (toDate) params.to = toDate.toISOString();
      if (attendanceUserId) params.userId = attendanceUserId;
      params.limit = "300";

      const res = await axios.get("/attendance", { params });
      const records =
        res.data.data?.records ||
        res.data.records ||
        res.data.data ||
        [];

      setAttendanceRecords(Array.isArray(records) ? records : []);
    } catch (err: unknown) {
      const { message } = (await import("@/utils/apiError")).parseApiError(err);
      setAttendanceError(message || "Failed to load attendance");
      setAttendanceRecords([]);
    } finally {
      setAttendanceIsLoading(false);
    }
  }, [canSeeAttendanceTab, attendanceFrom, attendanceTo, attendanceUserId]);

  const fetchAttendanceStats = useCallback(async () => {
    if (!canSeeAttendanceTab) return;
    try {
      const fromDate = attendanceFrom ? new Date(`${attendanceFrom}T00:00:00`) : undefined;
      const toDate = attendanceTo ? new Date(`${attendanceTo}T23:59:59.999`) : undefined;

      const params: Record<string, string> = {};
      if (fromDate) params.from = fromDate.toISOString();
      if (toDate) params.to = toDate.toISOString();
      if (attendanceUserId) params.userId = attendanceUserId;

      const res = await axios.get("/attendance/stats", { params });
      const stats = res.data?.data || null;
      setAttendanceStats(stats);
    } catch (err: unknown) {
      console.error("Failed to load attendance stats:", err);
      setAttendanceStats(null);
    }
  }, [canSeeAttendanceTab, attendanceFrom, attendanceTo, attendanceUserId]);

  useEffect(() => {
    if (activeTab === "attendance") {
      fetchAttendance();
      fetchAttendanceStats();
    } else if (activeTab === "status") {
      fetchUserAttendanceStatuses();
    }
  }, [activeTab, fetchAttendance, fetchAttendanceStats, fetchUserAttendanceStatuses]);

  const fetchUserHistory = useCallback(async (userId: string) => {
    if (!selectedUserHistory) return;
    try {
      setLoadingHistory(true);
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

      setUserHistoryRecords(Array.isArray(records) ? records : []);
    } catch (err: unknown) {
      console.error("Failed to load user history:", err);
      setUserHistoryRecords([]);
    } finally {
      setLoadingHistory(false);
    }
  }, [selectedUserHistory]);

  useEffect(() => {
    if (selectedUserHistory) {
      fetchUserHistory(selectedUserHistory.userId);
    }
  }, [selectedUserHistory, fetchUserHistory]);

  const getRoleCount = (role: string) => {
    if (!users || !Array.isArray(users)) {
      return 0;
    }
    return users.filter((user) => user.role === role).length;
  };

  if (!isAuthenticated) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen cosmic-gradient">
        <motion.div
          className="relative"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
        >
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-purple-500 border-t-transparent glow-purple"></div>
          <Sparkles className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 h-8 w-8 text-purple-400 animate-pulse" />
        </motion.div>
      </div>
    );
  }

  const roleStats = [
    {
      role: "CEO",
      count: getRoleCount("CEO"),
      gradient: "from-yellow-500 to-orange-500",
      bgGradient: "from-yellow-500/10 to-orange-500/10",
      icon: Crown,
    },
    {
      role: "Manager",
      count: getRoleCount("Manager"),
      gradient: "from-blue-500 to-cyan-500",
      bgGradient: "from-blue-500/10 to-cyan-500/10",
      icon: UsersIcon,
    },
    {
      role: "Employee",
      count: getRoleCount("Employee"),
      gradient: "from-green-500 to-emerald-500",
      bgGradient: "from-green-500/10 to-emerald-500/10",
      icon: UsersIcon,
    },
  ];

  return (
    <div className="min-h-screen cosmic-gradient pb-12">
      {/* Background decorations */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-0 right-0 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }} />
      </div>

      <div className="space-y-8 relative z-10">
        {/* Users Tabs Navigation */}
        <UsersTabs />
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-6"
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-4xl sm:text-5xl font-bold text-gradient mb-2">
                Team Members
              </h1>
              <p className="text-lg text-gray-400">
                View and manage all users under your supervision
              </p>
            </div>
            {workspace && (
              <div className="flex items-center gap-2 px-4 py-2 glass-card rounded-xl border border-purple-500/20">
                <Building className="h-5 w-5 text-purple-400" />
                <span className="text-sm text-gray-300 font-medium">{workspace.name}</span>
              </div>
            )}
          </div>
        </motion.div>

        {/* Tabs */}
        {canSeeAttendanceTab && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="glass-card rounded-2xl border border-purple-500/20 overflow-hidden"
          >
            <div className="border-b border-purple-500/20 bg-white/5">
              <nav className="flex space-x-1 px-6">
                {[
                  { id: "status", label: "Users Status" },
                  { id: "attendance", label: `Attendance (${attendanceRecords.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as typeof activeTab)}
                    className={`relative px-6 py-4 font-semibold text-sm transition-all ${
                      activeTab === tab.id
                        ? "text-purple-400"
                        : "text-gray-400 hover:text-gray-300"
                    }`}
                  >
                    {tab.label}
                    {activeTab === tab.id && (
                      <motion.div
                        layoutId="usersActiveTab"
                        className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-purple-500 to-blue-500"
                      />
                    )}
                  </button>
                ))}
              </nav>
            </div>
          </motion.div>
        )}

        {activeTab === "attendance" && canSeeAttendanceTab ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-6"
          >
            {/* Attendance Filters */}
            <div className="glass-card rounded-2xl border border-purple-500/20 p-6">
              <div className="flex flex-col lg:flex-row gap-4 lg:items-end">
                <div className="flex-1">
                  <label className="block text-xs text-gray-400 mb-1">From</label>
                  <input
                    type="date"
                    value={attendanceFrom}
                    onChange={(e) => setAttendanceFrom(e.target.value)}
                    className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs text-gray-400 mb-1">To</label>
                  <input
                    type="date"
                    value={attendanceTo}
                    onChange={(e) => setAttendanceTo(e.target.value)}
                    className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs text-gray-400 mb-1">User</label>
                  <select
                    value={attendanceUserId}
                    onChange={(e) => setAttendanceUserId(e.target.value)}
                    className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  >
                    <option value="" className="bg-gray-800">All</option>
                    {((usersWithStatus.length > 0 ? usersWithStatus : users) as UserIdLike[]).map((u) => {
                      const id = getId(u);
                      if (!id) return null;
                      return (
                        <option key={id} value={id} className="bg-gray-800">
                          {u.name}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      fetchAttendance();
                      fetchAttendanceStats();
                    }}
                    className="px-5 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all"
                  >
                    Apply
                  </button>
                  <button
                    onClick={() => {
                      const d = new Date().toISOString().slice(0, 10);
                      setAttendanceFrom(d);
                      setAttendanceTo(d);
                      setAttendanceUserId("");
                    }}
                    className="px-5 py-3 glass-card rounded-xl text-gray-900 dark:text-white font-semibold border border-gray-200 dark:border-purple-500/30 hover:border-purple-500/50 dark:hover:border-purple-500/50 transition-all"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>

            {/* Attendance Statistics Cards */}
            {attendanceStats && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="glass-card rounded-xl border border-purple-500/20 p-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Total Hours</p>
                      <p className="text-2xl font-bold text-white">{attendanceStats.totalHours.toFixed(1)}h</p>
                    </div>
                    <Clock className="h-8 w-8 text-purple-400" />
                  </div>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="glass-card rounded-xl border border-purple-500/20 p-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Avg Hours</p>
                      <p className="text-2xl font-bold text-white">{attendanceStats.averageHours.toFixed(1)}h</p>
                    </div>
                    <TrendingUp className="h-8 w-8 text-blue-400" />
                  </div>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="glass-card rounded-xl border border-purple-500/20 p-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Sessions</p>
                      <p className="text-2xl font-bold text-white">{attendanceStats.totalSessions}</p>
                    </div>
                    <CheckCircle2 className="h-8 w-8 text-green-400" />
                  </div>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="glass-card rounded-xl border border-purple-500/20 p-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Late Arrivals</p>
                      <p className="text-2xl font-bold text-white">{attendanceStats.lateArrivals}</p>
                    </div>
                    <AlertTriangle className="h-8 w-8 text-yellow-400" />
                  </div>
                </motion.div>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="glass-card rounded-xl border border-purple-500/20 p-4"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-gray-400 mb-1">Early Departures</p>
                      <p className="text-2xl font-bold text-white">{attendanceStats.earlyDepartures}</p>
                    </div>
                    <AlertTriangle className="h-8 w-8 text-orange-400" />
                  </div>
                </motion.div>
              </div>
            )}

            {/* Attendance Table */}
            <div className="glass-card rounded-2xl border border-purple-500/20 p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-white">Attendance Records</h2>
                <div className="text-sm text-gray-400">
                  {attendanceIsLoading ? "Loading..." : `${attendanceRecords.length} record(s)`}
                </div>
              </div>

              {attendanceError && (
                <div className="glass-card border-2 border-red-500/40 rounded-2xl p-5 bg-red-500/10 mb-4">
                  <p className="text-sm text-red-300">{attendanceError}</p>
                </div>
              )}

              {attendanceIsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent" />
                </div>
              ) : attendanceRecords.length === 0 ? (
                <div className="text-center py-12 text-gray-400">No attendance records found.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="text-xs text-gray-400 border-b border-purple-500/20">
                        <th className="py-3 pr-4">User</th>
                        <th className="py-3 pr-4">Role</th>
                        <th className="py-3 pr-4">Check In</th>
                        <th className="py-3 pr-4">Check Out</th>
                        <th className="py-3 pr-4">Hours</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 pr-4">Location</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm text-gray-200">
                      {attendanceRecords.map((r) => {
                        const hasCoords = typeof r.latitude === "number" && typeof r.longitude === "number";
                        const mapUrl = hasCoords ? `https://www.google.com/maps?q=${r.latitude},${r.longitude}` : "";
                        const isCheckedIn = r.status === "CHECKED_IN";
                        return (
                          <tr key={r.id} className="border-b border-purple-500/10">
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-white">{r.user?.name || r.userId}</div>
                              <div className="text-xs text-gray-400">{r.user?.email}</div>
                            </td>
                            <td className="py-3 pr-4">{r.user?.role}</td>
                            <td className="py-3 pr-4">
                              {r.checkedInAt ? (
                                <div>
                                  <div>{new Date(r.checkedInAt).toLocaleDateString()}</div>
                                  <div className="text-xs text-gray-400">
                                    {new Date(r.checkedInAt).toLocaleTimeString()}
                                  </div>
                                </div>
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="py-3 pr-4">
                              {r.checkedOutAt ? (
                                <div>
                                  <div>{new Date(r.checkedOutAt).toLocaleDateString()}</div>
                                  <div className="text-xs text-gray-400">
                                    {new Date(r.checkedOutAt).toLocaleTimeString()}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-gray-500">-</span>
                              )}
                            </td>
                            <td className="py-3 pr-4">
                              {r.workingHours !== null && r.workingHours !== undefined ? (
                                <span className="font-semibold">{r.workingHours.toFixed(2)}h</span>
                              ) : isCheckedIn ? (
                                <span className="text-gray-500">In progress</span>
                              ) : (
                                <span className="text-gray-500">-</span>
                              )}
                            </td>
                            <td className="py-3 pr-4">
                              {isCheckedIn ? (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-green-500/20 text-green-400 border border-green-500/30">
                                  <div className="w-1.5 h-1.5 bg-green-400 rounded-full animate-pulse" />
                                  Checked In
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-gray-500/20 text-gray-400 border border-gray-500/30">
                                  <div className="w-1.5 h-1.5 bg-gray-400 rounded-full" />
                                  Checked Out
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-4">
                              {r.locationText ? (
                                <div className="text-gray-300 text-xs mb-1">{r.locationText}</div>
                              ) : null}
                              {hasCoords ? (
                                <a
                                  href={mapUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-purple-400 hover:text-purple-300 text-xs font-semibold"
                                >
                                  Open map →
                                </a>
                              ) : (
                                <div className="text-xs text-gray-500">No coordinates</div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        ) : (
          <>
        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-6"
        >
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Search */}
            <div className="flex-1">
              <div className="relative group">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 z-10" />
                <input
                  type="text"
                  placeholder="Search users..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-gray-50 dark:hover:bg-white/15 text-base"
                />
              </div>
            </div>

            {/* Role Filter */}
            <div className="flex items-center gap-3">
              <UsersIcon className="h-5 w-5 text-purple-400 flex-shrink-0" />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-gray-50 dark:hover:bg-white/15 text-base min-w-[180px]"
              >
                <option value="all" className="bg-gray-800">All Roles</option>
                <option value="CEO" className="bg-gray-800">CEO ({getRoleCount("CEO")})</option>
                <option value="Manager" className="bg-gray-800">Manager ({getRoleCount("Manager")})</option>
                <option value="Employee" className="bg-gray-800">Employee ({getRoleCount("Employee")})</option>
              </select>
            </div>
          </div>
        </motion.div>

        {/* User Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {roleStats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.role}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                whileHover={{ y: -5, scale: 1.02 }}
                className="glass-card rounded-2xl border border-purple-500/20 hover:border-purple-500/40 p-6 transition-all group relative overflow-hidden"
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${stat.bgGradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-400 mb-2">
                      {stat.role}
                    </p>
                    <p className="text-3xl font-bold text-white">
                      {stat.count}
                    </p>
                  </div>
                  <div className={`p-4 rounded-xl bg-gradient-to-br ${stat.gradient} glow-purple`}>
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Users List */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
        >
          <UserList 
            users={filteredUsers} 
            attendanceStatuses={userAttendanceStatuses}
            onViewHistory={(userId, userName) => setSelectedUserHistory({ userId, userName })}
          />
        </motion.div>

        {/* Error Message */}
        <AnimatePresence>
          {error && (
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
          </>
        )}

        {/* User History Modal */}
        {selectedUserHistory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setSelectedUserHistory(null)}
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
                  <p className="text-sm text-gray-400 mt-1">{selectedUserHistory.userName}</p>
                </div>
                <button
                  onClick={() => setSelectedUserHistory(null)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                >
                  <X className="h-5 w-5 text-gray-400" />
                </button>
              </div>

              {loadingHistory ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent" />
                </div>
              ) : userHistoryRecords.length === 0 ? (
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
                      {userHistoryRecords.map((record) => (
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
                                <CheckCircle2 className="h-3 w-3" />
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
      </div>
    </div>
  );
}
