"use client";

import { Task } from "@/types/task";
import { getTaskId } from "@/utils/taskHelpers";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { Calendar, User, Clock, CheckCircle, AlertCircle } from "lucide-react";
import Link from "next/link";

interface TaskCardProps {
  task: Task;
}

export default function TaskCard({ task }: TaskCardProps) {
  // Normalize status to lowercase for consistent comparison
  const normalizeStatus = (status: string) => status.toLowerCase();

  const getStatusColor = (status: string) => {
    const normalizedStatus = normalizeStatus(status);
    switch (normalizedStatus) {
      case "completed":
        return "bg-green-100 dark:bg-green-500/30 text-green-800 dark:text-green-300 border-green-400 dark:border-green-500/50 shadow-sm dark:shadow-green-500/20";
      case "in_progress":
        return "bg-blue-100 dark:bg-blue-500/30 text-blue-800 dark:text-blue-300 border-blue-400 dark:border-blue-500/50 shadow-sm dark:shadow-blue-500/20";
      case "pending":
        return "bg-yellow-100 dark:bg-yellow-500/30 text-yellow-800 dark:text-yellow-300 border-yellow-400 dark:border-yellow-500/50 shadow-sm dark:shadow-yellow-500/20";
      default:
        return "bg-gray-100 dark:bg-gray-500/30 text-gray-800 dark:text-gray-300 border-gray-400 dark:border-gray-500/50";
    }
  };

  const getStatusIcon = (status: string) => {
    const normalizedStatus = normalizeStatus(status);
    switch (normalizedStatus) {
      case "completed":
        return <CheckCircle className="h-4 w-4 text-green-700 dark:text-green-300" />;
      case "in_progress":
        return <Clock className="h-4 w-4 text-blue-700 dark:text-blue-300" />;
      case "pending":
        return <AlertCircle className="h-4 w-4 text-yellow-700 dark:text-yellow-300" />;
      default:
        return <Clock className="h-4 w-4 text-gray-700 dark:text-gray-300" />;
    }
  };

  const getPriorityColor = (deadline?: string) => {
    if (!deadline)
      return "bg-gray-100 dark:bg-gray-500/20 text-gray-600 dark:text-gray-400 border-gray-300 dark:border-gray-500/30";

    const deadlineDate = new Date(deadline);
    const now = new Date();
    const diffInHours =
      (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (deadlineDate < now)
      return "bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 border-red-300 dark:border-red-500/40 shadow-sm dark:shadow-none";
    if (diffInHours <= 24)
      return "bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-400 border-orange-300 dark:border-orange-500/40 shadow-sm dark:shadow-none";
    if (diffInHours <= 72)
      return "bg-yellow-100 dark:bg-yellow-500/20 text-yellow-700 dark:text-yellow-400 border-yellow-300 dark:border-yellow-500/40 shadow-sm dark:shadow-none";
    return "bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-400 border-green-300 dark:border-green-500/40 shadow-sm dark:shadow-none";
  };

  const getPriorityText = (deadline?: string) => {
    if (!deadline) return "No deadline";

    const deadlineDate = new Date(deadline);
    const now = new Date();
    const diffInHours =
      (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (deadlineDate < now) return "Overdue";
    if (diffInHours <= 24) return "Urgent";
    if (diffInHours <= 72) return "Soon";
    return "Normal";
  };

  // Get task ID - handle both PostgreSQL (id) and MongoDB (_id) formats
  const taskId = getTaskId(task);

  return (
    <Link href={`/tasks/${taskId}`}>
      <motion.div
        whileHover={{ y: -5, scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className="glass-card rounded-2xl border border-gray-200 dark:border-purple-500/20 hover:border-purple-300 dark:hover:border-purple-500/40 p-6 cursor-pointer transition-all group relative overflow-hidden h-full shadow-md hover:shadow-lg dark:shadow-none dark:hover:shadow-none"
      >
        {/* Hover gradient effect */}
        <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-blue-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />

        <div className="relative z-10">
          <div className="flex justify-between items-start mb-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white line-clamp-2 flex-1 pr-2">
              {task.title}
            </h3>
            <span
              className={`px-3 py-1 text-xs font-semibold rounded-lg border ${getPriorityColor(
                task.deadline
              )} flex-shrink-0`}
            >
              {getPriorityText(task.deadline)}
            </span>
          </div>

          <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 line-clamp-3 leading-relaxed">
            {task.description}
          </p>

          <div className="flex flex-col gap-3 mb-4">
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <Calendar className="h-4 w-4 text-purple-400 flex-shrink-0" />
              <span>
                {task.deadline
                  ? format(new Date(task.deadline), "MMM dd, yyyy")
                  : "No due date"}
              </span>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <User className="h-4 w-4 text-purple-400 flex-shrink-0" />
              <span>{task.assignedTo?.name || "Unassigned"}</span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-purple-500/20">
            <span
              className={`flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-lg border-2 ${getStatusColor(
                task.status
              )} ${
                normalizeStatus(task.status) === "pending" ? "glow-pulse" :
                normalizeStatus(task.status) === "in_progress" ? "animate-pulse" :
                normalizeStatus(task.status) === "completed" ? "" : ""
              }`}
            >
              {getStatusIcon(task.status)}
              <span className="capitalize font-semibold">
                {task.status.replace("_", " ")}
              </span>
            </span>

            <div className="text-xs text-gray-500">
              by {task.createdBy?.name || "Unknown"}
            </div>
          </div>
        </div>
      </motion.div>
    </Link>
  );
}
