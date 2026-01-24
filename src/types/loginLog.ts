export interface LoginLog {
  id: string;
  userId?: string;
  email: string;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  failureReason?: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export interface OnlineUser {
  id: string;
  name: string;
  email: string;
  role: string;
  lastSeen?: string;
  managerId?:
    | string
    | {
        _id: string;
        name: string;
        email: string;
        role: string;
      };
  manager?: {
    _id: string;
    name: string;
    email: string;
    role: string;
  };
}

export interface UserWithStatus extends OnlineUser {
  isOnline: boolean;
}

