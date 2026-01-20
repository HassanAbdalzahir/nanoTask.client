export interface AttendanceUser {
  id: string;
  name: string;
  email: string;
  role: "CEO" | "Manager" | "Employee";
  managerId?: string | null;
}

export interface AttendanceRecord {
  id: string;
  userId: string;
  workspaceId: string;
  checkedInAt: string;
  latitude?: number | null;
  longitude?: number | null;
  accuracy?: number | null;
  locationText?: string | null;
  createdAt: string;
  user: AttendanceUser;
}


