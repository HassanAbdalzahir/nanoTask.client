export type ActivityLogType =
  | "TASK_CREATED"
  | "TASK_UPDATED"
  | "TASK_DELETED"
  | "TASK_STATUS_CHANGED"
  | "TASK_ASSIGNED"
  | "TASK_COMMENT_ADDED"
  | "USER_CREATED"
  | "USER_UPDATED"
  | "USER_DELETED"
  | "ATTENDANCE_CHECK_IN"
  | "ATTENDANCE_CHECK_OUT"
  | "PROJECT_CREATED"
  | "PROJECT_UPDATED"
  | "PROJECT_DELETED"
  | "FORM_CREATED"
  | "FORM_RESPONSE_SUBMITTED"
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "ANNOUNCEMENT_CREATED"
  | "ANNOUNCEMENT_UPDATED"
  | "ANNOUNCEMENT_DELETED";

export interface ActivityLog {
  id: string;
  type: ActivityLogType;
  description: string;
  userId: string | null;
  userName: string | null;
  userEmail: string | null;
  entityType: string | null;
  entityId: string | null;
  entityName: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ActivityLogResponse {
  activities: ActivityLog[];
  total: number;
}
