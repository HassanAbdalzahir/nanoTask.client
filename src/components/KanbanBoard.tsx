"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Task } from "@/types/task";
import { TaskPhase } from "@/types/task";
import KanbanTaskCard from "./KanbanTaskCard";
import axios from "@/lib/axios";
import { useNotificationStore } from "@/store/notificationStore";
import { parseApiError } from "@/utils/apiError";
import { Loader2, Search, X } from "lucide-react";

interface KanbanBoardProps {
  tasks: Task[];
  projectId?: string;
  onTaskUpdate?: () => void;
}

export default function KanbanBoard({ tasks, onTaskUpdate }: KanbanBoardProps) {
  const { addNotification } = useNotificationStore();
  const [phases, setPhases] = useState<TaskPhase[]>([]);
  const [isLoadingPhases, setIsLoadingPhases] = useState(true);
  const [draggedTask, setDraggedTask] = useState<Task | null>(null);
  const [draggedOverPhase, setDraggedOverPhase] = useState<string | null>(null);
  const [isUpdatingPhase, setIsUpdatingPhase] = useState<string | null>(null);
  const [columnSearch, setColumnSearch] = useState<Record<string, string>>({});

  // Fetch phases
  useEffect(() => {
    const fetchPhases = async () => {
      try {
        setIsLoadingPhases(true);
        const response = await axios.get("/phases");
        const phasesData = response.data.data?.phases || response.data.phases || response.data || [];
        // Sort by order
        const sortedPhases = Array.isArray(phasesData) 
          ? [...phasesData].sort((a: TaskPhase, b: TaskPhase) => a.order - b.order)
          : [];
        setPhases(sortedPhases);
      } catch (error) {
        console.error("Failed to fetch phases:", error);
        addNotification({
          type: "error",
          title: "Failed to load phases",
          message: "Could not load task phases. Please refresh the page.",
          duration: 5000,
        });
      } finally {
        setIsLoadingPhases(false);
      }
    };

    fetchPhases();
  }, [addNotification]);

  // Group tasks by phase with filtering
  const tasksByPhase = useMemo(() => {
    const grouped: Record<string, Task[]> = {};
    
    // Initialize all phases with empty arrays
    phases.forEach((phase) => {
      grouped[phase.id] = [];
    });
    
    // Add "unassigned" phase for tasks without a phase
    grouped["unassigned"] = [];
    
    // Group tasks by their current phase
    tasks.forEach((task) => {
      const phaseId = task.currentPhaseId || "unassigned";
      if (!grouped[phaseId]) {
        grouped[phaseId] = [];
      }
      grouped[phaseId].push(task);
    });
    
    // Apply search filter per column
    Object.keys(grouped).forEach((phaseId) => {
      const searchTerm = columnSearch[phaseId]?.toLowerCase() || "";
      if (searchTerm) {
        grouped[phaseId] = grouped[phaseId].filter((task) => {
          const titleMatch = task.title.toLowerCase().includes(searchTerm);
          const descMatch = task.description?.toLowerCase().includes(searchTerm);
          const assigneeMatch = (task.assignees || task.assignedTo ? 
            (Array.isArray(task.assignedTo) ? task.assignedTo : [task.assignedTo]) : []
          ).some((a: { user?: { name: string }; name?: string }) => 
            (a.user?.name || a.name || "").toLowerCase().includes(searchTerm)
          );
          return titleMatch || descMatch || assigneeMatch;
        });
      }
    });
    
    return grouped;
  }, [tasks, phases, columnSearch]);

  // Handle drag start
  const handleDragStart = useCallback((task: Task) => {
    setDraggedTask(task);
  }, []);

  // Handle drag over
  const handleDragOver = useCallback((e: React.DragEvent, phaseId: string) => {
    e.preventDefault();
    setDraggedOverPhase(phaseId);
  }, []);

  // Handle drag leave
  const handleDragLeave = useCallback(() => {
    setDraggedOverPhase(null);
  }, []);

  // Handle drop
  const handleDrop = useCallback(
    async (e: React.DragEvent, targetPhaseId: string) => {
      e.preventDefault();
      setDraggedOverPhase(null);

      if (!draggedTask || !targetPhaseId || targetPhaseId === "unassigned") {
        setDraggedTask(null);
        return;
      }

      // Don't update if already in the same phase
      if (draggedTask.currentPhaseId === targetPhaseId) {
        setDraggedTask(null);
        return;
      }

      // Check if task has subtasks - if yes, phase is managed automatically
      const hasSubtasks = draggedTask.subtasks && draggedTask.subtasks.length > 0;
      if (hasSubtasks) {
        addNotification({
          type: "info",
          title: "Phase managed automatically",
          message: "This task's phase is automatically managed based on subtask completion. Complete or update subtasks to change the phase.",
          duration: 5000,
        });
        setDraggedTask(null);
        return;
      }

      try {
        setIsUpdatingPhase(targetPhaseId);
        const taskId = draggedTask.id || draggedTask._id;
        
        await axios.put(`/tasks/${taskId}/phase`, {
          phaseId: targetPhaseId,
        });

        addNotification({
          type: "success",
          title: "Task moved",
          message: `Task moved to ${phases.find((p) => p.id === targetPhaseId)?.name || "phase"}`,
          duration: 3000,
        });

        // Refresh tasks
        if (onTaskUpdate) {
          onTaskUpdate();
        }

        setDraggedTask(null);
      } catch (error) {
        const { message } = parseApiError(error);
        addNotification({
          type: "error",
          title: "Failed to move task",
          message: message || "Could not update task phase",
          duration: 5000,
        });
      } finally {
        setIsUpdatingPhase(null);
        setDraggedTask(null);
      }
    },
    [draggedTask, phases, onTaskUpdate, addNotification]
  );

  if (isLoadingPhases) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
      </div>
    );
  }

  if (phases.length === 0) {
    return (
      <div 
        className="rounded-2xl border border-purple-500/20 p-8 text-center"
        style={{
          background: "rgba(17, 24, 39, 0.85)",
          backdropFilter: "blur(8px)",
        }}
      >
        <p className="text-gray-400">No phases available. Please create phases first.</p>
      </div>
    );
  }

  const updateColumnSearch = (phaseId: string, value: string) => {
    setColumnSearch((prev) => ({
      ...prev,
      [phaseId]: value,
    }));
  };

  const clearColumnSearch = (phaseId: string) => {
    setColumnSearch((prev) => {
      const newSearch = { ...prev };
      delete newSearch[phaseId];
      return newSearch;
    });
  };

  return (
    <div className="w-full overflow-x-auto pb-6">
      <div className="flex gap-4 min-w-max">
        <AnimatePresence>
          {phases.map((phase, index) => {
            const phaseTasks = tasksByPhase[phase.id] || [];
            const isDraggedOver = draggedOverPhase === phase.id;
            const isUpdating = isUpdatingPhase === phase.id;

            return (
              <motion.div
                key={phase.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex-shrink-0 w-80"
              >
                <div
                  className={`rounded-2xl border-2 p-4 h-full flex flex-col transition-all duration-200 ${
                    isDraggedOver
                      ? "border-purple-500/60 bg-purple-500/10 shadow-lg shadow-purple-500/20"
                      : "border-purple-500/20"
                  }`}
                  style={{
                    background: "rgba(17, 24, 39, 0.7)",
                    backdropFilter: "blur(8px)",
                  }}
                  onDragOver={(e) => handleDragOver(e, phase.id)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, phase.id)}
                >
                  {/* Phase Header */}
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-purple-500/20">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: phase.color }}
                      />
                      <h3 className="text-lg font-bold text-white">{phase.name}</h3>
                      <span className="px-2 py-1 text-xs font-semibold rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        {phaseTasks.length}
                      </span>
                    </div>
                    {isUpdating && (
                      <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
                    )}
                  </div>

                  {/* Phase Description */}
                  {phase.description && (
                    <p className="text-xs text-gray-400 mb-4 line-clamp-2">
                      {phase.description}
                    </p>
                  )}

                  {/* Tasks Container */}
                  <div
                    className={`flex-1 space-y-3 min-h-[200px] transition-all duration-200 relative z-0 ${
                      isDraggedOver ? "bg-purple-500/5 rounded-lg p-2" : ""
                    }`}
                  >
                    <AnimatePresence mode="popLayout">
                      {phaseTasks.map((task) => (
                        <KanbanTaskCard
                          key={task.id || task._id}
                          task={task}
                          phaseColor={phase.color}
                          onDragStart={handleDragStart}
                          isDragging={draggedTask?.id === task.id || draggedTask?._id === task._id}
                        />
                      ))}
                    </AnimatePresence>

                    {/* Empty State */}
                    {phaseTasks.length === 0 && !isDraggedOver && (
                      <div className="flex items-center justify-center h-32 text-gray-500 text-sm border-2 border-dashed border-purple-500/20 rounded-lg">
                        No tasks
                      </div>
                    )}

                    {/* Drop Zone Indicator */}
                    {isDraggedOver && phaseTasks.length === 0 && (
                      <div className="flex items-center justify-center h-32 text-purple-400 text-sm border-2 border-dashed border-purple-500/50 rounded-lg bg-purple-500/10">
                        Drop task here
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {/* Unassigned Phase (if there are tasks without phases) */}
        {tasksByPhase["unassigned"] && tasksByPhase["unassigned"].length > 0 && (
          <motion.div
            initial={{ opacity: 0, x: -20, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -20, scale: 0.95 }}
            transition={{ delay: phases.length * 0.05, type: "spring", stiffness: 300 }}
            className="flex-shrink-0 w-80"
          >
            <motion.div
              className={`rounded-2xl border-2 p-4 h-full flex flex-col transition-all duration-300 ${
                draggedOverPhase === "unassigned"
                  ? "border-gray-500/80 bg-gray-500/15 shadow-2xl shadow-gray-500/30 scale-[1.02]"
                  : "border-gray-500/20 hover:border-gray-500/40"
              }`}
              style={{
                background: "rgba(17, 24, 39, 0.7)",
                backdropFilter: "blur(8px)",
              }}
              onDragOver={(e) => handleDragOver(e, "unassigned")}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, "unassigned")}
              animate={draggedOverPhase === "unassigned" ? { y: -4 } : { y: 0 }}
            >
              <div className="flex items-center justify-between mb-3 pb-3 border-b border-gray-500/20">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-3 h-3 rounded-full bg-gray-500 shadow-lg" />
                  <h3 className="text-lg font-bold text-white truncate">Unassigned</h3>
                  <span className="px-2 py-1 text-xs font-semibold rounded-lg bg-gray-500/20 text-gray-300 border border-gray-500/30 flex-shrink-0">
                    {tasksByPhase["unassigned"].length}
                  </span>
                </div>
              </div>

              {/* Search Filter */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search tasks..."
                  value={columnSearch["unassigned"] || ""}
                  onChange={(e) => updateColumnSearch("unassigned", e.target.value)}
                  className="w-full pl-9 pr-8 py-2 text-sm bg-white/5 border border-gray-500/20 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-gray-500/50 focus:ring-2 focus:ring-gray-500/20 transition-all"
                />
                {columnSearch["unassigned"] && (
                  <button
                    onClick={() => clearColumnSearch("unassigned")}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 p-1 text-gray-400 hover:text-white transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="flex-1 space-y-3 min-h-[200px] max-h-[calc(100vh-400px)] overflow-y-auto scrollbar-thin scrollbar-thumb-gray-500/20 scrollbar-track-transparent relative z-0">
                <AnimatePresence mode="popLayout">
                  {tasksByPhase["unassigned"].map((task) => (
                    <KanbanTaskCard
                      key={task.id || task._id}
                      task={task}
                      phaseColor="#6B7280"
                      onDragStart={handleDragStart}
                      isDragging={draggedTask?.id === task.id || draggedTask?._id === task._id}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </motion.div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
