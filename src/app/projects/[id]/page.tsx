"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import axios from "@/lib/axios";
import { parseApiError } from "@/utils/apiError";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import { Project } from "@/types/project";
import { Task } from "@/types/task";
import TaskTable from "@/components/TaskTable";
import KanbanBoard from "@/components/KanbanBoard";
import { User, LayoutGrid, Table2 } from "lucide-react";

interface ProjectDetailPageProps {
  params: Promise<{ id: string }>;
}

type UserLike = {
  id?: string;
  _id?: string;
  name: string;
  email?: string;
  role?: string;
  canCreateProjects?: boolean;
  canAssignTasks?: boolean;
};

type ProjectDetail = Project & {
  tasks?: Task[];
  createdBy?: { id: string; name: string; email?: string; role?: string };
};

function getUserLikeId(u: UserLike): string {
  return (u.id && typeof u.id === "string" ? u.id : "") || (u._id && typeof u._id === "string" ? u._id : "") || "";
}

export default function ProjectDetailPage({ params }: ProjectDetailPageProps) {
  const router = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const { addNotification } = useNotificationStore();

  const [projectId, setProjectId] = useState("");
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [allTasks, setAllTasks] = useState<Task[]>([]); // Store all tasks before filtering
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [deadlineFrom, setDeadlineFrom] = useState("");
  const [deadlineTo, setDeadlineTo] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [createdById, setCreatedById] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");

  const [filterUsers, setFilterUsers] = useState<UserLike[]>([]);

  useEffect(() => {
    const load = async () => {
      const resolved = await params;
      setProjectId(resolved.id);
    };
    load();
  }, [params]);

  const fetchFilterUsers = useCallback(async () => {
    if (!user) return;
    try {
      // CEO can filter by anyone in workspace; managers see subordinates only
      const endpoint = user.role === "CEO" ? "/users" : "/users/subordinates";
      const res = await axios.get(endpoint);
      const list =
        res.data.data?.users ||
        res.data.data?.subordinates ||
        res.data.users ||
        res.data.subordinates ||
        res.data ||
        [];
      const arr = Array.isArray(list) ? list : [];

      const self: UserLike = {
        ...user,
        id: (user as UserLike).id || (user as UserLike)._id || "",
        _id: (user as UserLike)._id || "",
        name: user.name,
        email: user.email,
        role: user.role,
      };
      const merged = [self, ...(arr as UserLike[])].filter((u, idx, a) => {
        const id = getUserLikeId(u as UserLike);
        return id && a.findIndex((x) => getUserLikeId(x as UserLike) === id) === idx;
      });
      setFilterUsers(merged);
    } catch {
      setFilterUsers(
        user
          ? [
              {
                _id: (user as unknown as { _id?: string })._id || "",
                id: (user as UserLike).id,
                name: user.name,
                email: user.email,
                role: user.role,
              },
            ]
          : []
      );
    }
  }, [user]);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }
    fetchFilterUsers();
  }, [isAuthenticated, router, fetchFilterUsers]);

  const queryParams = useMemo(() => {
    const q: Record<string, string> = {};
    if (deadlineFrom) q.deadlineFrom = deadlineFrom;
    if (deadlineTo) q.deadlineTo = deadlineTo;
    if (assignedToId) q.assignedToId = assignedToId;
    if (createdById) q.createdById = createdById;
    return q;
  }, [deadlineFrom, deadlineTo, assignedToId, createdById]);

  const fetchProject = useCallback(async () => {
    if (!projectId) return;
    try {
      setIsLoading(true);
      setError("");
      const res = await axios.get(`/projects/${projectId}`, { params: queryParams });
      const proj = res.data.data?.project || res.data.project || res.data;
      setProject(proj);
      const fetchedTasks = Array.isArray(proj?.tasks) ? proj.tasks : [];
      setAllTasks(fetchedTasks);
      // Tasks will be filtered by useEffect when selectedUserIds changes
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      setError(message || "Failed to load project");
      addNotification({
        type: "error",
        title: "Failed to load project",
        message: message || "Failed to load project",
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  }, [projectId, queryParams, selectedUserIds, addNotification]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  // Filter tasks by selected users
  useEffect(() => {
    if (selectedUserIds.size === 0) {
      // Show all tasks if no users selected
      setTasks(allTasks);
    } else {
      // Filter tasks by selected users - handle both old and new multi-assignment format
      const filtered = allTasks.filter((task: Task) => {
        // Handle new format: assignees array
        if (task.assignees && task.assignees.length > 0) {
          return task.assignees.some((assignee) => 
            selectedUserIds.has(assignee.userId || assignee.user?.id || "")
          );
        }
        // Handle old format: assignedTo (single or array)
        const assignedTo = task.assignedTo;
        if (Array.isArray(assignedTo)) {
          return assignedTo.some((user) => {
            const userId = (user as UserLike).id || (user as UserLike)._id;
            return userId && selectedUserIds.has(userId);
          });
        }
        if (assignedTo) {
          const assignedToId = (assignedTo as UserLike).id || (assignedTo as UserLike)._id;
          return assignedToId && selectedUserIds.has(assignedToId);
        }
        return false;
      });
      setTasks(filtered);
    }
  }, [selectedUserIds, allTasks]);

  if (!isAuthenticated) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient">{project?.name || "Project"}</h1>
          {project?.description && <p className="text-gray-300 mt-2">{project.description}</p>}
        </div>
        <button
          onClick={() => router.back()}
          className="px-4 py-2 glass-card rounded-xl text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all"
        >
          Back
        </button>
      </div>

      {/* User Filter Cards */}
      {project && allTasks.length > 0 && (
        <div className="glass-card rounded-2xl border border-purple-500/20 p-6">
          <h2 className="text-lg font-bold text-white mb-4">Filter by Assignee</h2>
          <div className="flex flex-wrap gap-3">
            {(() => {
              // Get unique users from all tasks (not filtered) - handle both old and new multi-assignment format
              const usersWithTasks = new Map<string, UserLike & { taskCount: number }>();
              allTasks.forEach((task: Task) => {
                // Handle new format: assignees array
                if (task.assignees && task.assignees.length > 0) {
                  task.assignees.forEach((assignee) => {
                    const userId = assignee.userId || assignee.user?.id || "";
                    if (userId) {
                      if (!usersWithTasks.has(userId)) {
                        usersWithTasks.set(userId, {
                          id: userId,
                          _id: userId,
                          name: assignee.user?.name || "Unknown",
                          email: assignee.user?.email,
                          taskCount: 0,
                        });
                      }
                      usersWithTasks.get(userId)!.taskCount++;
                    }
                  });
                } else {
                  // Handle old format: assignedTo (single or array)
                  const assignedTo = task.assignedTo;
                  if (Array.isArray(assignedTo)) {
                    assignedTo.forEach((user) => {
                      const userId = (user as UserLike).id || (user as UserLike)._id || "";
                      if (userId) {
                        if (!usersWithTasks.has(userId)) {
                          usersWithTasks.set(userId, {
                            id: userId,
                            _id: userId,
                            name: (user as UserLike).name || "Unknown",
                            email: (user as UserLike).email,
                            taskCount: 0,
                          });
                        }
                        usersWithTasks.get(userId)!.taskCount++;
                      }
                    });
                  } else if (assignedTo) {
                    const userId = (assignedTo as UserLike).id || (assignedTo as UserLike)._id || "";
                    if (userId) {
                      if (!usersWithTasks.has(userId)) {
                        usersWithTasks.set(userId, {
                          id: userId,
                          _id: userId,
                          name: (assignedTo as UserLike).name || "Unknown",
                          email: (assignedTo as UserLike).email,
                          taskCount: 0,
                        });
                      }
                      usersWithTasks.get(userId)!.taskCount++;
                    }
                  }
                }
              });
              
              return Array.from(usersWithTasks.values()).map((user) => {
                const userId = user.id || user._id || "";
                const isSelected = selectedUserIds.has(userId);
                
                return (
                  <motion.button
                    key={userId}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      const newSelected = new Set(selectedUserIds);
                      if (isSelected) {
                        newSelected.delete(userId);
                      } else {
                        newSelected.add(userId);
                      }
                      setSelectedUserIds(newSelected);
                    }}
                    className={`px-4 py-3 rounded-xl border-2 transition-all flex items-center gap-2 ${
                      isSelected
                        ? "bg-gradient-to-r from-purple-600 to-blue-600 border-purple-500 text-white shadow-lg"
                        : "glass-card border-purple-500/30 text-white hover:border-purple-500/50"
                    }`}
                  >
                    <div className={`p-2 rounded-lg ${isSelected ? "bg-white/20" : "bg-purple-500/20"}`}>
                      <User className="h-4 w-4" />
                    </div>
                    <div className="text-left">
                      <div className="font-semibold text-sm">{user.name}</div>
                      <div className={`text-xs ${isSelected ? "text-white/80" : "text-gray-400"}`}>
                        {user.taskCount} task{user.taskCount !== 1 ? "s" : ""}
                      </div>
                    </div>
                  </motion.button>
                );
              });
            })()}
            {selectedUserIds.size > 0 && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setSelectedUserIds(new Set())}
                className="px-4 py-3 rounded-xl glass-card border-2 border-red-500/30 text-red-300 hover:border-red-500/50 transition-all text-sm font-semibold"
              >
                Clear Selection
              </motion.button>
            )}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="glass-card rounded-2xl border border-purple-500/20 p-6">
        <h2 className="text-lg font-bold text-white mb-4">Advanced Filters</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Deadline from</label>
            <input
              type="date"
              value={deadlineFrom}
              onChange={(e) => setDeadlineFrom(e.target.value)}
              className="w-full px-4 py-2 glass-card rounded-lg text-white border border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Deadline to</label>
            <input
              type="date"
              value={deadlineTo}
              onChange={(e) => setDeadlineTo(e.target.value)}
              className="w-full px-4 py-2 glass-card rounded-lg text-white border border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Assigned to</label>
            <select
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="w-full px-4 py-2 glass-card rounded-lg text-white border border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            >
              <option value="" className="bg-gray-800">
                All
              </option>
              {filterUsers.map((u) => (
                <option key={getUserLikeId(u)} value={getUserLikeId(u)} className="bg-gray-800">
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1">Assigned from (creator)</label>
            <select
              value={createdById}
              onChange={(e) => setCreatedById(e.target.value)}
              className="w-full px-4 py-2 glass-card rounded-lg text-white border border-purple-500/30 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
            >
              <option value="" className="bg-gray-800">
                All
              </option>
              {filterUsers.map((u) => (
                <option key={getUserLikeId(u)} value={getUserLikeId(u)} className="bg-gray-800">
                  {u.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 flex gap-3">
          <button
            onClick={() => {
              setDeadlineFrom("");
              setDeadlineTo("");
              setAssignedToId("");
              setCreatedById("");
              setSelectedUserIds(new Set());
            }}
            className="px-4 py-2 glass-card rounded-xl text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all"
          >
            Reset
          </button>
          <button
            onClick={fetchProject}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all"
          >
            Apply
          </button>
        </div>
      </div>

      {/* View Mode Toggle */}
      <div className="flex items-center justify-between">
        <div className="glass-card rounded-xl border border-purple-500/20 p-1 inline-flex gap-1">
          <button
            onClick={() => setViewMode("kanban")}
            className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all flex items-center gap-2 ${
              viewMode === "kanban"
                ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg"
                : "text-gray-400 hover:text-white"
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            Kanban
          </button>
          <button
            onClick={() => setViewMode("table")}
            className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all flex items-center gap-2 ${
              viewMode === "table"
                ? "bg-gradient-to-r from-purple-600 to-blue-600 text-white shadow-lg"
                : "text-gray-400 hover:text-white"
            }`}
          >
            <Table2 className="h-4 w-4" />
            Table
          </button>
        </div>
        <div className="text-sm text-gray-400">
          {tasks.length} task{tasks.length !== 1 ? "s" : ""}
        </div>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent" />
        </div>
      ) : error ? (
        <div className="glass-card border-2 border-red-500/40 rounded-2xl p-5 bg-red-500/10">
          <p className="text-sm text-red-300">{error}</p>
        </div>
      ) : tasks.length === 0 ? (
        <div className="glass-card rounded-2xl border border-purple-500/20 p-12 text-center">
          <p className="text-gray-400 text-lg">No tasks found for these filters.</p>
        </div>
      ) : viewMode === "kanban" ? (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full"
        >
          <KanbanBoard tasks={tasks} projectId={projectId} onTaskUpdate={fetchProject} />
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-6"
        >
          <TaskTable tasks={tasks} />
        </motion.div>
      )}
    </div>
  );
}


