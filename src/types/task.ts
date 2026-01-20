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
  };
  createdBy: {
    _id?: string;
    id?: string;
    name: string;
    email: string;
  };
  workspaceId: string;
  deadline?: string;
  comments: Comment[];
  attachments?: TaskFileAttachment[];
  project?: {
    id: string;
    name: string;
    description?: string | null;
  } | null;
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
  assignedTo: string;
  deadline?: string;
  projectId?: string;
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
