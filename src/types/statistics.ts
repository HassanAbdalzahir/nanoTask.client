export interface DailyStatistics {
  date: string;
  tasksCreated: number;
  tasksCompleted: number;
  tasksPending: number;
  tasksInProgress: number;
  tasksOverdue: number;
  averageCompletionTime: number; // in hours
}

export interface UserStatistics {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  managerId?: string | { id: string; _id?: string };
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  completionRate: number; // percentage
  averageCompletionTime: number; // in hours
  tasksCreated: number;
  tasksAssigned: number;
  totalComments: number;
  activeDays: number;
}

export interface DashboardStatistics {
  totalUsers: number;
  activeUsers: number;
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  inProgressTasks: number;
  overdueTasks: number;
  completionRate: number;
  averageCompletionTime: number;
  tasksCreated: number;
  tasksCompleted: number;
  dailyStatistics: DailyStatistics[];
}

export type TimeRangeOption = "7d" | "30d" | "90d" | "custom";

