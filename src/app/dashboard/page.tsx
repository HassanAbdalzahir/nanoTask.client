"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import { initializeSocket } from "@/lib/socket";
import { Task } from "@/types/task";
import { User } from "@/types/user";
import { Project } from "@/types/project";
import {
  CheckCircle,
  Clock,
  AlertCircle,
  Users,
  Plus,
  ClipboardList,
  TrendingUp,
  X,
  Sparkles,
  Megaphone,
} from "lucide-react";
import axios from "@/lib/axios";
import TaskTable from "@/components/TaskTable";
import UserList from "@/components/UserList";
import AssignTaskForm from "@/components/AssignTaskForm";
import CreateUserForm from "@/components/CreateUserForm";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import AnnouncementsList from "@/components/AnnouncementsList";
import AnnouncementForm from "@/components/AnnouncementForm";
import DashboardStatistics from "@/components/DashboardStatistics";
import { Announcement } from "@/types/announcement";
import Link from "next/link";

interface DashboardStats {
  totalTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  completedTasks: number;
  overdueTasks: number;
  subordinatesCount: number;
}

export default function DashboardPage() {
  const { user, isAuthenticated } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const router = useRouter();
  
  // Helper to normalize role (handle both "MANAGER" and "Manager" formats)
  const normalizeRole = (role?: string): string | undefined => {
    if (!role) return role;
    if (role === "MANAGER") return "Manager";
    if (role === "EMPLOYEE") return "Employee";
    if (role === "CEO") return "CEO";
    return role;
  };
  
  const normalizedRole = normalizeRole(user?.role);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [subordinates, setSubordinates] = useState<User[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    totalTasks: 0,
    pendingTasks: 0,
    inProgressTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    subordinatesCount: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [showUserForm, setShowUserForm] = useState(false);
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | undefined>();
  const [activeTab, setActiveTab] = useState<
    "overview" | "tasks" | "users" | "announcements" | "statistics" | "projects"
  >(
    "overview"
  );
  const [statisticsTimeRange, setStatisticsTimeRange] = useState<"7d" | "30d" | "90d" | "custom">("30d");
  const [statisticsCustomStartDate, setStatisticsCustomStartDate] = useState("");
  const [statisticsCustomEndDate, setStatisticsCustomEndDate] = useState("");

  const fetchDashboardData = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      // Fetch tasks based on user role
      let tasksResponse;
      console.log(`[Dashboard] Fetching tasks for user: ${user?.id} (${user?.email}), role: "${user?.role}" (type: ${typeof user?.role}), normalized: "${normalizedRole}"`);
      
      if (normalizedRole === "Employee") {
        try {
          tasksResponse = await axios.get("/tasks/assigned");
          console.log(`[Dashboard] Employee tasks response:`, {
            status: tasksResponse.status,
            taskCount: tasksResponse.data.data?.tasks?.length || tasksResponse.data.tasks?.length || 0,
            hasData: !!tasksResponse.data.data,
            hasTasks: !!tasksResponse.data.data?.tasks,
          });
        } catch (error) {
          console.error(`[Dashboard] Error fetching assigned tasks for employee:`, error);
          tasksResponse = { data: { data: { tasks: [] } } };
        }
      } else if (normalizedRole === "Manager" ) {
        try {
          console.log(`[Dashboard] Fetching tasks for Manager - User role: "${user?.role}", User ID: ${user?.id}`);
          const [assignedResponse, createdResponse] = await Promise.all([
            axios.get("/tasks/assigned"),
            axios.get("/tasks/created"),
          ]);

          console.log(`[Dashboard] Assigned tasks response:`, {
            status: assignedResponse.status,
            hasData: !!assignedResponse.data,
            hasDataData: !!assignedResponse.data?.data,
            hasTasks: !!assignedResponse.data?.data?.tasks,
            taskCount: assignedResponse.data?.data?.tasks?.length || assignedResponse.data?.tasks?.length || 0,
            fullResponse: assignedResponse.data,
          });

          console.log(`[Dashboard] Created tasks response:`, {
            status: createdResponse.status,
            hasData: !!createdResponse.data,
            hasDataData: !!createdResponse.data?.data,
            hasTasks: !!createdResponse.data?.data?.tasks,
            taskCount: createdResponse.data?.data?.tasks?.length || createdResponse.data?.tasks?.length || 0,
            fullResponse: createdResponse.data,
          });

          const assignedTasks =
            assignedResponse.data.data?.tasks ||
            assignedResponse.data.tasks ||
            assignedResponse.data ||
            [];
          const createdTasks =
            createdResponse.data.data?.tasks ||
            createdResponse.data.tasks ||
            createdResponse.data ||
            [];

          console.log(`[Dashboard] Parsed assignedTasks: ${assignedTasks.length}, createdTasks: ${createdTasks.length}`);

          const allTasks = [...assignedTasks];
          const assignedTaskIds = new Set(
            assignedTasks.map((task: Task) => {
              const id = ("id" in task ? (task as { id: string }).id : undefined) || ("_id" in task ? (task as { _id: string })._id : undefined);
              return id || "";
            })
          );

          createdTasks.forEach((task: Task) => {
            const taskId = ("id" in task ? (task as { id: string }).id : undefined) || ("_id" in task ? (task as { _id: string })._id : undefined);
            if (!assignedTaskIds.has(taskId)) {
              allTasks.push(task);
            }
          });

          tasksResponse = { data: { data: { tasks: allTasks } } };
          console.log(`[Dashboard] Manager tasks: ${allTasks.length} total`);
        } catch (error) {
          console.error(`[Dashboard] Error fetching tasks for manager:`, error);
          if (error && typeof error === 'object' && 'response' in error) {
            const errResponse = error.response as { status?: number; data?: unknown };
            console.error(`[Dashboard] Error response status: ${errResponse.status}, data:`, errResponse.data);
          }
          tasksResponse = { data: { data: { tasks: [] } } };
        }
      } else {
        try {
          tasksResponse = await axios.get("/tasks/subordinates");
          console.log(`[Dashboard] CEO/Admin tasks response:`, {
            status: tasksResponse.status,
            taskCount: tasksResponse.data.data?.tasks?.length || 0,
          });
        } catch (error) {
          console.error(`[Dashboard] Error fetching subordinates tasks:`, error);
          tasksResponse = { data: { data: { tasks: [] } } };
        }
      }

      // Fetch subordinates/users
      const subordinatesResponse =
        normalizedRole !== "Employee"
          ? await axios.get(
              (normalizedRole === "CEO" || user?.role === "CEO") ? "/users" : "/users/subordinates"
            )
          : { data: { data: { users: [] } } };

      const tasksData =
        tasksResponse.data.data?.tasks ||
        tasksResponse.data.tasks ||
        tasksResponse.data ||
        [];
      const fetchedTasks = Array.isArray(tasksData) ? tasksData : [];
      
      console.log(`[Dashboard] Parsed tasks for ${user?.email}:`, {
        totalTasks: fetchedTasks.length,
        tasksWithProjects: fetchedTasks.filter(t => t.projectId || t.project).length,
        tasksWithoutProjects: fetchedTasks.filter(t => !t.projectId && !t.project).length,
        sampleTasks: fetchedTasks.slice(0, 3).map(t => ({
          id: t.id || t._id,
          title: t.title?.substring(0, 30),
          projectId: t.projectId,
          hasProject: !!(t.project || t.projectId),
        })),
      });

      let fetchedSubordinates: User[] = [];
      if (normalizedRole === "CEO" || user?.role === "CEO") {
        const usersData = subordinatesResponse.data.data?.users || [];
        fetchedSubordinates = Array.isArray(usersData) ? usersData : [];
      } else if (normalizedRole === "Manager" ) {
        const subordinatesData =
          subordinatesResponse.data.data?.subordinates || [];
        fetchedSubordinates = Array.isArray(subordinatesData)
          ? subordinatesData
          : [];
      }

      // Fetch announcements
      try {
        const announcementsResponse = await axios.get("/announcements");
        const announcementsData =
          announcementsResponse.data?.data || announcementsResponse.data || [];
        const fetchedAnnouncements = Array.isArray(announcementsData) ? announcementsData : [];
        setAnnouncements(fetchedAnnouncements);
      } catch (announcementsErr: unknown) {
        // Log error for debugging
        console.error("Failed to fetch announcements:", announcementsErr);
        if (announcementsErr && typeof announcementsErr === "object" && "response" in announcementsErr) {
          const errResponse = announcementsErr.response as { data?: unknown };
          console.error("Announcements error response:", errResponse?.data);
        }
        setAnnouncements([]);
      }

      // Fetch projects (server applies pyramid access rules)
      try {
        const projectsResponse = await axios.get("/projects");
        const projectsData =
          projectsResponse.data.data?.projects ||
          projectsResponse.data.projects ||
          projectsResponse.data ||
          [];
        setProjects(Array.isArray(projectsData) ? projectsData : []);
      } catch {
        setProjects([]);
      }

      setTasks(fetchedTasks);
      setSubordinates(fetchedSubordinates);

      // Helper to normalize status
      const normalizeTaskStatus = (status: string) => status.toLowerCase();

      const newStats = {
        totalTasks: fetchedTasks.length,
        pendingTasks: fetchedTasks.filter(
          (task: Task) => normalizeTaskStatus(task.status) === "pending"
        ).length,
        inProgressTasks: fetchedTasks.filter(
          (task: Task) => normalizeTaskStatus(task.status) === "in_progress"
        ).length,
        completedTasks: fetchedTasks.filter(
          (task: Task) => normalizeTaskStatus(task.status) === "completed"
        ).length,
        overdueTasks: fetchedTasks.filter(
          (task: Task) => {
            const isCompleted = normalizeTaskStatus(task.status) === "completed";
            const hasDeadline = task.deadline && new Date(task.deadline) < new Date();
            return !isCompleted && hasDeadline;
          }
        ).length,
        subordinatesCount: fetchedSubordinates.length,
      };
      setStats(newStats);
    } catch (err: unknown) {
      // Check if it's a network error
      const isNetworkError = 
        err instanceof Error && 
        (err.message.includes("Network Error") || 
         err.message.includes("ERR_NETWORK") ||
         err.message.includes("ECONNREFUSED") ||
         (err && typeof err === "object" && "code" in err && 
          (err.code === "ERR_NETWORK" || err.code === "ECONNREFUSED")));

      let errorMessage = "Failed to load dashboard data";
      
      if (err instanceof Error) {
        if (isNetworkError) {
          errorMessage = "Unable to connect to server. Please check if the backend is running.";
        } else if (err.message) {
          errorMessage = err.message;
        }
      } else if (err && typeof err === "object" && "message" in err) {
        errorMessage = String(err.message);
      }

      setError(errorMessage);
      
      // Only show notification for non-network errors or first network error
      if (!isNetworkError) {
        addNotification({
          type: "error",
          title: "Dashboard Error",
          message: errorMessage,
          duration: 5000,
        });
      } else {
        // For network errors, show a persistent notification (duplicate prevention handled by store)
        addNotification({
          type: "error",
          title: "Connection Error",
          message: "Unable to connect to server. Please check if the backend is running.",
          duration: 10000,
          isPersistent: true, // Make it persistent so user sees it
        });
      }
    } finally {
      setIsLoading(false);
    }
  }, [user?.role, user?.email, user?.id, normalizedRole, addNotification]);

  const silentUpdateDashboard = useCallback(async () => {
    try {
      const currentNormalizedRole = normalizeRole(user?.role);
      let tasksResponse;
      if (currentNormalizedRole === "Employee") {
        tasksResponse = await axios.get("/tasks/assigned");
      } else if (currentNormalizedRole === "Manager" ) {
        const [assignedResponse, createdResponse] = await Promise.all([
          axios.get("/tasks/assigned"),
          axios.get("/tasks/created"),
        ]);

        const assignedTasks =
          assignedResponse.data.data?.tasks ||
          assignedResponse.data.tasks ||
          assignedResponse.data ||
          [];
        const createdTasks =
          createdResponse.data.data?.tasks ||
          createdResponse.data.tasks ||
          createdResponse.data ||
          [];

        const allTasks = [...assignedTasks];
        const assignedTaskIds = new Set(
          assignedTasks.map((task: Task) => {
            const id = ("id" in task ? (task as { id: string }).id : undefined) || ("_id" in task ? (task as { _id: string })._id : undefined);
            return id || "";
          })
        );

        createdTasks.forEach((task: Task) => {
          const taskId = ("id" in task ? (task as { id: string }).id : undefined) || ("_id" in task ? (task as { _id: string })._id : undefined);
          if (!assignedTaskIds.has(taskId)) {
            allTasks.push(task);
          }
        });

        tasksResponse = { data: { data: { tasks: allTasks } } };
      } else {
        tasksResponse = await axios.get("/tasks/subordinates");
      }

      const subordinatesResponse =
        user?.role !== "Employee"
          ? await axios.get(
              user?.role === "CEO" ? "/users" : "/users/subordinates"
            )
          : { data: { data: { users: [] } } };

      const tasksData =
        tasksResponse.data.data?.tasks ||
        tasksResponse.data.tasks ||
        tasksResponse.data ||
        [];
      const fetchedTasks = Array.isArray(tasksData) ? tasksData : [];

      let fetchedSubordinates: User[] = [];
      if (normalizedRole === "CEO" || user?.role === "CEO") {
        const usersData = subordinatesResponse.data.data?.users || [];
        fetchedSubordinates = Array.isArray(usersData) ? usersData : [];
      } else if (normalizedRole === "Manager" ) {
        const subordinatesData =
          subordinatesResponse.data.data?.subordinates || [];
        fetchedSubordinates = Array.isArray(subordinatesData)
          ? subordinatesData
          : [];
      }

      // Fetch announcements for silent update
      try {
        const announcementsResponse = await axios.get("/announcements");
        const announcementsData =
          announcementsResponse.data.data || announcementsResponse.data || [];
        setAnnouncements(Array.isArray(announcementsData) ? announcementsData : []);
      } catch {
        // Silent fail - don't show errors for background updates
      }

      setTasks(fetchedTasks);
      setSubordinates(fetchedSubordinates);

      // Helper to normalize status
      const normalizeTaskStatus = (status: string) => status.toLowerCase();

      const newStats = {
        totalTasks: fetchedTasks.length,
        pendingTasks: fetchedTasks.filter(
          (task: Task) => normalizeTaskStatus(task.status) === "pending"
        ).length,
        inProgressTasks: fetchedTasks.filter(
          (task: Task) => normalizeTaskStatus(task.status) === "in_progress"
        ).length,
        completedTasks: fetchedTasks.filter(
          (task: Task) => normalizeTaskStatus(task.status) === "completed"
        ).length,
        overdueTasks: fetchedTasks.filter(
          (task: Task) => {
            const isCompleted = normalizeTaskStatus(task.status) === "completed";
            const hasDeadline = task.deadline && new Date(task.deadline) < new Date();
            return !isCompleted && hasDeadline;
          }
        ).length,
        subordinatesCount: fetchedSubordinates.length,
      };
      setStats(newStats);

      // Don't show notification for silent updates - they happen in background
    } catch {
      // Silent fail - don't show errors for background updates
    }
  }, [user?.role, normalizedRole]);

  useEffect(() => {
    // Only redirect if we're sure user is not authenticated (avoid race conditions)
    if (!isAuthenticated) {
      // Check if we're already on login/register page to avoid redirect loops
      if (typeof window !== "undefined") {
        const currentPath = window.location.pathname;
        if (currentPath !== "/login" && currentPath !== "/register" && currentPath !== "/") {
          router.push("/login");
        }
      }
      return;
    }

    if (user) {
      const token = localStorage.getItem("accessToken");
      if (token) {
        const socket = initializeSocket(token);

        socket.on("task:assigned", () => {
          silentUpdateDashboard();
        });

        socket.on("task:updated", () => {
          silentUpdateDashboard();
        });

        socket.on("task:completed", () => {
          silentUpdateDashboard();
        });

        socket.on("task:comment", () => {
          silentUpdateDashboard();
        });
      }
    }

    fetchDashboardData();
  }, [isAuthenticated, router, user, fetchDashboardData, silentUpdateDashboard]);

  const handleTaskCreated = () => {
    setShowTaskForm(false);
    fetchDashboardData();
  };

  const handleUserCreated = () => {
    setShowUserForm(false);
    fetchDashboardData();
  };

  const handleAnnouncementCreated = () => {
    setShowAnnouncementForm(false);
    setEditingAnnouncement(undefined);
    fetchDashboardData();
  };

  if (!isAuthenticated) {
    return null;
  }

  if (user?.requiresPasswordChange) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
        <ChangePasswordForm
          isRequired={true}
          onSuccess={() => {}}
        />
      </div>
    );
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

  const statCards = [
    {
      label: "Total Tasks",
      value: stats.totalTasks,
      icon: ClipboardList,
      gradient: "from-purple-500 to-pink-500",
      bgGradient: "from-purple-500/10 to-pink-500/10",
    },
    {
      label: "Pending",
      value: stats.pendingTasks,
      icon: Clock,
      gradient: "from-yellow-500 to-orange-500",
      bgGradient: "from-yellow-500/10 to-orange-500/10",
    },
    {
      label: "In Progress",
      value: stats.inProgressTasks,
      icon: TrendingUp,
      gradient: "from-blue-500 to-cyan-500",
      bgGradient: "from-blue-500/10 to-cyan-500/10",
    },
    {
      label: "Completed",
      value: stats.completedTasks,
      icon: CheckCircle,
      gradient: "from-green-500 to-emerald-500",
      bgGradient: "from-green-500/10 to-emerald-500/10",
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
          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6"
        >
          <div>
            <h1 className="text-4xl sm:text-5xl font-bold text-gradient mb-2">
              Dashboard
            </h1>
            <p className="text-lg text-gray-600 dark:text-gray-400">
              Welcome back, <span className="text-purple-600 dark:text-purple-400 font-semibold">{user?.name}</span>!
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
            {user?.role !== "Employee" && (
              <motion.button
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowUserForm(true)}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-3 glass-card rounded-xl text-gray-900 dark:text-white font-semibold border border-gray-200 dark:border-purple-500/30 hover:border-purple-500/50 dark:hover:border-purple-500/50 transition-all text-sm sm:text-base w-full sm:w-auto"
              >
                <Users className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
                <span className="whitespace-nowrap">Create User</span>
              </motion.button>
            )}
            {user?.role === "CEO" && (
              <motion.button
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setEditingAnnouncement(undefined);
                  setShowAnnouncementForm(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-3 glass-card rounded-xl text-gray-900 dark:text-white font-semibold border border-gray-200 dark:border-purple-500/30 hover:border-purple-500/50 dark:hover:border-purple-500/50 transition-all text-sm sm:text-base w-full sm:w-auto"
              >
                <Megaphone className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
                <span className="whitespace-nowrap">Create Announcement</span>
              </motion.button>
            )}
            {user?.role !== "Employee" && subordinates.length > 0 && (
              <motion.button
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setShowTaskForm(true)}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all text-sm sm:text-base w-full sm:w-auto"
              >
                <Plus className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
                <span className="whitespace-nowrap">Assign Task</span>
              </motion.button>
            )}
          </div>
        </motion.div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {statCards.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: index * 0.1 }}
                whileHover={{ y: -5, scale: 1.02 }}
                className="glass-card rounded-2xl p-6 border border-gray-200 dark:border-purple-500/20 hover:border-purple-500/40 dark:hover:border-purple-500/40 transition-all group relative overflow-hidden"
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${stat.bgGradient} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">
                      {stat.label}
                    </p>
                    <p className="text-3xl font-bold text-gray-900 dark:text-white">
                      {stat.value}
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

        {/* Overdue Tasks Alert */}
        <AnimatePresence>
          {stats.overdueTasks > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card border-2 border-red-500/40 rounded-2xl p-5 bg-red-500/10 backdrop-blur-sm"
            >
              <div className="flex items-center gap-3">
                <AlertCircle className="h-6 w-6 text-red-400 flex-shrink-0" />
                <span className="text-base font-semibold text-red-300">
                  You have {stats.overdueTasks} overdue task
                  {stats.overdueTasks !== 1 ? "s" : ""}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="glass-card rounded-2xl border border-gray-200 dark:border-purple-500/20 overflow-hidden"
        >
          <div className="border-b border-gray-200 dark:border-purple-500/20 bg-gray-50 dark:bg-white/5">
            <nav className="flex space-x-1 px-6">
              {[
                { id: "overview", label: "Overview" },
                { id: "statistics", label: "Statistics" },
                { id: "announcements", label: `Announcements (${announcements.length})` },
                { id: "tasks", label: `Tasks (${tasks.length})` },
                ...(user?.role !== "Employee"
                  ? [{ id: "users", label: `Users (${subordinates.length})` }]
                  : []),
                { id: "projects", label: `Projects (${projects.length})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as typeof activeTab)}
                  className={`relative px-6 py-4 font-semibold text-sm transition-all ${
                    activeTab === tab.id
                      ? "text-purple-400"
                      : "text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-300"
                  }`}
                >
                  {tab.label}
                  {activeTab === tab.id && (
                    <motion.div
                      layoutId="activeTab"
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-purple-500 to-blue-500"
                    />
                  )}
                </button>
              ))}
            </nav>
          </div>

          <div className="p-8">
            <AnimatePresence mode="wait">
              {activeTab === "announcements" && (
                <motion.div
                  key="announcements"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-6"
                >
                  <div className="flex justify-between items-center">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                      Announcements
                    </h3>
                    {user?.role === "CEO" && (
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          setEditingAnnouncement(undefined);
                          setShowAnnouncementForm(true);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg text-white font-semibold text-sm"
                      >
                        <Megaphone className="h-4 w-4" />
                        New Announcement
                      </motion.button>
                    )}
                  </div>
                  <AnnouncementsList announcements={announcements} />
                </motion.div>
              )}

              {activeTab === "statistics" && (
                <motion.div
                  key="statistics"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-6"
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">Dashboard Statistics</h3>
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={statisticsTimeRange}
                        onChange={(e) => setStatisticsTimeRange(e.target.value as "7d" | "30d" | "90d" | "custom")}
                        className="px-4 py-2 glass-card rounded-lg text-gray-900 dark:text-white font-semibold border border-gray-200 dark:border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                      >
                        <option value="7d" className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">Last 7 days</option>
                        <option value="30d" className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">Last 30 days</option>
                        <option value="90d" className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">Last 90 days</option>
                        <option value="custom" className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white">Custom Range</option>
                      </select>
                      {statisticsTimeRange === "custom" && (
                        <div className="flex items-center gap-2">
                          <input
                            type="date"
                            value={statisticsCustomStartDate}
                            onChange={(e) => setStatisticsCustomStartDate(e.target.value)}
                            className="px-4 py-2 glass-card rounded-lg text-gray-900 dark:text-white border border-gray-200 dark:border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                          />
                          <span className="text-gray-600 dark:text-gray-400">to</span>
                          <input
                            type="date"
                            value={statisticsCustomEndDate}
                            onChange={(e) => setStatisticsCustomEndDate(e.target.value)}
                            className="px-4 py-2 glass-card rounded-lg text-gray-900 dark:text-white border border-gray-200 dark:border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                  <DashboardStatistics
                    timeRange={statisticsTimeRange}
                    customStartDate={statisticsCustomStartDate}
                    customEndDate={statisticsCustomEndDate}
                  />
                </motion.div>
              )}

              {activeTab === "projects" && (
                <motion.div
                  key="projects"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-6"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">Projects</h3>
                    <Link
                      href="/projects"
                      className="inline-flex items-center gap-2 px-4 py-2 glass-card rounded-lg text-gray-900 dark:text-white font-semibold text-sm border border-gray-200 dark:border-purple-500/30 hover:border-purple-500/50 dark:hover:border-purple-500/50 transition-all"
                    >
                      View All →
                    </Link>
                  </div>

                  {projects.length === 0 ? (
                    <div className="text-center py-12">
                      <ClipboardList className="h-16 w-16 text-gray-600 mx-auto mb-4 opacity-50" />
                      <p className="text-gray-600 dark:text-gray-400">No projects found.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {projects.map((p, index) => (
                        <motion.div
                          key={p.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.03 }}
                        >
                          <Link href={`/projects/${p.id}`}>
                            <div className="glass-card rounded-2xl border border-purple-500/20 hover:border-purple-500/40 p-6 cursor-pointer transition-all group relative overflow-hidden h-full">
                              <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                              <div className="relative z-10">
                                <div className="flex items-start justify-between gap-3 mb-3">
                                  <div className="min-w-0">
                                    <div className="text-lg font-bold text-gray-900 dark:text-white truncate">{p.name}</div>
                                    {p.description && (
                                      <div className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">{p.description}</div>
                                    )}
                                  </div>
                                  {typeof p._count?.tasks === "number" && (
                                    <div className="text-xs text-gray-700 dark:text-gray-300 bg-purple-100 dark:bg-purple-500/15 border border-purple-200 dark:border-purple-500/25 px-2 py-1 rounded-lg">
                                      {p._count.tasks} tasks
                                    </div>
                                  )}
                                </div>
                                <div className="text-xs text-gray-600 dark:text-gray-500">
                                  Click to view tasks & filters
                                </div>
                              </div>
                            </div>
                          </Link>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === "overview" && (
                <motion.div
                  key="overview"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-6"
                >
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                        Recent Tasks
                      </h3>
                      {tasks.length > 10 && (
                        <Link
                          href="/tasks"
                          className="text-sm text-purple-400 hover:text-purple-300 font-semibold transition-colors"
                        >
                          View More →
                        </Link>
                      )}
                    </div>
                    {tasks.length === 0 ? (
                      <div className="text-center py-12">
                        <ClipboardList className="h-16 w-16 text-gray-600 mx-auto mb-4 opacity-50" />
                        <p className="text-gray-600 dark:text-gray-400">No tasks found.</p>
                      </div>
                    ) : (
                      <TaskTable tasks={tasks.slice(0, 10)} />
                    )}
                  </div>
                  {projects.length > 0 && (
                    <div className="mt-8">
                      <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                          Recent Projects
                        </h3>
                        <Link
                          href="/projects"
                          className="text-sm text-purple-400 hover:text-purple-300 font-semibold transition-colors"
                        >
                          View All →
                        </Link>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {projects.slice(0, 3).map((p, index) => (
                          <motion.div
                            key={p.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.08 }}
                          >
                            <Link href={`/projects/${p.id}`}>
                              <div className="glass-card rounded-2xl border border-gray-200 dark:border-purple-500/20 hover:border-purple-500/40 dark:hover:border-purple-500/40 p-6 cursor-pointer transition-all group relative overflow-hidden h-full">
                                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                                <div className="relative z-10">
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <div className="text-lg font-bold text-gray-900 dark:text-white truncate">
                                        {p.name}
                                      </div>
                                      {p.description && (
                                        <div className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
                                          {p.description}
                                        </div>
                                      )}
                                    </div>
                                    {typeof p._count?.tasks === "number" && (
                                      <div className="text-xs text-gray-700 dark:text-gray-300 bg-purple-100 dark:bg-purple-500/15 border border-purple-200 dark:border-purple-500/25 px-2 py-1 rounded-lg">
                                        {p._count.tasks} tasks
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </Link>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  )}
                  {announcements.length > 0 && (
                    <div className="mt-8">
                      <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-6">
                        Recent Announcements
                      </h3>
                      <AnnouncementsList announcements={announcements.slice(0, 3)} />
                    </div>
                  )}
                </motion.div>
              )}

              {activeTab === "tasks" && (
                <motion.div
                  key="tasks"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                      All Tasks
                    </h3>
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => router.push("/tasks")}
                      className="text-sm text-purple-400 hover:text-purple-300 font-semibold transition-colors"
                    >
                      View More →
                    </motion.button>
                  </div>
                  {tasks.length === 0 ? (
                    <div className="text-center py-12">
                      <ClipboardList className="h-16 w-16 text-gray-600 mx-auto mb-4 opacity-50" />
                      <p className="text-gray-400">No tasks found.</p>
                    </div>
                  ) : (
                    <TaskTable tasks={tasks.slice(0, 10)} />
                  )}
                </motion.div>
              )}

              {activeTab === "users" && user?.role !== "Employee" && (
                <motion.div
                  key="users"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                >
                  <h3 className="text-xl font-bold text-white mb-6">
                    Subordinates
                  </h3>
                  <UserList users={subordinates} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>

        {/* Modals */}
        <AnimatePresence>
          {showTaskForm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => setShowTaskForm(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="glass-card rounded-3xl p-8 max-w-2xl w-full border border-gray-200 dark:border-purple-500/30 shadow-2xl"
              >
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-gradient">Assign Task</h2>
                  <button
                    onClick={() => setShowTaskForm(false)}
                    className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                  >
                    <X className="h-5 w-5 text-gray-600 dark:text-gray-400" />
                  </button>
                </div>
                <AssignTaskForm
                  subordinates={subordinates}
                  currentUser={user}
                  onTaskCreated={handleTaskCreated}
                />
              </motion.div>
            </motion.div>
          )}

          {showUserForm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={() => setShowUserForm(false)}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="glass-card rounded-3xl p-8 max-w-2xl w-full border border-gray-200 dark:border-purple-500/30 shadow-2xl"
              >
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-gradient">Create User</h2>
                  <button
                    onClick={() => setShowUserForm(false)}
                    className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                  >
                    <X className="h-5 w-5 text-gray-600 dark:text-gray-400" />
                  </button>
                </div>
                <CreateUserForm onUserCreated={handleUserCreated} />
              </motion.div>
            </motion.div>
          )}

          {showAnnouncementForm && user?.role === "CEO" && (
            <AnnouncementForm
              announcement={editingAnnouncement}
              users={subordinates}
              onSuccess={handleAnnouncementCreated}
              onCancel={() => {
                setShowAnnouncementForm(false);
                setEditingAnnouncement(undefined);
              }}
            />
          )}
        </AnimatePresence>

        {/* Error Message */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card border-2 border-red-500/40 rounded-2xl p-5 bg-red-500/10"
            >
              <div className="flex items-center gap-3">
                <AlertCircle className="h-6 w-6 text-red-400 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-base font-semibold text-red-300 mb-1">Connection Error</p>
                  <p className="text-sm text-red-400">{error}</p>
                  <p className="text-xs text-red-400/80 mt-2">
                    Make sure the backend server is running on port 3100
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
