"use client";

import { Task } from "@/types/task";
import { motion } from "framer-motion";
import { Calendar, Clock, CheckCircle, AlertCircle, Paperclip, Tag, MoreVertical, ListTodo } from "lucide-react";
import { format, isPast, differenceInHours } from "date-fns";
import Link from "next/link";
import { getTaskId } from "@/utils/taskHelpers";
import { useState } from "react";

interface KanbanTaskCardProps {
  task: Task;
  phaseColor: string;
  onDragStart: (task: Task) => void;
  isDragging?: boolean;
}

export default function KanbanTaskCard({
  task,
  phaseColor,
  onDragStart,
  isDragging = false,
}: KanbanTaskCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const normalizeStatus = (status: string) => status.toLowerCase();

  const getStatusColor = (status: string) => {
    const normalizedStatus = normalizeStatus(status);
    switch (normalizedStatus) {
      case "completed":
        return "bg-green-500/20 text-green-300 border-green-500/40";
      case "in_progress":
        return "bg-blue-500/20 text-blue-300 border-blue-500/40";
      case "pending":
        return "bg-yellow-500/20 text-yellow-300 border-yellow-500/40";
      default:
        return "bg-gray-500/20 text-gray-300 border-gray-500/40";
    }
  };

  const getStatusIcon = (status: string) => {
    const normalizedStatus = normalizeStatus(status);
    switch (normalizedStatus) {
      case "completed":
        return <CheckCircle className="h-3 w-3" />;
      case "in_progress":
        return <Clock className="h-3 w-3" />;
      case "pending":
        return <AlertCircle className="h-3 w-3" />;
      default:
        return <Clock className="h-3 w-3" />;
    }
  };

  const getPriorityColor = (deadline?: string, status?: string) => {
    const isCompleted = normalizeStatus(status || "") === "completed";
    if (!deadline) return { text: "text-gray-400", bg: "bg-gray-500/10", urgent: false };
    if (isCompleted) return { text: "text-green-400", bg: "bg-green-500/10", urgent: false };
    
    const deadlineDate = new Date(deadline);
    const now = new Date();
    const diffInHours = differenceInHours(deadlineDate, now);
    
    if (isPast(deadlineDate)) {
      return { text: "text-red-400", bg: "bg-red-500/20", urgent: true };
    }
    if (diffInHours <= 24) {
      return { text: "text-orange-400", bg: "bg-orange-500/20", urgent: true };
    }
    if (diffInHours <= 72) {
      return { text: "text-yellow-400", bg: "bg-yellow-500/20", urgent: false };
    }
    return { text: "text-green-400", bg: "bg-green-500/10", urgent: false };
  };

  const taskId = getTaskId(task);
  
  // Get assignees - handle both old and new format
  const assignees = task.assignees || (task.assignedTo ? (Array.isArray(task.assignedTo) ? task.assignedTo : [task.assignedTo]) : []);
  
  // Get assignee names and avatars
  const assigneeNames = assignees.map((a: { user?: { name: string }; name?: string }) => a.user?.name || a.name || "Unknown").slice(0, 3);
  const remainingCount = Math.max(0, assignees.length - 3);
  
  // Get initials for avatars
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const priorityInfo = getPriorityColor(task.deadline, task.status);
  const subtaskCount = task.subtasks?.length || 0;
  const completedSubtasks = task.subtasks?.filter((st) => {
    const status = normalizeStatus(st.status || "");
    return status === "completed";
  }).length || 0;
  const attachmentCount = task.attachments?.length || 0;
  const labelCount = task.labels?.length || 0;
  
  // Calculate completion percentage if not provided
  const calculateCompletionPercentage = () => {
    if (task.taskCompletionPercentage !== undefined && task.taskCompletionPercentage !== null) {
      return task.taskCompletionPercentage;
    }
    if (subtaskCount > 0) {
      return Math.round((completedSubtasks / subtaskCount) * 100);
    }
    return 0;
  };
  
  const completionPercentage = calculateCompletionPercentage();

  return (
    <motion.div
      draggable
      onDragStart={() => onDragStart(task)}
      whileHover={{ scale: 1.02, y: -4 }}
      whileTap={{ scale: 0.98 }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ 
        opacity: isDragging ? 0.8 : 1,
        y: 0,
        scale: isDragging ? 0.95 : 1,
        rotate: isDragging ? 2 : 0
      }}
      exit={{ opacity: 0, scale: 0.9, y: -10 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`rounded-lg p-4 cursor-move transition-all group relative overflow-hidden ${
        isDragging
          ? "shadow-2xl shadow-purple-500/40 ring-2 ring-purple-500/30"
          : "hover:shadow-xl"
      }`}
      style={{
        borderLeft: `4px solid ${phaseColor}`,
        borderTop: isDragging ? "1px solid rgba(168, 85, 247, 0.6)" : "1px solid rgba(168, 85, 247, 0.2)",
        borderRight: isDragging ? "1px solid rgba(168, 85, 247, 0.6)" : "1px solid rgba(168, 85, 247, 0.2)",
        borderBottom: isDragging ? "1px solid rgba(168, 85, 247, 0.6)" : "1px solid rgba(168, 85, 247, 0.2)",
        background: isHovered 
          ? `linear-gradient(135deg, rgba(31, 41, 55, 1) 0%, rgba(17, 24, 39, 1) 100%), linear-gradient(135deg, ${phaseColor}40 0%, transparent 100%)`
          : `linear-gradient(135deg, rgba(31, 41, 55, 1) 0%, rgba(17, 24, 39, 1) 100%), linear-gradient(135deg, ${phaseColor}30 0%, transparent 100%)`,
        position: "relative",
        isolation: "isolate",
        boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.3), 0 2px 4px -1px rgba(0, 0, 0, 0.2)",
      }}
    >
      {/* Phase color accent - always visible, wider for better visibility */}
      <div
        className="absolute top-0 left-0 w-2 h-full z-0"
        style={{ 
          backgroundColor: phaseColor,
          boxShadow: `0 0 12px ${phaseColor}60`,
        }}
      />

      {/* Urgent indicator */}
      {priorityInfo.urgent && task.deadline && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full animate-pulse ring-2 ring-red-500/50"
        />
      )}

      <div className="relative z-10">
        {/* Header with title and menu */}
        <div className="flex items-start justify-between mb-2">
          <Link href={`/tasks/${taskId}`} className="flex-1 min-w-0">
            <h3 className="text-sm font-bold text-white mb-1 line-clamp-2 leading-tight group-hover:text-purple-300 transition-colors">
              {task.title}
            </h3>
          </Link>
          {isHovered && (
            <motion.button
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-1 text-gray-400 hover:text-white transition-colors"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <MoreVertical className="h-4 w-4" />
            </motion.button>
          )}
        </div>

        {/* Description */}
        {task.description && (
          <p className="text-xs text-gray-400 mb-3 line-clamp-2 leading-relaxed">
            {task.description}
          </p>
        )}

        {/* Status and Priority Badge Row */}
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <span
            className={`flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg border ${getStatusColor(
              task.status
            )}`}
          >
            {getStatusIcon(task.status)}
            <span className="capitalize">{task.status.replace("_", " ")}</span>
          </span>
          {priorityInfo.urgent && task.deadline && (
            <span className={`px-2 py-1 text-xs font-semibold rounded-lg ${priorityInfo.bg} ${priorityInfo.text} border ${priorityInfo.text.replace("text-", "border-")}/40`}>
              Urgent
            </span>
          )}
        </div>

        {/* Task Metrics */}
        <div className="flex items-center gap-3 mb-3 flex-wrap text-xs text-gray-400">
          {/* Subtasks */}
          {subtaskCount > 0 && (
            <div className="flex items-center gap-1">
              <ListTodo className="h-3 w-3" />
              <span>{completedSubtasks}/{subtaskCount}</span>
            </div>
          )}
          
          {/* Attachments */}
          {attachmentCount > 0 && (
            <div className="flex items-center gap-1">
              <Paperclip className="h-3 w-3" />
              <span>{attachmentCount}</span>
            </div>
          )}
          
          {/* Labels */}
          {labelCount > 0 && (
            <div className="flex items-center gap-1">
              <Tag className="h-3 w-3" />
              <span>{labelCount}</span>
            </div>
          )}
        </div>

        {/* Assignees with Avatars */}
        {assignees.length > 0 && (
          <div className="flex items-center gap-2 mb-3">
            <div className="flex -space-x-2">
              {assigneeNames.slice(0, 3).map((name: string, idx: number) => (
                <motion.div
                  key={idx}
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: idx * 0.1 }}
                  className="w-6 h-6 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 border-2 border-gray-800 flex items-center justify-center text-[10px] font-bold text-white shadow-lg"
                  title={name}
                >
                  {getInitials(name)}
                </motion.div>
              ))}
              {remainingCount > 0 && (
                <div className="w-6 h-6 rounded-full bg-gray-600 border-2 border-gray-800 flex items-center justify-center text-[10px] font-bold text-white shadow-lg">
                  +{remainingCount}
                </div>
              )}
            </div>
            {assignees.length === 1 && (
              <span className="text-xs text-gray-400 truncate">{assigneeNames[0]}</span>
            )}
          </div>
        )}

        {/* Completion Progress Bar */}
        {subtaskCount > 0 && (
          <div className="mb-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-gray-400">Progress</span>
              <span className="text-xs font-semibold text-gray-300">
                {completionPercentage}%
              </span>
            </div>
            <div className="flex-1 h-2 bg-gray-700/50 rounded-full overflow-hidden backdrop-blur-sm">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${completionPercentage}%` }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="h-full rounded-full relative overflow-hidden"
                style={{
                  background: `linear-gradient(90deg, ${phaseColor}, ${phaseColor}CC, ${phaseColor})`,
                  backgroundSize: "200% 100%",
                }}
              >
                <motion.div
                  animate={{ x: ["0%", "100%"] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                  className="absolute inset-0 bg-gradient-to-r from-transparent via-purple-400/30 to-transparent"
                />
              </motion.div>
            </div>
          </div>
        )}

        {/* Footer with Deadline */}
        {task.deadline && (
          <div className={`flex items-center gap-2 text-xs mt-2 pt-2 border-t border-gray-700/50 ${priorityInfo.text}`}>
            <Calendar className="h-3 w-3 flex-shrink-0" />
            <span className="font-medium">
              {isPast(new Date(task.deadline)) ? "Overdue: " : ""}
              {format(new Date(task.deadline), "MMM dd, yyyy")}
            </span>
          </div>
        )}
      </div>

      {/* Shine effect on hover - reduced opacity */}
      <motion.div
        className="absolute inset-0 opacity-0 group-hover:opacity-30 pointer-events-none"
        style={{
          background: `linear-gradient(135deg, transparent 0%, ${phaseColor}30 50%, transparent 100%)`,
        }}
        initial={{ x: "-100%" }}
        animate={isHovered ? { x: "200%" } : { x: "-100%" }}
        transition={{ duration: 0.6, ease: "easeInOut" }}
      />
    </motion.div>
  );
}
