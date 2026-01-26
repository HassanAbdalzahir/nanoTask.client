"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BarChart3,
  TrendingUp,
  CheckCircle,
  Clock,
  Sparkles,
} from "lucide-react";
import axios from "@/lib/axios";
import { DashboardStatistics, TimeRangeOption } from "@/types/statistics";
import { format } from "date-fns";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface DashboardStatisticsProps {
  timeRange: TimeRangeOption;
  customStartDate?: string;
  customEndDate?: string;
}

export default function DashboardStatisticsComponent({
  timeRange,
  customStartDate,
  customEndDate,
}: DashboardStatisticsProps) {
  const [statistics, setStatistics] = useState<DashboardStatistics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const checkTheme = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
    };
    checkTheme();
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  const getDateRange = (range: TimeRangeOption) => {
    const endDate = new Date();
    const startDate = new Date();

    switch (range) {
      case "7d":
        startDate.setDate(endDate.getDate() - 7);
        break;
      case "30d":
        startDate.setDate(endDate.getDate() - 30);
        break;
      case "90d":
        startDate.setDate(endDate.getDate() - 90);
        break;
      case "custom":
        if (customStartDate && customEndDate) {
          return {
            startDate: new Date(customStartDate),
            endDate: new Date(customEndDate),
          };
        }
        startDate.setDate(endDate.getDate() - 30);
        break;
    }

    return { startDate, endDate };
  };

  useEffect(() => {
    const fetchStatistics = async () => {
      try {
        setIsLoading(true);
        setError("");

        const { startDate, endDate } = getDateRange(timeRange);
        const params = new URLSearchParams({
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        });

        const response = await axios.get(`/statistics/dashboard?${params.toString()}`);
        setStatistics(response.data.data);
      } catch (err: unknown) {
        const errorMessage = 
          (err && typeof err === "object" && "response" in err && err.response && typeof err.response === "object" && "data" in err.response && err.response.data && typeof err.response.data === "object" && "message" in err.response.data ? String(err.response.data.message) : undefined) ||
          (err instanceof Error ? err.message : undefined) ||
          "Failed to load statistics";
        setError(errorMessage);
        console.error("Failed to fetch statistics:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchStatistics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeRange, customStartDate, customEndDate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="relative">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-purple-500 border-t-transparent glow-purple"></div>
          <Sparkles className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 h-6 w-6 text-purple-400 animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="glass-card border-2 border-red-500/40 rounded-2xl p-5 bg-red-500/10">
        <p className="text-sm text-red-400">{error}</p>
      </div>
    );
  }

  if (!statistics) {
    return null;
  }

  // Format daily statistics for charts
  const chartData = statistics.dailyStatistics.map((day) => ({
    date: format(new Date(day.date), "MMM dd"),
    completed: day.tasksCompleted,
    created: day.tasksCreated,
    pending: day.tasksPending,
    inProgress: day.tasksInProgress,
  }));

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          {
            label: "Total Tasks",
            value: statistics.totalTasks,
            icon: BarChart3,
            color: "from-blue-500 to-cyan-500",
          },
          {
            label: "Completed",
            value: statistics.completedTasks,
            icon: CheckCircle,
            color: "from-green-500 to-emerald-500",
          },
          {
            label: "Completion Rate",
            value: `${statistics.completionRate.toFixed(1)}%`,
            icon: TrendingUp,
            color: "from-purple-500 to-pink-500",
          },
          {
            label: "Avg. Time",
            value: `${statistics.averageCompletionTime.toFixed(1)}h`,
            icon: Clock,
            color: "from-orange-500 to-red-500",
          },
        ].map((metric, index) => {
          const Icon = metric.icon;
          return (
            <motion.div
              key={metric.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="glass-card rounded-xl border border-gray-200 dark:border-purple-500/20 p-4 shadow-md hover:shadow-lg dark:shadow-none dark:hover:shadow-none transition-shadow"
            >
              <div className="flex items-center justify-between mb-2">
                <div className={`p-2 rounded-lg bg-gradient-to-br ${metric.color} shadow-sm`}>
                  <Icon className="h-4 w-4 text-white" />
                </div>
              </div>
              <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{metric.value}</div>
              <div className="text-xs text-gray-600 dark:text-gray-400">{metric.label}</div>
            </motion.div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Tasks Chart */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="glass-card rounded-2xl border border-gray-200 dark:border-purple-500/20 p-6 shadow-md dark:shadow-none"
        >
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Daily Tasks</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#d1d5db" className="dark:stroke-[#4a5568]" />
              <XAxis dataKey="date" stroke="#6b7280" className="dark:stroke-[#9ca3af]" />
              <YAxis stroke="#6b7280" className="dark:stroke-[#9ca3af]" />
              <Tooltip
                contentStyle={{
                  backgroundColor: isDark ? "#1f2937" : "#ffffff",
                  border: isDark ? "1px solid #7c3aed" : "1px solid #e5e7eb",
                  borderRadius: "8px",
                  color: isDark ? "#ffffff" : "#1f2937",
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="completed"
                stroke="#10b981"
                strokeWidth={2}
                name="Completed"
              />
              <Line
                type="monotone"
                dataKey="created"
                stroke="#3b82f6"
                strokeWidth={2}
                name="Created"
              />
            </LineChart>
          </ResponsiveContainer>
        </motion.div>

        {/* Task Status Breakdown */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="glass-card rounded-2xl border border-gray-200 dark:border-purple-500/20 p-6 shadow-md dark:shadow-none"
        >
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Task Status Breakdown</h3>
          <div className="space-y-4">
            {[
              { label: "Pending", value: statistics.pendingTasks, color: "bg-yellow-500" },
              { label: "In Progress", value: statistics.inProgressTasks, color: "bg-blue-500" },
              { label: "Completed", value: statistics.completedTasks, color: "bg-green-500" },
              { label: "Overdue", value: statistics.overdueTasks, color: "bg-red-500" },
            ].map((status) => (
              <div key={status.label}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-gray-700 dark:text-gray-300">{status.label}</span>
                  <span className="text-gray-900 dark:text-white font-semibold">{status.value}</span>
                </div>
                <div className="h-2 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${status.color} transition-all duration-500`}
                    style={{
                      width:
                        statistics.totalTasks > 0
                          ? `${(status.value / statistics.totalTasks) * 100}%`
                          : "0%",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Additional Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="glass-card rounded-2xl border border-gray-200 dark:border-purple-500/20 p-6 shadow-md dark:shadow-none"
      >
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Overview</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900 dark:text-white">{statistics.totalUsers}</div>
            <div className="text-sm text-gray-600 dark:text-gray-400">Total Users</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900 dark:text-white">{statistics.activeUsers}</div>
            <div className="text-sm text-gray-600 dark:text-gray-400">Active Users</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900 dark:text-white">{statistics.tasksCreated}</div>
            <div className="text-sm text-gray-600 dark:text-gray-400">Tasks Created</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900 dark:text-white">{statistics.tasksCompleted}</div>
            <div className="text-sm text-gray-600 dark:text-gray-400">Tasks Completed</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

