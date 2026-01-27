"use client";

import { Task } from "@/types/task";
import { getTaskId } from "@/utils/taskHelpers";
import { format } from "date-fns";
import { motion } from "framer-motion";
import {
  Calendar,
  User,
  CheckCircle,
  Clock,
  AlertCircle,
  Folder,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";

interface TaskTableProps {
  tasks: Task[];
  onStatusChange?: (taskId: string, status: string) => void;
  canUpdateStatus?: boolean;
}

export default function TaskTable({
  tasks,
}: TaskTableProps) {
  const normalizeStatus = (status: string) => status.toLowerCase();

  const getStatusColor = (status: string) => {
    const normalizedStatus = normalizeStatus(status);
    switch (normalizedStatus) {
      case "completed":
        return "bg-green-100 dark:bg-green-500/30 text-green-800 dark:text-green-300 border-green-400 dark:border-green-500/50";
      case "in_progress":
        return "bg-blue-100 dark:bg-blue-500/30 text-blue-800 dark:text-blue-300 border-blue-400 dark:border-blue-500/50";
      case "pending":
        return "bg-yellow-100 dark:bg-yellow-500/30 text-yellow-800 dark:text-yellow-300 border-yellow-400 dark:border-yellow-500/50";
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
    if (!deadline) return "text-gray-500 dark:text-gray-400";
    const deadlineDate = new Date(deadline);
    const now = new Date();
    if (deadlineDate < now) return "text-red-500 dark:text-red-400 font-semibold";
    const diffInHours = (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60);
    if (diffInHours <= 24) return "text-orange-500 dark:text-orange-400 font-semibold";
    if (diffInHours <= 72) return "text-yellow-500 dark:text-yellow-400";
    return "text-green-500 dark:text-green-400";
  };

  if (tasks.length === 0) {
    return (
      <div className="glass-card rounded-2xl border border-purple-500/20 p-12 text-center">
        <p className="text-gray-500 dark:text-gray-400">No tasks found</p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl border border-purple-500/20 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 dark:border-purple-500/20 bg-gray-50 dark:bg-white/5">
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Task
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Project
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Assigned To
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Progress
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Deadline
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Created
              </th>
              <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-purple-500/10">
            {tasks.map((task, index) => {
              const taskId = getTaskId(task);
              const isCompleted = normalizeStatus(task.status) === "completed";
              const isOverdue = !isCompleted && task.deadline && new Date(task.deadline) < new Date();
              const completionPercentage = task.taskCompletionPercentage || 0;

              return (
                <motion.tr
                  key={taskId || `task-${index}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="hover:bg-purple-500/5 dark:hover:bg-purple-500/10 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <Link href={`/tasks/${taskId}`} className="block">
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-semibold text-gray-900 dark:text-white group-hover:text-purple-400 transition-colors line-clamp-2">
                            {task.title}
                          </h3>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                            {task.description}
                          </p>
                        </div>
                      </div>
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    {task.project?.name ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-500/30">
                        <Folder className="h-3 w-3" />
                        {task.project.name}
                      </span>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <User className="h-4 w-4 text-purple-400 flex-shrink-0" />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {(() => {
                          // Handle both assignees array (new format) and assignedTo array (old format)
                          let assignedUsers: Array<{ name: string }> = [];
                          
                          if (task.assignees && Array.isArray(task.assignees) && task.assignees.length > 0) {
                            // New format: assignees array with user objects
                            assignedUsers = task.assignees.map((a: { user?: { name: string }; name?: string }) => a.user || a).filter(Boolean) as Array<{ name: string }>;
                          } else if (task.assignedTo && Array.isArray(task.assignedTo) && task.assignedTo.length > 0) {
                            // Old format: assignedTo array
                            assignedUsers = task.assignedTo as Array<{ name: string }>;
                          } else if (task.assignedTo && typeof task.assignedTo === 'object' && !Array.isArray(task.assignedTo)) {
                            // Single assignedTo object (backward compatibility)
                            assignedUsers = [task.assignedTo];
                          }
                          
                          if (assignedUsers.length === 0) {
                            return "Unassigned";
                          } else if (assignedUsers.length === 1) {
                            return assignedUsers[0].name;
                          } else {
                            return `${assignedUsers.length} assignees`;
                          }
                        })()}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border ${getStatusColor(
                        task.status
                      )}`}
                    >
                      {getStatusIcon(task.status)}
                      <span className="capitalize">
                        {task.status.replace("_", " ")}
                      </span>
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    {task.subtasks && task.subtasks.length > 0 ? (
                      <div className="flex items-center gap-2 min-w-[120px]">
                        <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-300"
                            style={{ width: `${completionPercentage}%` }}
                          />
                        </div>
                        <span className="text-xs font-semibold text-purple-700 dark:text-purple-300 whitespace-nowrap">
                          {completionPercentage}%
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {task.deadline ? (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-purple-400 flex-shrink-0" />
                        <span className={`text-sm ${getPriorityColor(task.deadline)}`}>
                          {format(new Date(task.deadline), "MMM dd, yyyy")}
                        </span>
                        {isOverdue && (
                          <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded border border-red-500/30">
                            Overdue
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400 dark:text-gray-500">No deadline</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      {format(new Date(task.createdAt), "MMM dd, yyyy")}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <Link
                      href={`/tasks/${taskId}`}
                      className="inline-flex items-center gap-1 text-sm text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 transition-colors"
                    >
                      View
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
