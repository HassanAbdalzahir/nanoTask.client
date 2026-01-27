export interface TaskPhase {
  id: string;
  name: string;
  description?: string | null;
  order: number;
  color: string;
  workspaceId: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubTask {
  id: string;
  taskId: string;
  title: string;
  description?: string | null;
  status: "pending" | "in_progress" | "completed" | "PENDING" | "IN_PROGRESS" | "COMPLETED" | string;
  order: number;
  assignedToId?: string | null;
  assignedTo?: {
    id: string;
    name: string;
    email: string;
  } | null;
  phaseId: string;
  phase?: TaskPhase | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  _id?: string; // MongoDB format (for compatibility)
  id?: string; // PostgreSQL format
  title: string;
  description: string;
  // backend may return uppercase (PENDING/IN_PROGRESS/COMPLETED) or lowercase depending on normalization
  status:
    | "pending"
    | "in_progress"
    | "completed"
    | "cancelled"
    | "PENDING"
    | "IN_PROGRESS"
    | "COMPLETED"
    | "CANCELLED"
    | string;
  assignedTo: {
    _id?: string;
    id?: string;
    name: string;
    email: string;
  }[]; // Changed to array for multi-assignment
  assignees?: Array<{
    userId: string;
    user: {
      id: string;
      name: string;
      email: string;
      role?: string;
    };
  }>;
  createdBy: {
    _id?: string;
    id?: string;
    name: string;
    email: string;
  };
  workspaceId: string;
  deadline?: string;
  currentPhaseId?: string | null;
  currentPhase?: TaskPhase | null;
  comments: Comment[];
  attachments?: TaskFileAttachment[];
  labels?: Array<{
    id: string;
    name: string;
    color?: string;
  }>;
  project?: {
    id: string;
    name: string;
    description?: string | null;
  } | null;
  subtasks?: SubTask[];
  taskCompletionPercentage?: number;
  createdAt: string;
  updatedAt: string;
}

export interface FileRecord {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  path: string; // S3 URL (usually absolute)
  createdAt?: string;
}

export interface TaskFileAttachment {
  id: string;
  fileId: string;
  file: FileRecord;
}

export interface Comment {
  _id?: string; // MongoDB format (for compatibility)
  id?: string; // PostgreSQL format
  message: string;
  createdAt: string;
  createdBy?: {
    _id?: string;
    id?: string;
    name: string;
  };
  user?: {
    _id?: string;
    id?: string;
    name: string;
    email?: string;
  };
  attachments?: TaskFileAttachment[];
}

export interface CreateTaskRequest {
  title: string;
  description: string;
  assignedToIds: string[] | string; // Can be array or single string (form will convert to array)
  deadline?: string;
  projectId?: string;
  currentPhaseId?: string;
}

export interface UpdateTaskStatusRequest {
  status: "pending" | "in_progress" | "completed";
}

export interface AddCommentRequest {
  message: string;
}

export interface TaskStats {
  pending: number;
  in_progress: number;
  completed: number;
  total: number;
}
