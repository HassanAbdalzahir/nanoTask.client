"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { format } from "date-fns";
import {
  CheckCircle,
  Plus,
  Edit,
  Trash2,
  MessageSquare,
  History,
} from "lucide-react";
import axios from "@/lib/axios";
import { parseApiError } from "@/utils/apiError";

interface TaskHistoryEntry {
  id: string;
  action: string;
  description: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

interface TaskHistoryProps {
  taskId: string;
}

export default function TaskHistory({ taskId }: TaskHistoryProps) {
  const [history, setHistory] = useState<TaskHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  const fetchHistory = async () => {
    try {
      setIsLoading(true);
      setError("");
      const response = await axios.get(`/tasks/${taskId}/history`);
      setHistory(response.data.data.history || []);
    } catch (err: unknown) {
      const { message } = parseApiError(err);
      setError(message || "Failed to load task history");
    } finally {
      setIsLoading(false);
    }
  };

  const getActionIcon = (action: string) => {
    const normalizedAction = action.toUpperCase();
    switch (normalizedAction) {
      case "CREATED":
        return <Plus className="h-4 w-4 text-green-400" />;
      case "STATUS_CHANGED":
        return <Edit className="h-4 w-4 text-blue-400" />;
      case "SUBTASK_CREATED":
        return <Plus className="h-4 w-4 text-purple-400" />;
      case "SUBTASK_UPDATED":
        return <Edit className="h-4 w-4 text-yellow-400" />;
      case "SUBTASK_COMPLETED":
        return <CheckCircle className="h-4 w-4 text-green-400" />;
      case "SUBTASK_DELETED":
        return <Trash2 className="h-4 w-4 text-red-400" />;
      case "COMMENT_ADDED":
        return <MessageSquare className="h-4 w-4 text-cyan-400" />;
      default:
        return <History className="h-4 w-4 text-gray-400" />;
    }
  };

  const getActionColor = (action: string) => {
    const normalizedAction = action.toUpperCase();
    switch (normalizedAction) {
      case "CREATED":
        return "bg-green-500/20 border-green-500/30 text-green-300";
      case "STATUS_CHANGED":
        return "bg-blue-500/20 border-blue-500/30 text-blue-300";
      case "SUBTASK_CREATED":
        return "bg-purple-500/20 border-purple-500/30 text-purple-300";
      case "SUBTASK_UPDATED":
        return "bg-yellow-500/20 border-yellow-500/30 text-yellow-300";
      case "SUBTASK_COMPLETED":
        return "bg-green-500/20 border-green-500/30 text-green-300";
      case "SUBTASK_DELETED":
        return "bg-red-500/20 border-red-500/30 text-red-300";
      case "COMMENT_ADDED":
        return "bg-cyan-500/20 border-cyan-500/30 text-cyan-300";
      default:
        return "bg-gray-500/20 border-gray-500/30 text-gray-300";
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-purple-500 border-t-transparent"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card border-2 border-red-500/40 rounded-xl p-5 bg-red-500/10">
        <p className="text-sm text-red-300">{error}</p>
      </div>
    );
  }

  if (history.length === 0) {
    return (
      <div className="text-center py-12">
        <History className="h-16 w-16 text-gray-600 mx-auto mb-4 opacity-50" />
        <p className="text-gray-400">No history available for this task yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
        <History className="h-5 w-5 text-purple-400" />
        Task History
      </h3>
      <div className="relative">
        {/* Timeline line */}
        <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-purple-500/20"></div>

        <div className="space-y-6">
          {history.map((entry, index) => (
            <motion.div
              key={entry.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
              className="relative flex gap-4"
            >
              {/* Timeline dot */}
              <div className="relative z-10 flex-shrink-0">
                <div
                  className={`w-12 h-12 rounded-full border-2 flex items-center justify-center ${getActionColor(
                    entry.action
                  )}`}
                >
                  {getActionIcon(entry.action)}
                </div>
              </div>

              {/* Content */}
              <div className="flex-1 glass-card rounded-xl border border-purple-500/20 p-4 hover:bg-purple-500/5 transition-colors">
                <div className="flex items-start justify-between gap-4 mb-2">
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-white mb-1">
                      {entry.description}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-gray-400">
                      <span className="font-medium text-purple-300">
                        {entry.user.name}
                      </span>
                      <span>•</span>
                      <span>
                        {format(new Date(entry.createdAt), "MMM dd, yyyy HH:mm")}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
