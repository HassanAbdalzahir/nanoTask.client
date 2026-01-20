"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "@/lib/axios";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import { parseApiError } from "@/utils/apiError";
import { Project } from "@/types/project";
import { motion } from "framer-motion";
import Link from "next/link";

export default function ProjectsPage() {
  const { user, isAuthenticated } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Check permission: CEOs always can, others need canCreateProjects flag
  const canCreate = user?.role === "CEO" || (user?.role === "Manager" && user?.canCreateProjects);

  const fetchProjects = useCallback(async () => {
    try {
      const res = await axios.get("/projects");
      const list = res.data.data?.projects || res.data.projects || res.data || [];
      setProjects(Array.isArray(list) ? list : []);
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      addNotification({
        type: "error",
        title: "Failed to load projects",
        message: message || "Failed to load projects",
        duration: 5000,
      });
      setProjects([]);
    }
  }, [addNotification]);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchProjects();
  }, [isAuthenticated, fetchProjects]);

  const createProject = async () => {
    if (!name.trim()) return;
    try {
      setIsLoading(true);
      await axios.post("/projects", { name: name.trim(), description: description.trim() || undefined });
      setName("");
      setDescription("");
      addNotification({
        type: "success",
        title: "Project created",
        message: "Project created successfully",
        duration: 3000,
      });
      fetchProjects();
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      addNotification({
        type: "error",
        title: "Create failed",
        message: message || "Failed to create project",
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen cosmic-gradient pb-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-8"
        >
          <h1 className="text-3xl font-bold text-gradient mb-2">Projects</h1>
          <p className="text-gray-300">Create projects and put tasks inside them — or keep tasks global.</p>
        </motion.div>

        {canCreate && (
          <div className="glass-card rounded-2xl border border-purple-500/20 p-8">
            <h2 className="text-xl font-bold text-white mb-4">Create Project</h2>
            <div className="space-y-3">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Project name"
                className="w-full px-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
              />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description (optional)"
                rows={3}
                className="w-full px-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all resize-none"
              />
              <button
                onClick={createProject}
                disabled={isLoading || !name.trim()}
                className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                {isLoading ? "Creating..." : "Create"}
              </button>
            </div>
          </div>
        )}

        <div className="glass-card rounded-2xl border border-purple-500/20 p-8">
          <h2 className="text-xl font-bold text-white mb-4">All Projects</h2>
          {projects.length === 0 ? (
            <p className="text-gray-400">No projects yet.</p>
          ) : (
            <div className="space-y-3">
              {projects.map((p) => (
                <Link key={p.id} href={`/projects/${p.id}`}>
                  <div className="p-4 rounded-xl border border-purple-500/20 bg-white/5 hover:bg-white/10 transition-colors cursor-pointer">
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-white font-semibold truncate">{p.name}</div>
                        {p.description && (
                          <div className="text-sm text-gray-400 mt-1">{p.description}</div>
                        )}
                      </div>
                      {typeof p._count?.tasks === "number" && (
                        <div className="text-xs text-gray-300 bg-purple-500/15 border border-purple-500/25 px-2 py-1 rounded-lg">
                          {p._count.tasks} tasks
                        </div>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


