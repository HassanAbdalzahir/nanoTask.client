"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import { User } from "@/types/user";
import { Search, Users as UsersIcon, Building, Sparkles, Crown } from "lucide-react";
import axios from "@/lib/axios";
import UserList from "@/components/UserList";
import { initializeSocket } from "@/lib/socket";
import { UserWithStatus } from "@/types/loginLog";

export default function UsersPage() {
  const { isAuthenticated, workspace, user } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [usersWithStatus, setUsersWithStatus] = useState<UserWithStatus[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserWithStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  const filterUsers = useCallback(() => {
    // Use usersWithStatus if available, otherwise fall back to users
    const usersToFilter = usersWithStatus.length > 0 ? usersWithStatus : users;
    
    if (!usersToFilter || !Array.isArray(usersToFilter)) {
      setFilteredUsers([]);
      return;
    }

    let filtered = usersToFilter as any[];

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
                  className="w-full pl-12 pr-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15 text-base"
                />
              </div>
            </div>

            {/* Role Filter */}
            <div className="flex items-center gap-3">
              <UsersIcon className="h-5 w-5 text-purple-400 flex-shrink-0" />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15 text-base min-w-[180px]"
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
          <UserList users={filteredUsers} />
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
      </div>
    </div>
  );
}
