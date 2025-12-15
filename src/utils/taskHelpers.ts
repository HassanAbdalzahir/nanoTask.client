import { Task } from "@/types/task";

/**
 * Safely extract task ID from a task object (handles both id and _id)
 */
export function getTaskId(task: Task): string {
  return ("id" in task && task.id ? task.id : undefined) || 
         ("_id" in task && task._id ? task._id : undefined) || 
         "";
}

/**
 * Interface for socket event data
 */
export interface SocketTaskEvent {
  data: {
    taskId: string;
    task?: Task;
    status?: string;
  };
}


