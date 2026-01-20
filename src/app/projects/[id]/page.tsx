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
import TaskCard from "@/components/TaskCard";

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
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [deadlineFrom, setDeadlineFrom] = useState("");
  const [deadlineTo, setDeadlineTo] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [createdById, setCreatedById] = useState("");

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
      setTasks(Array.isArray(proj?.tasks) ? proj.tasks : []);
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
  }, [projectId, queryParams, addNotification]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  if (!isAuthenticated) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gradient">{project?.name || "Project"}</h1>
          {project?.description && <p className="text-gray-300 mt-2">{project.description}</p>}
        </div>
        <button
          onClick={() => router.push("/projects")}
          className="px-4 py-2 glass-card rounded-xl text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all"
        >
          Back
        </button>
      </div>

      {/* Filters */}
      <div className="glass-card rounded-2xl border border-purple-500/20 p-6">
        <h2 className="text-lg font-bold text-white mb-4">Filters</h2>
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

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent" />
        </div>
      ) : error ? (
        <div className="glass-card border-2 border-red-500/40 rounded-2xl p-5 bg-red-500/10">
          <p className="text-sm text-red-300">{error}</p>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-white">Tasks</h2>
            <div className="text-sm text-gray-400">{tasks.length} tasks</div>
          </div>
          {tasks.length === 0 ? (
            <div className="text-center py-12 text-gray-400">No tasks found for these filters.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {tasks.map((t, idx) => (
                <motion.div
                  key={(t.id || t._id || String(idx)) as string}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.03 }}
                >
                  <TaskCard task={t} />
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}


