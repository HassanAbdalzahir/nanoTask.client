"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { Task } from "@/types/task";
import { getTaskId, SocketTaskEvent } from "@/utils/taskHelpers";
import { Plus, Filter, Search, RefreshCw, Sparkles, ClipboardList, LayoutGrid, Table } from "lucide-react";
import axios from "@/lib/axios";
import { parseApiError } from "@/utils/apiError";
import TaskCard from "@/components/TaskCard";
import TaskTable from "@/components/TaskTable";
import { useNotificationStore } from "@/store/notificationStore";
import { initializeSocket } from "@/lib/socket";

type TaskFilter = "all" | "assigned" | "created" | "subordinates";
type TaskStatus = "all" | "pending" | "in_progress" | "completed";
type TaskView = "cards" | "table";

export default function TasksPage() {
  const { user, isAuthenticated } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Helper to normalize role (handle both "MANAGER" and "Manager" formats)
  const normalizeRole = (role?: string): string | undefined => {
    if (!role) return role;
    if (role === "MANAGER") return "Manager";
    if (role === "EMPLOYEE") return "Employee";
    if (role === "CEO") return "CEO";
    return role;
  };
  
  const normalizedRole = normalizeRole(user?.role);
  
  // Set default filter based on user role - Employees should see assigned tasks by default
  const getDefaultFilter = (userRole?: string): TaskFilter => {
    const normalized = normalizeRole(userRole);
    if (normalized === "Employee") {
      return "assigned";
    } else if (normalized === "Manager") {
      return "assigned";
    } else {
      return "all";
    }
  };
  const [filter, setFilter] = useState<TaskFilter | "">("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [view, setView] = useState<TaskView>("cards");

  const fetchTasks = useCallback(async () => {
    // Don't fetch if no filter is selected or user is not available
    if (!filter || filter.length === 0) {
      setTasks([]);
      setIsLoading(false);
      return;
    }

    if (!user) {
      console.warn("[TasksPage] Cannot fetch tasks: user not available");
      return;
    }

    let endpoint = "";
    try {
      setIsLoading(true);
      setError("");

      if (filter === "assigned") {
        endpoint = "/tasks/assigned";
      } else if (filter === "created") {
        endpoint = "/tasks/created";
      } else if (filter === "subordinates") {
        endpoint = "/tasks/subordinates";
      } else if (filter === "all") {
        if (normalizedRole === "Employee") {
          endpoint = "/tasks/assigned";
        } else if (normalizedRole === "Manager") {
          endpoint = "/tasks/assigned";
        } else {
          endpoint = "/tasks/subordinates";
        }
      }

      console.log(`[TasksPage] Fetching tasks - Filter: ${filter}, User role: ${user?.role}, Endpoint: ${endpoint}`);
      
      const response = await axios.get(endpoint);
      
      // Debug logging
      console.log(`[TasksPage] Response status: ${response.status}`);
      console.log(`[TasksPage] Response data structure:`, {
        hasData: !!response.data,
        hasDataData: !!response.data?.data,
        hasDataDataTasks: !!response.data?.data?.tasks,
        hasDataTasks: !!response.data?.tasks,
        isArray: Array.isArray(response.data),
        dataKeys: Object.keys(response.data || {}),
        fullResponse: response.data,
      });
      
      const tasksData =
        response.data.data?.tasks || response.data.tasks || response.data || [];
      
      console.log(`[TasksPage] Parsed tasks data:`, {
        isArray: Array.isArray(tasksData),
        length: Array.isArray(tasksData) ? tasksData.length : 'not an array',
        firstTask: Array.isArray(tasksData) && tasksData.length > 0 ? tasksData[0] : null,
      });
      
      // Analyze tasks by project status
      if (Array.isArray(tasksData) && tasksData.length > 0) {
        const tasksWithProjects = tasksData.filter(t => t.projectId || t.project).length;
        const tasksWithoutProjects = tasksData.filter(t => !t.projectId && !t.project).length;
        console.log(`[TasksPage] Tasks breakdown: ${tasksWithProjects} with projects, ${tasksWithoutProjects} without projects`);
        
        // Log sample tasks
        const sampleTasks = tasksData.slice(0, 3).map(t => ({
          id: t.id || t._id,
          title: t.title?.substring(0, 30),
          projectId: t.projectId,
          hasProject: !!(t.project || t.projectId),
        }));
        console.log(`[TasksPage] Sample tasks:`, sampleTasks);
      }
      
      if (Array.isArray(tasksData) && tasksData.length === 0) {
        console.warn(`[TasksPage] No tasks returned from ${endpoint} for user ${user?.id} (${user?.email})`);
        
        // If "subordinates" filter returns empty and user is Employee, switch to "assigned"
        if (filter === "subordinates" && normalizedRole === "Employee") {
          console.warn(`[TasksPage] Employees cannot see subordinates tasks. Switching to "assigned" filter.`);
          setFilter("assigned");
          return; // Will trigger fetchTasks again with new filter
        }
      }
      
      setTasks(Array.isArray(tasksData) ? tasksData : []);
    } catch (err: unknown) {
      console.error(`[TasksPage] Error fetching tasks from ${endpoint}:`, err);
      const { message } = parseApiError(err);
      const errorMessage = message || "Failed to load tasks";
      setError(errorMessage);
      setTasks([]);
      addNotification({
        type: "error",
        title: "Failed to Load Tasks",
        message: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  }, [filter, normalizedRole, user?.role, user, addNotification]);

  const silentUpdateTasks = useCallback(async () => {
    // Don't update if no filter is selected
    if (!filter || filter.length === 0) {
      return;
    }

    try {
      const currentNormalizedRole = normalizeRole(user?.role);
      let endpoint = "/tasks";

      if (filter === "assigned") {
        endpoint = "/tasks/assigned";
      } else if (filter === "created") {
        endpoint = "/tasks/created";
      } else if (filter === "subordinates") {
        endpoint = "/tasks/subordinates";
      } else if (filter === "all") {
        if (currentNormalizedRole === "Employee") {
          endpoint = "/tasks/assigned";
        } else if (currentNormalizedRole === "Manager") {
          endpoint = "/tasks/assigned";
        } else {
          endpoint = "/tasks/subordinates";
        }
      }

      const response = await axios.get(endpoint);
      const tasksData =
        response.data.data?.tasks || response.data.tasks || response.data || [];
      setTasks(Array.isArray(tasksData) ? tasksData : []);
    } catch {
      // Silent fail
    }
  }, [filter, user?.role]);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    // Set default filter when user becomes available (if not already set)
    // Also validate and fix filter if it's invalid for the current user role
    if (user) {
      console.log(`[TasksPage] User role: ${user.role}, Current filter: ${filter}`);
      
      // If filter is "subordinates" but user is Employee, reset to default
      if (filter === "subordinates" && normalizedRole === "Employee") {
        console.warn(`[TasksPage] Invalid filter "subordinates" for Employee, resetting to "assigned"`);
        const defaultFilter = getDefaultFilter(user.role);
        setFilter(defaultFilter);
        return;
      }
      
      // If no filter is set, set default based on role
      if (!filter) {
        const defaultFilter = getDefaultFilter(user.role);
        console.log(`[TasksPage] No filter set, setting default to: ${defaultFilter} for role: ${user.role}`);
        setFilter(defaultFilter);
        // Don't fetch yet - let the filter change trigger the fetch
        return;
      }
    }

    // Setup socket connection when user is available
    if (user) {
      const token = localStorage.getItem("accessToken");
      if (token) {
        const socket = initializeSocket(token);

        socket.on("task:assigned", () => {
          silentUpdateTasks();
        });

        socket.on("task:updated", (data: SocketTaskEvent) => {
          // Update task in list if it exists
          setTasks((prevTasks) => {
            const taskIndex = prevTasks.findIndex(
              (t) => getTaskId(t) === data.data.taskId
            );
            if (taskIndex !== -1) {
              // Fetch updated task data
              silentUpdateTasks();
            }
            return prevTasks;
          });
        });

        socket.on("task:status_changed", (data: SocketTaskEvent) => {
          // Update task status in real-time
          setTasks((prevTasks) => {
            const taskIndex = prevTasks.findIndex(
              (t) => getTaskId(t) === data.data.taskId
            );
            if (taskIndex !== -1 && data.data.status) {
              const updatedTasks = [...prevTasks];
              updatedTasks[taskIndex] = {
                ...updatedTasks[taskIndex],
                status: data.data.status.toLowerCase() as "pending" | "in_progress" | "completed",
              };
              return updatedTasks;
            }
            return prevTasks;
          });
        });

        socket.on("task:comment_added", (data: SocketTaskEvent) => {
          // Update task in list to reflect new comment
          setTasks((prevTasks) => {
            const taskIndex = prevTasks.findIndex(
              (t) => getTaskId(t) === data.data.taskId
            );
            if (taskIndex !== -1) {
              // Fetch updated task data with new comment
              silentUpdateTasks();
            }
            return prevTasks;
          });
        });

        socket.on("task:completed", () => {
          silentUpdateTasks();
        });
      }
    }

    // Fetch tasks when both user and filter are available
    if (user && filter) {
      fetchTasks();
    }
  }, [isAuthenticated, router, fetchTasks, silentUpdateTasks, user, filter]);

  const refreshTasks = async () => {
    setIsRefreshing(true);
    await fetchTasks();
    setIsRefreshing(false);

    addNotification({
      type: "success",
      title: "Tasks Refreshed",
      message: "Task list has been updated",
      duration: 2000,
    });
  };

  const getFilteredTasks = () => {
    if (!tasks || !Array.isArray(tasks)) {
      return [];
    }

    let filteredTasks = tasks;

    if (statusFilter !== "all") {
      filteredTasks = filteredTasks.filter(
        (task) => task.status.toLowerCase() === statusFilter.toLowerCase()
      );
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filteredTasks = filteredTasks.filter(
        (task) => {
          const titleMatch = task.title.toLowerCase().includes(term);
          const descMatch = task.description.toLowerCase().includes(term);
          const assigneeMatch = Array.isArray(task.assignedTo) 
            ? task.assignedTo.some(user => user.name.toLowerCase().includes(term))
            : false;
          const creatorMatch = task.createdBy?.name?.toLowerCase().includes(term) || false;
          return titleMatch || descMatch || assigneeMatch || creatorMatch;
        }
      );
    }

    return filteredTasks;
  };

  const getFilterLabel = (filterType: TaskFilter) => {
    switch (filterType) {
      case "all":
        return "All Tasks";
      case "assigned":
        return "Assigned to Me";
      case "created":
        return "Created by Me";
      case "subordinates":
        return "Subordinates Tasks";
      default:
        return "All Tasks";
    }
  };

  const getStatusLabel = (status: TaskStatus) => {
    switch (status) {
      case "all":
        return "All Statuses";
      case "pending":
        return "Pending";
      case "in_progress":
        return "In Progress";
      case "completed":
        return "Completed";
      default:
        return "All Statuses";
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  const filteredTasks = getFilteredTasks();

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
              Tasks
            </h1>
            <p className="text-lg text-gray-400">
              Manage and track your tasks
            </p>
          </div>
          <div className="flex items-center gap-4">
            {/* View Toggle */}
            <div className="inline-flex items-center gap-1 glass-card rounded-xl border border-gray-200 dark:border-purple-500/30 p-1">
              <button
                onClick={() => setView("cards")}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  view === "cards"
                    ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-md"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                onClick={() => setView("table")}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  view === "table"
                    ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-md"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
                }`}
              >
                <Table className="h-4 w-4" />
              </button>
            </div>
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={refreshTasks}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 px-6 py-3 glass-card rounded-xl text-gray-900 dark:text-white font-semibold border border-gray-200 dark:border-purple-500/30 hover:border-purple-500/50 dark:hover:border-purple-500/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw
                className={`h-5 w-5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05, y: -2 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => router.push("/tasks/create")}
              className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all"
            >
              <Plus className="h-5 w-5" />
              Create Task
            </motion.button>
          </div>
        </motion.div>

        {/* Filters */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Task Type Filter */}
            <div className="space-y-2">
              <label
                htmlFor="filter"
                className="block text-sm font-semibold text-gray-300"
              >
                Task Type
              </label>
              <div className="relative">
                <Filter className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 z-10" />
                <select
                  id="filter"
                  value={filter}
                  onChange={(e) => {
                    const newFilter = e.target.value as TaskFilter;
                    // Prevent employees from selecting "subordinates"
                    if (newFilter === "subordinates" && normalizedRole === "Employee") {
                      return;
                    }
                    setFilter(newFilter);
                  }}
                  className="w-full pl-12 pr-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-gray-50 dark:hover:bg-white/15"
                >
                  <option value="" className="bg-gray-800">Select Filter...</option>
                  <option value="assigned" className="bg-gray-800">Assigned to Me</option>
                  <option value="created" className="bg-gray-800">Created by Me</option>
                  {normalizedRole !== "Employee" && (
                    <option value="subordinates" className="bg-gray-800">Subordinates Tasks</option>
                  )}
                  <option value="all" className="bg-gray-800">All Tasks</option>
                </select>
              </div>
            </div>

            {/* Status Filter */}
            <div className="space-y-2">
              <label
                htmlFor="statusFilter"
                className="block text-sm font-semibold text-gray-300"
              >
                Status
              </label>
              <select
                id="statusFilter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as TaskStatus)}
                className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-gray-50 dark:hover:bg-white/15"
              >
                <option value="all" className="bg-gray-800">All Statuses</option>
                <option value="pending" className="bg-gray-800">Pending</option>
                <option value="in_progress" className="bg-gray-800">In Progress</option>
                <option value="completed" className="bg-gray-800">Completed</option>
              </select>
            </div>

            {/* Search */}
            <div className="space-y-2">
              <label
                htmlFor="search"
                className="block text-sm font-semibold text-gray-300"
              >
                Search
              </label>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 z-10" />
                <input
                  type="text"
                  id="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search tasks..."
                  className="w-full pl-12 pr-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-gray-50 dark:hover:bg-white/15"
                />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Results Summary */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm"
        >
          <div className="glass-card rounded-xl px-6 py-3 border border-purple-500/20">
            <span className="text-gray-300">
              Showing <span className="text-purple-400 font-semibold">{filteredTasks.length}</span> of{" "}
              <span className="text-purple-400 font-semibold">{tasks.length}</span> tasks
              {searchTerm && (
                <span className="text-gray-400"> matching &quot;{searchTerm}&quot;</span>
              )}
            </span>
          </div>
          <div className="glass-card rounded-xl px-6 py-3 border border-purple-500/20">
            <span className="text-gray-300">
              Filter: <span className="text-purple-400 font-semibold">{filter ? getFilterLabel(filter) : "None"}</span> •{" "}
              <span className="text-purple-400 font-semibold">{getStatusLabel(statusFilter)}</span>
            </span>
          </div>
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

        {/* Tasks View */}
        {!isLoading && !error && (
          <AnimatePresence mode="wait">
            {filteredTasks.length === 0 ? (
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
                  <ClipboardList className="h-20 w-20 text-gray-600 mx-auto opacity-50" />
                </motion.div>
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
                  No tasks found
                </h3>
                <p className="text-gray-400 mb-6">
                  {searchTerm
                    ? `No tasks match your search "${searchTerm}"`
                    : `No tasks found for the selected filters`}
                </p>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setSearchTerm("");
                    setStatusFilter("all");
                  }}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all"
                >
                  Clear Filters
                </motion.button>
              </motion.div>
            ) : view === "table" ? (
              <motion.div
                key="table-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <TaskTable tasks={filteredTasks} />
              </motion.div>
            ) : (
              <motion.div
                key="cards-view"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {filteredTasks.map((task, index) => (
                  <motion.div
                    key={getTaskId(task) || `task-${index}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <TaskCard task={task} />
                  </motion.div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
