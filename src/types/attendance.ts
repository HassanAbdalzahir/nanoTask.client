export interface AttendanceUser {
  id: string;
  name: string;
  email: string;
  role: "CEO" | "Manager" | "Employee";
  managerId?: string | null;
}

export type AttendanceStatus = "CHECKED_IN" | "CHECKED_OUT";

export interface AttendanceRecord {
  id: string;
  userId: string;
  workspaceId: string;
  checkedInAt: string;
  checkedOutAt?: string | null;
  workingHours?: number | null;
  status: AttendanceStatus;
  isBreak: boolean;
  parentAttendanceId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  accuracy?: number | null;
  locationText?: string | null;
  createdAt: string;
  user: AttendanceUser;
  breakAttendances?: AttendanceRecord[];
}

export interface AttendanceCurrentStatus {
  status: AttendanceStatus;
  checkedInAt: string | null;
  checkedOutAt: string | null;
  workingHours: number | null;
  isBreak: boolean;
  onBreak: boolean;
  attendance?: AttendanceRecord;
}

export interface AttendanceStats {
  totalHours: number;
  averageHours: number;
  totalSessions: number;
  lateArrivals: number;
  earlyDepartures: number;
  records: AttendanceRecord[];
}

export interface AttendancePolicy {
  id: string;
  workspaceId: string;
  expectedCheckInTime?: string | null;
  expectedCheckOutTime?: string | null;
  lateArrivalThreshold?: number | null;
  earlyDepartureThreshold?: number | null;
  workingHoursPerDay?: number | null;
  createdAt: string;
  updatedAt: string;
}
