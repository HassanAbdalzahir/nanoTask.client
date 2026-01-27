"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { Task, SubTask } from "@/types/task";
import { getTaskId, SocketTaskEvent } from "@/utils/taskHelpers";
import { getCommentId } from "@/utils/commentHelpers";
import { getUserId } from "@/utils/userHelpers";
import {
  ArrowLeft,
  Calendar,
  User,
  MessageSquare,
  Send,
  Clock,
  Edit3,
  CheckCircle,
  AlertCircle,
  Sparkles,
  X,
  FileText,
  Layers,
} from "lucide-react";
import { format } from "date-fns";
import axios from "@/lib/axios";
import { parseApiError } from "@/utils/apiError";
import { useNotificationStore } from "@/store/notificationStore";
import { initializeSocket } from "@/lib/socket";
import TaskAttachments from "@/components/TaskAttachments";
import SubTaskList from "@/components/SubTaskList";
import TaskHistory from "@/components/TaskHistory";

interface TaskDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default function TaskDetailPage({ params }: TaskDetailPageProps) {
  const { user, isAuthenticated } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const router = useRouter();
  const [task, setTask] = useState<Task | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [newComment, setNewComment] = useState("");
  const [commentAttachments, setCommentAttachments] = useState<File[]>([]);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isAddingComment, setIsAddingComment] = useState(false);
  const [taskId, setTaskId] = useState<string>("");
  const [, setTaskCompletionPercentage] = useState(0);
  
  // Use ref to store latest addNotification to avoid dependency array issues
  const addNotificationRef = useRef(addNotification);
  useEffect(() => {
    addNotificationRef.current = addNotification;
  }, [addNotification]);

  const fetchTask = useCallback(async () => {
    if (!taskId) return;

    try {
      setIsLoading(true);
      setError("");
      const response = await axios.get(`/tasks/${taskId}`);
      const fetchedTask = response.data.data.task;
      setTask(fetchedTask);
      
      // Fetch subtasks and completion percentage
      try {
        const subtasksResponse = await axios.get(`/tasks/${taskId}/subtasks`);
        const subtasks = subtasksResponse.data.data?.subtasks || [];
        const completionPercentage = subtasksResponse.data.data?.taskCompletionPercentage || 0;
        setTask({ ...fetchedTask, subtasks, taskCompletionPercentage: completionPercentage });
        setTaskCompletionPercentage(completionPercentage);
      } catch (err) {
        // Subtasks might not exist yet, that's okay
        console.log("No subtasks found or error fetching:", err);
      }
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      const errorMessage = message || "Failed to load task details";
      setError(errorMessage);
      addNotificationRef.current({
        type: "error",
        title: "Failed to Load Task",
        message: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    const getParams = async () => {
      const resolvedParams = await params;
      setTaskId(resolvedParams.id);
    };
    getParams();
  }, [params]);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
      return;
    }

    if (taskId) {
      fetchTask();

      // Set up socket listeners for real-time updates
      const token = localStorage.getItem("accessToken");
      if (token) {
        const socket = initializeSocket(token);

        // Listen for status changes
        socket.on("task:status_changed", (data: SocketTaskEvent) => {
          const currentTaskId = taskId;
          if (data.data.taskId === currentTaskId && data.data.task) {
            const updatedTask = data.data.task;
            setTask(updatedTask);
            // Defer notification outside of render
            setTimeout(() => {
              addNotificationRef.current({
                type: "info",
                title: "Status Updated",
                message: `Task status changed to ${getStatusText(updatedTask.status)}`,
                duration: 3000,
              });
            }, 0);
          }
        });

        // Listen for comment additions
        socket.on("task:comment_added", (data: SocketTaskEvent) => {
          const currentTaskId = taskId;
          if (data.data.taskId === currentTaskId && data.data.task) {
            setTask(data.data.task);
            // Don't show notification if we're the one who added the comment
            // (it's already shown locally)
          }
        });

        // Listen for general task updates (including phase changes)
        socket.on("task:updated", (data: SocketTaskEvent) => {
          const currentTaskId = taskId;
          if (data.data.taskId === currentTaskId && data.data.task) {
            const updatedTask = data.data.task;
            // Check if phase changed before updating
            setTask((prevTask) => {
              // Store phase change info for notification outside of render
              if (prevTask && prevTask.currentPhaseId !== updatedTask.currentPhaseId) {
                const oldPhase = prevTask.currentPhase?.name || "previous phase";
                const newPhase = updatedTask.currentPhase?.name || "new phase";
                // Defer notification outside of render cycle
                setTimeout(() => {
                  addNotificationRef.current({
                    type: "info",
                    title: "Phase Updated",
                    message: `Task phase changed from "${oldPhase}" to "${newPhase}"`,
                    duration: 3000,
                  });
                }, 0);
              }
              return updatedTask;
            });
          }
        });

        // Cleanup on unmount
        return () => {
          socket.off("task:status_changed");
          socket.off("task:comment_added");
          socket.off("task:updated");
        };
      }
    }
  }, [isAuthenticated, router, taskId, fetchTask]);

  const updateTaskStatus = async (
    status: "pending" | "in_progress" | "completed"
  ) => {
    if (!task) return;

    try {
      setIsUpdatingStatus(true);
      const currentTaskId = getTaskId(task);
      const response = await axios.put(`/tasks/${currentTaskId}/status`, { status });
      setTask(response.data.data.task);

      // Show success notification
      addNotification({
        type: "success",
        title: "Status Updated",
        message: `Task "${task.title}" status changed to ${getStatusText(
          status
        )}`,
        duration: 4000,
      });
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      const errorMessage = message || "Failed to update task status";
      setError(errorMessage);

      addNotification({
        type: "error",
        title: "Update Failed",
        message: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const addComment = async () => {
    if (!task || !newComment.trim()) return;

    try {
      setIsAddingComment(true);
      const currentTaskId = getTaskId(task);
      const form = new FormData();
      form.append("message", newComment.trim());
      commentAttachments.forEach((f) => form.append("attachments", f));

      const response = await axios.post(`/tasks/${currentTaskId}/comments`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setTask(response.data.data.task);
      setNewComment("");
      setCommentAttachments([]);

      // Show success notification
      addNotification({
        type: "success",
        title: "Comment Added",
        message: "Your comment has been added to the task",
        duration: 3000,
      });
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      const errorMessage = message || "Failed to add comment";
      setError(errorMessage);

      addNotification({
        type: "error",
        title: "Comment Failed",
        message: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsAddingComment(false);
    }
  };

  // Normalize status to lowercase for consistent comparison
  const normalizeStatus = (status: string) => status.toLowerCase();

  const getStatusColor = (status: string) => {
    const normalizedStatus = normalizeStatus(status);
    switch (normalizedStatus) {
      case "pending":
        return "bg-gradient-to-r from-yellow-500/30 to-orange-500/30 text-yellow-300 border-yellow-500/50 shadow-lg shadow-yellow-500/20";
      case "in_progress":
        return "bg-gradient-to-r from-blue-500/30 to-cyan-500/30 text-blue-300 border-blue-500/50 shadow-lg shadow-blue-500/20";
      case "completed":
        return "bg-gradient-to-r from-green-500/30 to-emerald-500/30 text-green-300 border-green-500/50 shadow-lg shadow-green-500/20";
      default:
        return "bg-gradient-to-r from-gray-500/30 to-gray-600/30 text-gray-300 border-gray-500/50";
    }
  };

  const getStatusIcon = (status: string) => {
    const normalizedStatus = normalizeStatus(status);
    switch (normalizedStatus) {
      case "pending":
        return <Clock className="h-4 w-4" />;
      case "in_progress":
        return <AlertCircle className="h-4 w-4" />;
      case "completed":
        return <CheckCircle className="h-4 w-4" />;
      default:
        return <Clock className="h-4 w-4" />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "pending":
        return "Pending";
      case "in_progress":
        return "In Progress";
      case "completed":
        return "Completed";
      default:
        return status;
    }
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

  if (!task) {
    return (
      <div className="min-h-screen cosmic-gradient flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-12 text-center max-w-md"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.2, type: "spring" }}
            className="inline-block mb-6"
          >
            <AlertCircle className="h-20 w-20 text-gray-600 mx-auto opacity-50" />
          </motion.div>
          <h2 className="text-2xl font-bold text-white mb-3">Task not found</h2>
          <p className="text-gray-400 mb-6">
            The task you&apos;re looking for doesn&apos;t exist or has been deleted.
          </p>
          <motion.button
            whileHover={{ scale: 1.05, y: -2 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all"
          >
            <ArrowLeft className="h-5 w-5" />
            Back
          </motion.button>
        </motion.div>
      </div>
    );
  }

  const isCompleted = normalizeStatus(task.status) === "completed";
  const isOverdue = !isCompleted && task.deadline && new Date(task.deadline) < new Date();
  
  // Handle multi-assignment: check if current user is in assignees
  const userId = user ? getUserId(user) : undefined;
  let isAssignedToCurrentUser = false;
  
  // Check new format: assignees array
  if (task.assignees && Array.isArray(task.assignees) && userId) {
    isAssignedToCurrentUser = task.assignees.some(
      (assignee) => assignee.userId === userId || assignee.user?.id === userId
    );
  }
  // Check assignees array (new format)
  if (task.assignees && Array.isArray(task.assignees) && userId) {
    isAssignedToCurrentUser = task.assignees.some(
      (assignee: { user?: { id?: string; _id?: string }; id?: string; _id?: string }) => {
        const user = assignee.user || assignee;
        return user?.id === userId || user?._id === userId;
      }
    );
  }
  // Check old format: assignedTo (single or array)
  else if (task.assignedTo && userId && !isAssignedToCurrentUser) {
    if (Array.isArray(task.assignedTo)) {
      isAssignedToCurrentUser = task.assignedTo.some(
        (user) => (user as { id?: string; _id?: string }).id === userId || (user as { id?: string; _id?: string })._id === userId
      );
    } else if (typeof task.assignedTo === "object" && task.assignedTo !== null) {
      const assignedTo = task.assignedTo as { id?: string; _id?: string };
      isAssignedToCurrentUser = 
        assignedTo.id === userId || 
        assignedTo._id === userId;
    }
  }
  
  const canUpdateStatus = isAssignedToCurrentUser || user?.role === "CEO";
  const canAddComments = true; // All authenticated users can comment
  const canEditSubtasks = isAssignedToCurrentUser || task.createdBy?.id === userId || user?.role === "CEO";
  
  const handleSubTasksChange = (updatedSubtasks: SubTask[], completionPercentage: number) => {
    setTask({ ...task, subtasks: updatedSubtasks, taskCompletionPercentage: completionPercentage });
    setTaskCompletionPercentage(completionPercentage);
    // Refetch task to get updated phase (phase updates automatically on backend)
    // Small delay to allow backend to process phase update
    setTimeout(() => {
      fetchTask();
    }, 500);
  };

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
          className="flex items-center justify-between"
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
        </motion.div>

        {/* Task Details Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6 mb-8">
            <div className="flex-1">
              <div className="flex items-center gap-4 mb-4">
                <h1 className="text-3xl sm:text-4xl font-bold text-gradient">
                  {task.title}
                </h1>
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.3, type: "spring" }}
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold border-2 backdrop-blur-sm ${getStatusColor(
                    task.status
                  )} ${
                    task.status === "pending" ? "glow-pulse" :
                    task.status === "in_progress" ? "animate-pulse" :
                    task.status === "completed" ? "glow-purple" : ""
                  }`}
                >
                  {getStatusIcon(task.status)}
                  <span className="capitalize drop-shadow-lg">
                    {getStatusText(task.status).replace("_", " ")}
                  </span>
                </motion.span>
              </div>
              <p className="text-lg text-gray-300 leading-relaxed">
                {task.description}
              </p>
            </div>
          </div>

          {/* Task Info Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="space-y-4">
              <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4">
                Task Information
              </h3>
              
              <div className="flex items-center gap-3 text-gray-300">
                <div className="p-2 rounded-lg bg-purple-500/20 border border-purple-500/30">
                  <User className="h-5 w-5 text-purple-400" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Assigned to</p>
                  <p className="font-semibold text-white">
                    {(() => {
                      // Handle assignees array (new format)
                      if (task.assignees && Array.isArray(task.assignees) && task.assignees.length > 0) {
                        const assignedUsers = task.assignees.map((a: { user?: { name?: string }; name?: string }) => a.user || a).filter(Boolean);
                        if (assignedUsers.length === 1) {
                          return (assignedUsers[0] as { name?: string }).name || "Assigned";
                        }
                        return `${assignedUsers.length} assignees`;
                      }
                      // Handle old format: assignedTo (single or array)
                      if (Array.isArray(task.assignedTo) && task.assignedTo.length > 0) {
                        if (task.assignedTo.length === 1) {
                          return ((task.assignedTo[0] as { name?: string }).name) || "Assigned";
                        }
                        return `${task.assignedTo.length} assignees`;
                      }
                      if (task.assignedTo && typeof task.assignedTo === "object") {
                        return ((task.assignedTo as { name?: string }).name) || "Assigned";
                      }
                      return "Unassigned";
                    })()}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-gray-300">
                <div className="p-2 rounded-lg bg-blue-500/20 border border-blue-500/30">
                  <User className="h-5 w-5 text-blue-400" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Created by</p>
                  <p className="font-semibold text-white">
                    {task.createdBy?.name || "Unknown"}
                  </p>
                </div>
              </div>

              {task.deadline && (
                <div className="flex items-center gap-3 text-gray-300">
                  <div className={`p-2 rounded-lg border ${
                    isOverdue
                      ? "bg-red-500/20 border-red-500/30"
                      : "bg-yellow-500/20 border-yellow-500/30"
                  }`}>
                    <Calendar className={`h-5 w-5 ${
                      isOverdue ? "text-red-400" : "text-yellow-400"
                    }`} />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Deadline</p>
                    <p className={`font-semibold ${
                      isOverdue ? "text-red-400" : "text-white"
                    }`}>
                      {format(new Date(task.deadline), "MMM dd, yyyy HH:mm")}
                      {isOverdue && (
                        <span className="ml-2 text-xs bg-red-500/20 text-red-400 px-2 py-1 rounded border border-red-500/30">
                          Overdue
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3 text-gray-300">
                <div className="p-2 rounded-lg bg-gray-500/20 border border-gray-500/30">
                  <Clock className="h-5 w-5 text-gray-400" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Created</p>
                  <p className="font-semibold text-white">
                    {format(new Date(task.createdAt), "MMM dd, yyyy HH:mm")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-gray-300">
                <div className="p-2 rounded-lg bg-purple-500/20 border border-purple-500/30">
                  <FileText className="h-5 w-5 text-purple-400" />
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">Project</p>
                  <p className="font-semibold text-white">
                    {task.project?.name || "Global"}
                  </p>
                </div>
              </div>

              {task.currentPhase && (
                <div className="flex items-center gap-3 text-gray-300">
                  <div 
                    className="p-2 rounded-lg border"
                    style={{
                      backgroundColor: `${task.currentPhase.color}20`,
                      borderColor: `${task.currentPhase.color}40`,
                    }}
                  >
                    <Layers className="h-5 w-5" style={{ color: task.currentPhase.color }} />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Phase</p>
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: task.currentPhase.color }}
                      />
                      <p className="font-semibold text-white">
                        {task.currentPhase.name}
                      </p>
                    </div>
                    {task.currentPhase.description && (
                      <p className="text-xs text-gray-400 mt-1">
                        {task.currentPhase.description}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Status Update Section */}
            {canUpdateStatus && (
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
                  <Edit3 className="h-4 w-4" />
                  Update Status
                </h3>
                <div className="flex flex-wrap gap-3">
                  {[
                    { status: "pending" as const, label: "Pending", color: "yellow" },
                    { status: "in_progress" as const, label: "In Progress", color: "blue" },
                    { status: "completed" as const, label: "Completed", color: "green" },
                  ].map(({ status, label, color }) => {
                    const isActive = task.status === status;
                    const getActiveClasses = () => {
                      switch (color) {
                        case "yellow":
                          return "bg-yellow-500/30 text-yellow-400 border-2 border-yellow-500/50 glow-purple";
                        case "blue":
                          return "bg-blue-500/30 text-blue-400 border-2 border-blue-500/50 glow-blue";
                        case "green":
                          return "bg-green-500/30 text-green-400 border-2 border-green-500/50 glow-purple";
                        default:
                          return "glass-card text-gray-400 border border-purple-500/30";
                      }
                    };
                    
                    return (
                      <motion.button
                        key={status}
                        whileHover={{ scale: !isActive ? 1.05 : 1, y: -2 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => updateTaskStatus(status)}
                        disabled={isUpdatingStatus || isActive}
                        className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                          isActive
                            ? getActiveClasses()
                            : "glass-card text-gray-400 border border-purple-500/30 hover:border-purple-500/50 hover:text-white"
                        } disabled:opacity-50 disabled:cursor-not-allowed`}
                      >
                        {label}
                      </motion.button>
                    );
                  })}
                </div>
                {isUpdatingStatus && (
                  <div className="flex items-center gap-2 text-sm text-gray-400">
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-purple-500 border-t-transparent"></div>
                    Updating status...
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>

        {/* Subtasks Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-8"
        >
          <SubTaskList
            taskId={taskId}
            subtasks={task.subtasks || []}
            onSubTasksChange={handleSubTasksChange}
            canEdit={canEditSubtasks}
            taskCurrentPhaseId={task.currentPhaseId}
          />
        </motion.div>

        {/* Task Attachments */}
        {task.attachments && task.attachments.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="glass-card rounded-2xl border border-purple-500/20 p-8"
          >
            <h3 className="text-xl font-bold text-white mb-2">Attachments</h3>
            <TaskAttachments attachments={task.attachments} />
          </motion.div>
        )}

        {/* Task History Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-8"
        >
          <TaskHistory taskId={taskId} />
        </motion.div>

        {/* Comments Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="glass-card rounded-2xl border border-purple-500/20 p-8"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-purple-500/20 border border-purple-500/30">
              <MessageSquare className="h-5 w-5 text-purple-400" />
            </div>
            <h3 className="text-xl font-bold text-white">
              Comments <span className="text-purple-400">({task.comments?.length || 0})</span>
            </h3>
          </div>

          {/* Add Comment */}
          {canAddComments && (
            <div className="mb-8">
              <div className="flex flex-col gap-3">
                <input
                  type="file"
                  multiple
                  onChange={(e) => setCommentAttachments(Array.from(e.target.files || []))}
                  className="w-full px-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15"
                  disabled={isAddingComment}
                />
                {commentAttachments.length > 0 && (
                  <div className="text-xs text-gray-400">
                    {commentAttachments.length} file(s) selected
                  </div>
                )}

                <div className="flex gap-3">
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Add a comment..."
                    className="w-full px-4 py-3 pr-12 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15"
                    onKeyPress={(e) => e.key === "Enter" && !isAddingComment && addComment()}
                    disabled={isAddingComment}
                  />
                </div>
                <motion.button
                  whileHover={{ scale: 1.05, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={addComment}
                  disabled={!newComment.trim() || isAddingComment}
                  className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
                >
                  {isAddingComment ? (
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                  ) : (
                    <>
                      <Send className="h-5 w-5" />
                      <span>Send</span>
                    </>
                  )}
                </motion.button>
                </div>
              </div>
            </div>
          )}

          {/* Comments List */}
          <div className="space-y-4">
            <AnimatePresence mode="wait">
              {!task.comments || task.comments.length === 0 ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center py-12"
                >
                  <MessageSquare className="h-16 w-16 text-gray-600 mx-auto mb-4 opacity-50" />
                  <p className="text-gray-400">No comments yet. Be the first to comment!</p>
                </motion.div>
              ) : (
                (task.comments || []).map((comment, index) => {
                  const commentId = getCommentId(comment);
                  // Backend returns 'user' relation, but we support both 'user' and 'createdBy' for compatibility
                  const commentAuthor = comment.user || comment.createdBy;
                  const authorName = commentAuthor?.name || "Unknown";
                  const authorInitial = authorName.charAt(0).toUpperCase();
                  
                  return (
                    <motion.div
                      key={commentId || index}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="glass-card border-l-4 border-l-purple-500/50 rounded-xl p-5 bg-purple-500/5 hover:bg-purple-500/10 transition-all"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="h-8 w-8 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center">
                            <span className="text-sm font-bold text-white">
                              {authorInitial}
                            </span>
                          </div>
                          <span className="text-sm font-bold text-white">
                            {authorName}
                          </span>
                        </div>
                        <span className="text-xs text-gray-500">
                          {format(new Date(comment.createdAt), "MMM dd, yyyy HH:mm")}
                        </span>
                      </div>
                      <p className="text-sm text-gray-300 leading-relaxed pl-11">
                        {comment.message}
                      </p>
                      {comment.attachments && comment.attachments.length > 0 && (
                        <div className="pl-11 mt-3">
                          <TaskAttachments attachments={comment.attachments} />
                        </div>
                      )}
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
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
              <div className="flex items-center gap-3">
                <AlertCircle className="h-6 w-6 text-red-400 flex-shrink-0" />
                <p className="text-sm text-red-300">{error}</p>
                <button
                  onClick={() => setError("")}
                  className="ml-auto p-1 hover:bg-red-500/20 rounded-lg transition-colors"
                >
                  <X className="h-4 w-4 text-red-400" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
