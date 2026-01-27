"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { SubTask } from "@/types/task";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import axios from "@/lib/axios";
import { parseApiError } from "@/utils/apiError";
import {
  Plus,
  CheckCircle,
  Circle,
  Clock,
  Trash2,
  Edit2,
} from "lucide-react";
import { TaskPhase } from "@/types/task";
import { User } from "@/types/user";
import { getUserId } from "@/utils/userHelpers";
import { Users } from "lucide-react";

interface SubTaskListProps {
  taskId: string;
  subtasks: SubTask[];
  onSubTasksChange: (subtasks: SubTask[], completionPercentage: number) => void;
  canEdit: boolean;
  taskCurrentPhaseId?: string | null; // Current phase of the parent task
}

export default function SubTaskList({
  taskId,
  subtasks: initialSubtasks,
  onSubTasksChange,
  canEdit,
  taskCurrentPhaseId,
}: SubTaskListProps) {
  const { user } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const [subtasks, setSubtasks] = useState<SubTask[]>(initialSubtasks);
  const [isAdding, setIsAdding] = useState(false);
  const [newSubTaskTitle, setNewSubTaskTitle] = useState("");
  const [newSubTaskDescription, setNewSubTaskDescription] = useState("");
  const [newSubTaskPhaseId, setNewSubTaskPhaseId] = useState<string>("");
  const [newSubTaskAssigneeId, setNewSubTaskAssigneeId] = useState<string>("");
  const [phases, setPhases] = useState<TaskPhase[]>([]);
  const [availableUsers, setAvailableUsers] = useState<User[]>([]);
  const [isLoadingPhases, setIsLoadingPhases] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [editingDescription, setEditingDescription] = useState("");
  const [editingAssigneeId, setEditingAssigneeId] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  // Fetch phases
  useEffect(() => {
    const fetchPhases = async () => {
      try {
        setIsLoadingPhases(true);
        const response = await axios.get("/phases");
        const phasesData = response.data.data?.phases || response.data.phases || response.data || [];
        const sortedPhases = Array.isArray(phasesData)
          ? [...phasesData].sort((a: TaskPhase, b: TaskPhase) => a.order - b.order)
          : [];
        setPhases(sortedPhases);
        
        // Set default phase to task's current phase or first phase
        if (sortedPhases.length > 0) {
          const defaultPhaseId = taskCurrentPhaseId || sortedPhases[0].id;
          setNewSubTaskPhaseId(defaultPhaseId);
        }
      } catch (error) {
        console.error("Failed to fetch phases:", error);
      } finally {
        setIsLoadingPhases(false);
      }
    };

    fetchPhases();
  }, [taskCurrentPhaseId]);

  // Fetch available users for assignment
  useEffect(() => {
    const fetchUsers = async () => {
      if (!user) return;
      
      try {
        setIsLoadingUsers(true);
        // CEO can assign to anyone in workspace; managers see subordinates only
        const endpoint = user.role === "CEO" ? "/users" : "/users/subordinates";
        const response = await axios.get(endpoint);
        const usersData =
          response.data.data?.users ||
          response.data.data?.subordinates ||
          response.data.users ||
          response.data.subordinates ||
          response.data ||
          [];
        const fetchedUsers = Array.isArray(usersData) ? usersData : [];
        setAvailableUsers(fetchedUsers);
      } catch (error) {
        console.error("Failed to fetch users:", error);
        setAvailableUsers([]);
      } finally {
        setIsLoadingUsers(false);
      }
    };

    fetchUsers();
  }, [user]);


  const handleAddSubTask = async () => {
    if (!newSubTaskTitle.trim()) {
      addNotification({
        type: "error",
        title: "Validation Error",
        message: "Subtask title is required",
        duration: 3000,
      });
      return;
    }

    if (!newSubTaskPhaseId) {
      addNotification({
        type: "error",
        title: "Validation Error",
        message: "Please select a phase for this subtask",
        duration: 3000,
      });
      return;
    }

    try {
      setIsLoading(true);
      const requestData: {
        title: string;
        description?: string;
        phaseId: string;
        assignedToId?: string;
      } = {
        title: newSubTaskTitle.trim(),
        description: newSubTaskDescription.trim() || undefined,
        phaseId: newSubTaskPhaseId,
      };

      // Include assignee if selected
      if (newSubTaskAssigneeId && newSubTaskAssigneeId.trim()) {
        requestData.assignedToId = newSubTaskAssigneeId.trim();
      }

      const response = await axios.post(`/tasks/${taskId}/subtasks`, requestData);

      const newSubTask = response.data.data?.subtask;
      const completionPercentage = response.data.data?.taskCompletionPercentage || 0;

      if (newSubTask) {
        setSubtasks((prev) => [...prev, newSubTask]);
        onSubTasksChange([...subtasks, newSubTask], completionPercentage);
        setNewSubTaskTitle("");
        setNewSubTaskDescription("");
        setNewSubTaskAssigneeId("");
        setIsAdding(false);
        addNotification({
          type: "success",
          title: "Subtask Added",
          message: "Subtask created successfully",
          duration: 2000,
        });
      }
    } catch (error) {
      const { message } = parseApiError(error);
      addNotification({
        type: "error",
        title: "Failed to Add Subtask",
        message: message || "Failed to create subtask",
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleToggleStatus = async (subtaskId: string, currentStatus: string) => {
    const normalizedStatus = currentStatus.toLowerCase();
    let newStatus: "pending" | "in_progress" | "completed";

    if (normalizedStatus === "completed" || normalizedStatus === "COMPLETED") {
      newStatus = "pending";
    } else if (normalizedStatus === "in_progress" || normalizedStatus === "IN_PROGRESS") {
      newStatus = "completed";
    } else {
      newStatus = "completed";
    }

    try {
      setIsLoading(true);
      const response = await axios.put(`/subtasks/${subtaskId}`, {
        status: newStatus,
      });

      const updatedSubTask = response.data.data?.subtask;
      const completionPercentage = response.data.data?.taskCompletionPercentage || 0;

      if (updatedSubTask) {
        setSubtasks((prev) =>
          prev.map((st) => (st.id === subtaskId ? updatedSubTask : st))
        );
        const updatedSubtasks = subtasks.map((st) =>
          st.id === subtaskId ? updatedSubTask : st
        );
        onSubTasksChange(updatedSubtasks, completionPercentage);
      }
    } catch (error) {
      const { message } = parseApiError(error);
      addNotification({
        type: "error",
        title: "Failed to Update Subtask",
        message: message || "Failed to update subtask status",
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteSubTask = async (subtaskId: string) => {
    if (!confirm("Are you sure you want to delete this subtask?")) {
      return;
    }

    try {
      setIsLoading(true);
      await axios.delete(`/subtasks/${subtaskId}`);
      const updatedSubtasks = subtasks.filter((st) => st.id !== subtaskId);
      setSubtasks(updatedSubtasks);

      // Fetch updated completion percentage
      const response = await axios.get(`/tasks/${taskId}/subtasks`);
      const completionPercentage = response.data.data?.taskCompletionPercentage || 0;
      onSubTasksChange(updatedSubtasks, completionPercentage);

      addNotification({
        type: "success",
        title: "Subtask Deleted",
        message: "Subtask deleted successfully",
        duration: 2000,
      });
    } catch (error) {
      const { message } = parseApiError(error);
      addNotification({
        type: "error",
        title: "Failed to Delete Subtask",
        message: message || "Failed to delete subtask",
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleStartEdit = (subtask: SubTask) => {
    setEditingId(subtask.id);
    setEditingTitle(subtask.title);
    setEditingDescription(subtask.description || "");
    setEditingAssigneeId(subtask.assignedToId || "");
  };

  const handleSaveEdit = async (subtaskId: string) => {
    if (!editingTitle.trim()) {
      addNotification({
        type: "error",
        title: "Validation Error",
        message: "Subtask title is required",
        duration: 3000,
      });
      return;
    }

    try {
      setIsLoading(true);
      const requestData: {
        title: string;
        description?: string;
        assignedToId?: string | null;
      } = {
        title: editingTitle.trim(),
        description: editingDescription.trim() || undefined,
      };

      // Include assignee update if changed
      if (editingAssigneeId !== undefined) {
        requestData.assignedToId = editingAssigneeId && editingAssigneeId.trim() ? editingAssigneeId.trim() : null;
      }

      const response = await axios.put(`/subtasks/${subtaskId}`, requestData);

      const updatedSubTask = response.data.data?.subtask;
      const completionPercentage = response.data.data?.taskCompletionPercentage || 0;

      if (updatedSubTask) {
        setSubtasks((prev) =>
          prev.map((st) => (st.id === subtaskId ? updatedSubTask : st))
        );
        const updatedSubtasks = subtasks.map((st) =>
          st.id === subtaskId ? updatedSubTask : st
        );
        onSubTasksChange(updatedSubtasks, completionPercentage);
        setEditingId(null);
        setEditingAssigneeId("");
        addNotification({
          type: "success",
          title: "Subtask Updated",
          message: "Subtask updated successfully",
          duration: 2000,
        });
      }
    } catch (error) {
      const { message } = parseApiError(error);
      addNotification({
        type: "error",
        title: "Failed to Update Subtask",
        message: message || "Failed to update subtask",
        duration: 5000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    const normalizedStatus = status.toLowerCase();
    if (normalizedStatus === "completed" || normalizedStatus === "COMPLETED") {
      return <CheckCircle className="h-5 w-5 text-green-500" />;
    } else if (normalizedStatus === "in_progress" || normalizedStatus === "IN_PROGRESS") {
      return <Clock className="h-5 w-5 text-blue-500" />;
    }
    return <Circle className="h-5 w-5 text-gray-400" />;
  };

  const getStatusColor = (status: string) => {
    const normalizedStatus = status.toLowerCase();
    if (normalizedStatus === "completed" || normalizedStatus === "COMPLETED") {
      return "text-green-600 dark:text-green-400 line-through";
    } else if (normalizedStatus === "in_progress" || normalizedStatus === "IN_PROGRESS") {
      return "text-blue-600 dark:text-blue-400";
    }
    return "text-gray-600 dark:text-gray-400";
  };

  const completedCount = subtasks.filter(
    (st) => st.status.toLowerCase() === "completed" || st.status === "COMPLETED"
  ).length;
  const completionPercentage =
    subtasks.length > 0 ? Math.round((completedCount / subtasks.length) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Header with progress */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Subtasks
          </h3>
          {subtasks.length > 0 && (
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {completedCount} of {subtasks.length} completed ({completionPercentage}%)
            </span>
          )}
        </div>
        {canEdit && (
          <button
            onClick={() => setIsAdding(!isAdding)}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 transition-colors"
          >
            <Plus className="h-4 w-4" />
            Add Subtask
          </button>
        )}
      </div>

      {/* Progress bar */}
      {subtasks.length > 0 && (
        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${completionPercentage}%` }}
            transition={{ duration: 0.3 }}
            className="bg-gradient-to-r from-purple-500 to-blue-500 h-2 rounded-full"
          />
        </div>
      )}

      {/* Add subtask form */}
      <AnimatePresence>
        {isAdding && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="glass-card rounded-xl border border-purple-500/20 p-4 space-y-3"
          >
            <input
              type="text"
              value={newSubTaskTitle}
              onChange={(e) => setNewSubTaskTitle(e.target.value)}
              placeholder="Subtask title..."
              className="w-full px-4 py-2 bg-white dark:bg-white/10 border border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  handleAddSubTask();
                } else if (e.key === "Escape") {
                  setIsAdding(false);
                  setNewSubTaskTitle("");
                  setNewSubTaskDescription("");
                  setNewSubTaskAssigneeId("");
                  if (phases.length > 0) {
                    const defaultPhaseId = taskCurrentPhaseId || phases[0].id;
                    setNewSubTaskPhaseId(defaultPhaseId);
                  }
                }
              }}
            />
            <textarea
              value={newSubTaskDescription}
              onChange={(e) => setNewSubTaskDescription(e.target.value)}
              placeholder="Description (optional)..."
              rows={2}
              className="w-full px-4 py-2 bg-white dark:bg-white/10 border border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 resize-none"
            />
            {/* Phase Selection */}
            {phases.length > 0 && (
              <div>
                <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                  Phase <span className="text-red-400">*</span>
                </label>
                <select
                  value={newSubTaskPhaseId}
                  onChange={(e) => setNewSubTaskPhaseId(e.target.value)}
                  className="w-full px-4 py-2 bg-white dark:bg-white/10 border border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  disabled={isLoadingPhases}
                >
                  {phases.map((phase) => (
                    <option key={phase.id} value={phase.id} className="bg-gray-800">
                      {phase.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Assignee Selection */}
            <div>
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                Assign To (Optional)
              </label>
              <div className="relative">
                <Users className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 z-10" />
                <select
                  value={newSubTaskAssigneeId}
                  onChange={(e) => setNewSubTaskAssigneeId(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-white dark:bg-white/10 border border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                  disabled={isLoadingUsers}
                >
                  <option value="" className="bg-gray-800">
                    Unassigned
                  </option>
                  {availableUsers.map((user) => {
                    const userId = getUserId(user);
                    if (!userId) return null;
                    return (
                      <option key={userId} value={userId} className="bg-gray-800">
                        {user.name} {user.role ? `(${user.role})` : ""}
                      </option>
                    );
                  })}
                </select>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                You can assign this subtask to someone even if they&apos;re not assigned to the main task
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleAddSubTask}
                disabled={isLoading || !newSubTaskTitle.trim()}
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg font-medium hover:from-purple-700 hover:to-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Add
              </button>
              <button
                onClick={() => {
                  setIsAdding(false);
                  setNewSubTaskTitle("");
                  setNewSubTaskDescription("");
                  setNewSubTaskAssigneeId("");
                  if (phases.length > 0) {
                    const defaultPhaseId = taskCurrentPhaseId || phases[0].id;
                    setNewSubTaskPhaseId(defaultPhaseId);
                  }
                }}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg font-medium hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Subtasks list */}
      <div className="space-y-2">
        <AnimatePresence>
          {subtasks.length === 0 && !isAdding && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-center py-8 text-gray-500 dark:text-gray-400"
            >
              <p>No subtasks yet. Break down this task into smaller steps!</p>
            </motion.div>
          )}

          {subtasks.map((subtask, index) => (
            <motion.div
              key={subtask.id}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ delay: index * 0.05 }}
              className="glass-card rounded-lg border border-gray-200 dark:border-purple-500/20 p-4 hover:border-purple-300 dark:hover:border-purple-500/40 transition-all"
            >
              {editingId === subtask.id ? (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-white/10 border border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        handleSaveEdit(subtask.id);
                      } else if (e.key === "Escape") {
                        setEditingId(null);
                      }
                    }}
                    autoFocus
                  />
                  <textarea
                    value={editingDescription}
                    onChange={(e) => setEditingDescription(e.target.value)}
                    placeholder="Description (optional)..."
                    rows={2}
                    className="w-full px-3 py-2 bg-white dark:bg-white/10 border border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 resize-none"
                  />
                  {/* Assignee Selection in Edit Mode */}
                  <div>
                    <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                      Assign To
                    </label>
                    <div className="relative">
                      <Users className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 z-10" />
                      <select
                        value={editingAssigneeId}
                        onChange={(e) => setEditingAssigneeId(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 bg-white dark:bg-white/10 border border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50"
                      >
                        <option value="" className="bg-gray-800">
                          Unassigned
                        </option>
                        {availableUsers.map((user) => {
                          const userId = getUserId(user);
                          if (!userId) return null;
                          return (
                            <option key={userId} value={userId} className="bg-gray-800">
                              {user.name} {user.role ? `(${user.role})` : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSaveEdit(subtask.id)}
                      disabled={isLoading || !editingTitle.trim()}
                      className="px-3 py-1.5 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 transition-colors disabled:opacity-50"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => {
                        setEditingId(null);
                        setEditingAssigneeId("");
                      }}
                      className="px-3 py-1.5 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg text-sm font-medium hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  {(() => {
                    // Check if current user can complete this specific subtask
                    const userId = user ? getUserId(user) : undefined;
                    const isAssignedToThisSubtask = userId && subtask.assignedToId === userId;
                    const canCompleteThisSubtask = canEdit || isAssignedToThisSubtask || user?.role === "CEO";
                    
                    return (
                      <button
                        onClick={() => handleToggleStatus(subtask.id, subtask.status)}
                        disabled={!canCompleteThisSubtask || isLoading}
                        className="flex-shrink-0 mt-0.5 hover:scale-110 transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                        title={!canCompleteThisSubtask ? "You must be assigned to this subtask to complete it" : ""}
                      >
                        {getStatusIcon(subtask.status)}
                      </button>
                    );
                  })()}
                  <div className="flex-1 min-w-0">
                    <h4
                      className={`font-medium ${getStatusColor(subtask.status)}`}
                    >
                      {subtask.title}
                    </h4>
                    {subtask.description && (
                      <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        {subtask.description}
                      </p>
                    )}
                    {/* Show assignee if assigned */}
                    {subtask.assignedTo && (
                      <div className="flex items-center gap-1.5 mt-2 text-xs text-gray-500 dark:text-gray-400">
                        <Users className="h-3 w-3" />
                        <span>Assigned to: {((subtask.assignedTo as { name?: string })?.name) || "Unknown"}</span>
                      </div>
                    )}
                    {/* Show phase if available */}
                    {subtask.phase && (
                      <div className="flex items-center gap-1.5 mt-1">
                        <div
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: subtask.phase.color }}
                        />
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {subtask.phase.name}
                        </span>
                      </div>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => handleStartEdit(subtask)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 transition-colors"
                        title="Edit"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteSubTask(subtask.id)}
                        className="p-1.5 text-gray-500 dark:text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
