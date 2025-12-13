"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { motion } from "framer-motion";
import { User, Calendar, FileText, Send } from "lucide-react";
import { User as UserType } from "@/types/user";
import { getUserId } from "@/utils/userHelpers";
import { CreateTaskRequest } from "@/types/task";
import axios from "@/lib/axios";
import { useNotificationStore } from "@/store/notificationStore";

interface AssignTaskFormProps {
  subordinates: UserType[];
  onTaskCreated: () => void;
}

export default function AssignTaskForm({
  subordinates,
  onTaskCreated,
}: AssignTaskFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const { addNotification } = useNotificationStore();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTaskRequest>();

  const onSubmit = async (data: CreateTaskRequest) => {
    setIsLoading(true);
    setError("");

    try {
      // Normalize assignedTo to ensure it's a valid UUID
      const requestData: CreateTaskRequest = {
        ...data,
      };

      // Convert datetime-local format to ISO 8601 format if deadline is provided
      if (data.deadline && data.deadline.trim() !== "") {
        const localDateTime = data.deadline.trim();
        try {
          // datetime-local format: "YYYY-MM-DDTHH:mm"
          // Create a Date object from the local datetime string
          // The Date constructor interprets it as local time
          const date = new Date(localDateTime);
          
          if (isNaN(date.getTime())) {
            // If parsing fails, try adding seconds
            const withSeconds = localDateTime.split(":").length === 2 
              ? `${localDateTime}:00` 
              : localDateTime;
            const dateWithSeconds = new Date(withSeconds);
            
            if (isNaN(dateWithSeconds.getTime())) {
              throw new Error("Invalid deadline date format");
            }
            requestData.deadline = dateWithSeconds.toISOString();
          } else {
            // Convert to ISO 8601 format
            requestData.deadline = date.toISOString();
          }
        } catch (error) {
          // If conversion fails, remove deadline to make it optional
          console.warn("Failed to parse deadline:", error);
          delete requestData.deadline;
        }
      } else {
        // Remove deadline if it's empty
        delete requestData.deadline;
      }

      // Validate and normalize assignedTo
      if (data.assignedTo) {
        const trimmedId = data.assignedTo.trim();
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        
        if (uuidRegex.test(trimmedId)) {
          requestData.assignedTo = trimmedId;
        } else {
          // If it's not a UUID, try to find the user and get their ID
          const selectedUser = subordinates.find(
            (u) => {
              const userId = getUserId(u);
              const displayText = `${u.name} (${u.role})`;
              return userId === trimmedId || displayText === trimmedId;
            }
          );
          
          if (selectedUser) {
            const userId = getUserId(selectedUser);
            if (userId && uuidRegex.test(userId)) {
              requestData.assignedTo = userId;
            } else {
              throw new Error("Selected user has an invalid ID format");
            }
          } else {
            throw new Error(`Invalid user selected: "${trimmedId}". Please select a user from the dropdown.`);
          }
        }
      }

      const response = await axios.post("/tasks", requestData);
      const taskData =
        response.data.task || response.data.data?.task || response.data;
      const task = taskData;

      reset();
      onTaskCreated();

      addNotification({
        type: "success",
        title: "Task Created Successfully",
        message: `Task "${task.title}" has been assigned to ${
          task.assignedTo?.name || "selected user"
        }`,
        duration: 5000,
      });
    } catch (err: unknown) {
      const errorMessage =
        err &&
        typeof err === "object" &&
        "response" in err &&
        err.response &&
        typeof err.response === "object" &&
        "data" in err.response &&
        err.response.data &&
        typeof err.response.data === "object" &&
        "message" in err.response.data
          ? String(err.response.data.message)
          : err instanceof Error
          ? err.message
          : "Failed to create task";

      setError(errorMessage);

      addNotification({
        type: "error",
        title: "Task Creation Failed",
        message: errorMessage,
        duration: 6000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl border border-purple-500/20 p-8">
      <h3 className="text-2xl font-bold text-gradient mb-6">
        Assign New Task
      </h3>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-2">
          <label
            htmlFor="title"
            className="block text-sm font-semibold text-gray-300"
          >
            Task Title
          </label>
          <div className="relative group">
            <FileText className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 group-focus-within:text-purple-300 transition-colors z-10" />
            <input
              {...register("title", { required: "Title is required" })}
              type="text"
              id="title"
              className="w-full pl-12 pr-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15 text-base"
              placeholder="Enter task title"
            />
          </div>
          {errors.title && (
            <motion.p
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 text-sm text-red-400 flex items-center gap-2 font-medium"
            >
              <span>⚠</span>
              {errors.title.message}
            </motion.p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="description"
            className="block text-sm font-semibold text-gray-300"
          >
            Description
          </label>
          <textarea
            {...register("description", {
              required: "Description is required",
            })}
            id="description"
            rows={4}
            className="w-full px-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15 resize-none text-base"
            placeholder="Enter task description"
          />
          {errors.description && (
            <motion.p
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 text-sm text-red-400 flex items-center gap-2 font-medium"
            >
              <span>⚠</span>
              {errors.description.message}
            </motion.p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="assignedTo"
            className="block text-sm font-semibold text-gray-300"
          >
            Assign To
          </label>
          <div className="relative group">
            <User className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 group-focus-within:text-purple-300 transition-colors z-10" />
            <select
              {...register("assignedTo", {
                required: "Please select a user",
                validate: (value) => {
                  if (!value || value.trim() === "") {
                    return "Please select a user";
                  }
                  // Ensure it's a UUID format
                  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
                  if (!uuidRegex.test(value.trim())) {
                    return "Invalid user selected. Please select from the dropdown.";
                  }
                  return true;
                },
              })}
              id="assignedTo"
              className="w-full pl-12 pr-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15 text-base"
            >
              <option key="empty-assigned" value="" className="bg-gray-800">Select a subordinate</option>
              {subordinates.map((user) => {
                const userId = getUserId(user);
                if (!userId) {
                  console.warn("User missing ID:", user);
                  return null;
                }
                return (
                  <option key={userId} value={String(userId)} className="bg-gray-800">
                    {user.name} ({user.role})
                  </option>
                );
              })}
            </select>
          </div>
          {errors.assignedTo && (
            <motion.p
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-2 text-sm text-red-400 flex items-center gap-2 font-medium"
            >
              <span>⚠</span>
              {errors.assignedTo.message}
            </motion.p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="deadline"
            className="block text-sm font-semibold text-gray-300"
          >
            Deadline <span className="text-gray-500 font-normal">(Optional)</span>
          </label>
          <div className="relative group">
            <Calendar className="absolute left-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 group-focus-within:text-purple-300 transition-colors z-10" />
            <input
              {...register("deadline")}
              type="datetime-local"
              id="deadline"
              className="w-full pl-12 pr-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all backdrop-blur-sm hover:bg-white/15 text-base"
            />
          </div>
        </div>

        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-red-500/20 border-2 border-red-500/40 rounded-xl p-4 backdrop-blur-sm"
          >
            <p className="text-sm text-red-400">{error}</p>
          </motion.div>
        )}

        <motion.button
          type="submit"
          disabled={isLoading}
          whileHover={{ scale: isLoading ? 1 : 1.02, y: -2 }}
          whileTap={{ scale: isLoading ? 1 : 0.98 }}
          className="w-full flex items-center justify-center gap-3 py-4 px-6 bg-gradient-to-r from-purple-600 via-purple-500 to-blue-600 rounded-xl text-white font-bold text-lg glow-purple hover:glow-blue transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
        >
          {isLoading ? (
            <div className="animate-spin rounded-full h-6 w-6 border-3 border-white border-t-transparent"></div>
          ) : (
            <>
              <Send className="h-6 w-6" />
              <span>Assign Task</span>
            </>
          )}
        </motion.button>
      </form>
    </div>
  );
}
