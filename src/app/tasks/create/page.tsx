"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { User } from "@/types/user";
import { ArrowLeft, Plus, Sparkles, AlertTriangle } from "lucide-react";
import axios from "@/lib/axios";
import { parseApiError } from "@/utils/apiError";
import AssignTaskForm from "@/components/AssignTaskForm";
import { useNotificationStore } from "@/store/notificationStore";

export default function CreateTaskPage() {
  const { user, isAuthenticated } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const router = useRouter();
  const [subordinates, setSubordinates] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchSubordinates = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      let endpoint = "/users/subordinates";
      if (user?.role === "CEO") {
        endpoint = "/users";
      }

      const response = await axios.get(endpoint);
      const usersData =
        response.data.data?.users ||
        response.data.data?.subordinates ||
        response.data.users ||
        response.data.subordinates ||
        response.data ||
        [];
      const fetchedSubordinates = Array.isArray(usersData) ? usersData : [];

      setSubordinates(fetchedSubordinates);
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      const errorMessage = message || "Failed to load subordinates";
      setError(errorMessage);
      addNotification({
        type: "error",
        title: "Failed to Load Subordinates",
        message: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  }, [user?.role, addNotification]);

  useEffect(() => {
    if (!isAuthenticated) {
      // Check if we're already on login/register page to avoid redirect loops
      if (typeof window !== "undefined") {
        const currentPath = window.location.pathname;
        if (currentPath !== "/login" && currentPath !== "/register") {
          router.push("/login");
        }
      }
      return;
    }

    if (user?.role === "Employee") {
      router.push("/dashboard");
      return;
    }

    fetchSubordinates();
  }, [isAuthenticated, router, user, fetchSubordinates]);

  const handleTaskCreated = () => {
    addNotification({
      type: "success",
      title: "Task Created",
      message: "Task has been created successfully!",
      duration: 3000,
    });
    router.push("/tasks");
  };

  if (!isAuthenticated || user?.role === "Employee") {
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
          className="flex items-center gap-6"
        >
          <motion.button
            whileHover={{ scale: 1.05, x: -5 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 px-4 py-2 glass-card rounded-xl text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all"
          >
            <ArrowLeft className="h-5 w-5" />
            Back
          </motion.button>
          <div>
            <h1 className="text-4xl sm:text-5xl font-bold text-gradient mb-2">
              Create New Task
            </h1>
            <p className="text-lg text-gray-400">
              Assign a new task to your subordinates
            </p>
          </div>
        </motion.div>

        {/* Task Creation Form */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="max-w-3xl"
        >
          <AnimatePresence mode="wait">
            {subordinates.length === 0 ? (
              <motion.div
                key="no-subordinates"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-card border-2 border-yellow-500/40 rounded-2xl p-8 bg-yellow-500/10"
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    <div className="p-3 rounded-xl bg-yellow-500/20">
                      <AlertTriangle className="h-6 w-6 text-yellow-400" />
                    </div>
                  </div>
                  <div className="flex-1">
                    <h3 className="text-xl font-bold text-yellow-300 mb-2">
                      No Subordinates Found
                    </h3>
                    <p className="text-yellow-200/80 mb-6">
                      You need to have subordinates before you can assign tasks.
                      Please create some users first.
                    </p>
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => router.push("/dashboard")}
                      className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-yellow-600 to-orange-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all"
                    >
                      <Plus className="h-5 w-5" />
                      Create Users
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="form"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <AssignTaskForm
                  subordinates={subordinates}
                  currentUser={user}
                  onTaskCreated={handleTaskCreated}
                />
              </motion.div>
            )}
          </AnimatePresence>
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
