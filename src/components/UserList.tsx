"use client";

import { User } from "@/types/user";
import { UserWithStatus } from "@/types/loginLog";
import { AttendanceCurrentStatus } from "@/types/attendance";
import { getUserId } from "@/utils/userHelpers";
import { motion } from "framer-motion";
import { Crown, Users, User as UserIcon, Circle, Clock, History, LogIn, LogOut } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";

interface UserListProps {
  users: (User | UserWithStatus)[];
  attendanceStatuses?: Record<string, AttendanceCurrentStatus>;
  onViewHistory?: (userId: string, userName: string) => void;
}

export default function UserList({ users, attendanceStatuses = {}, onViewHistory }: UserListProps) {
  const router = useRouter();
  const { user: currentUser } = useAuthStore();

  const handleUserClick = (userId: string) => {
    // Check if user can view statistics
    const user = users.find((u) => {
      const uId = ("id" in u ? (u as { id: string }).id : undefined) || ("_id" in u ? (u as { _id: string })._id : undefined);
      return uId === userId;
    });
    
    if (!user) return;

    const targetUserId = userId;
    const currentUserId = currentUser ? getUserId(currentUser) : undefined;

    // Employees can only see their own stats
    if (currentUser?.role === "Employee" && targetUserId !== currentUserId) {
      return;
    }

    // Managers can see themselves and their subordinates
    if (currentUser?.role === "Manager") {
      const managerId = ("managerId" in user ? (user as { managerId?: string | { id: string } }).managerId : undefined);
      const managerIdValue = typeof managerId === "string" ? managerId : (managerId && typeof managerId === "object" && "id" in managerId ? managerId.id : undefined);
      if (targetUserId !== currentUserId && managerIdValue !== currentUserId) {
        return;
      }
    }

    // Navigate to user profile
    router.push(`/users/${userId}`);
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "CEO":
        return (
          <Crown className="h-5 w-5 text-yellow-400" />
        );
      case "Manager":
        return <Users className="h-5 w-5 text-blue-400" />;
      case "Employee":
        return (
          <UserIcon className="h-5 w-5 text-gray-400" />
        );
      default:
        return (
          <UserIcon className="h-5 w-5 text-gray-400" />
        );
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case "CEO":
        return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      case "Manager":
        return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "Employee":
        return "bg-gray-500/20 text-gray-400 border-gray-500/30";
      default:
        return "bg-gray-500/20 text-gray-400 border-gray-500/30";
    }
  };

  if (!users || users.length === 0) {
    return (
      <div className="glass-card rounded-2xl border border-purple-500/20 p-12 text-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring" }}
          className="inline-block mb-6"
        >
          <Users className="h-20 w-20 text-gray-600 mx-auto opacity-50" />
        </motion.div>
        <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">No users found</h3>
        <p className="text-gray-600 dark:text-gray-400">Create users to see them here</p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl border border-purple-500/20 overflow-hidden">
      {/* Desktop Table View */}
      <div className="hidden md:block overflow-x-auto">
        <table className="min-w-full divide-y divide-purple-500/20">
          <thead className="bg-white/5">
            <tr>
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                User
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Role
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Assigned to
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Attendance
              </th>
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Last Login
              </th>
              {onViewHistory && (
                <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Actions
                </th>
              )}
              <th className="px-6 py-4 text-left text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                Join Date
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-purple-500/20">
            {users.map((user, index) => {
              const userId = ("_id" in user ? user._id : undefined) || 
                            ("id" in user ? user.id : undefined) || 
                            `user-${index}`;
              return (
              <motion.tr
                key={String(userId)}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => handleUserClick(userId)}
                className="hover:bg-white/5 transition-colors cursor-pointer"
              >
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div className="flex-shrink-0 h-12 w-12 relative">
                      <div className="h-12 w-12 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center glow-purple">
                        <span className="text-lg font-bold text-white">
                          {user.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      {"isOnline" in user && user.isOnline && (
                        <Circle className="absolute -bottom-1 -right-1 h-5 w-5 text-green-400 fill-green-400" />
                      )}
                    </div>
                    <div className="ml-4">
                      <div className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
                        {user.name}
                        {"isOnline" in user && (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold ${
                            user.isOnline
                              ? "bg-green-500/20 text-green-300 border border-green-500/50"
                              : "bg-gray-200 dark:bg-gray-500/20 text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-500/50"
                          }`}>
                            <Circle className={`h-2 w-2 ${user.isOnline ? "fill-green-300" : "fill-gray-300"}`} />
                            {user.isOnline ? "Online" : "Offline"}
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-400">
                        {user.email}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    {getRoleIcon(user.role)}
                    <span
                      className={`px-3 py-1 text-xs font-semibold rounded-lg border ${getRoleColor(
                        user.role
                      )}`}
                    >
                      {user.role}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                  {user.role !== "CEO" && ((user.manager && user.manager.name) || (user.managerId && typeof user.managerId === "object" && user.managerId.name)) ? (
                    <div className="flex items-center gap-2">
                      <UserIcon className="h-4 w-4 text-purple-400" />
                      <span
                        className="truncate max-w-32"
                        title={user.manager?.name || (typeof user.managerId === "object" ? user.managerId?.name : undefined)}
                      >
                        {user.manager?.name || (typeof user.managerId === "object" ? user.managerId?.name : undefined)}
                      </span>
                    </div>
                  ) : (
                    <span className="text-gray-500">-</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                  {"isOnline" in user ? (
                    user.isOnline ? (
                      <span className="inline-flex items-center gap-1 text-green-400">
                        <Circle className="h-3 w-3 fill-green-400" />
                        Online
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-gray-400">
                        <Circle className="h-3 w-3 fill-gray-400" />
                        Offline
                      </span>
                    )
                  ) : (
                    <span className="text-gray-500">-</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                  {attendanceStatuses[userId] ? (
                    <div className="flex flex-col gap-1">
                      {attendanceStatuses[userId].status === "CHECKED_IN" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-green-500/20 text-green-300 text-xs font-semibold border border-green-500/50 w-fit">
                          <LogIn className="h-3 w-3" />
                          Checked In
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-gray-500/20 text-gray-300 text-xs font-semibold border border-gray-500/50 w-fit">
                          <LogOut className="h-3 w-3" />
                          Checked Out
                        </span>
                      )}
                      {attendanceStatuses[userId].checkedInAt && (
                        <span className="text-xs text-gray-400">
                          Since {new Date(attendanceStatuses[userId].checkedInAt).toLocaleTimeString()}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-gray-500">-</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                  {"lastSeen" in user && user.lastSeen ? (
                    <div className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-purple-400" />
                      <span>
                        {user.lastSeen ? formatDistanceToNow(new Date(user.lastSeen), { addSuffix: true }) : "Never"}
                      </span>
                    </div>
                  ) : (
                    <span className="text-gray-500">Never</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                  {("createdAt" in user && user.createdAt) ? new Date(user.createdAt).toLocaleDateString() : "N/A"}
                </td>
                {onViewHistory && (
                  <td className="px-6 py-4 whitespace-nowrap">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewHistory(userId, user.name);
                      }}
                      className="px-3 py-1.5 bg-purple-500/20 hover:bg-purple-500/30 rounded-lg text-purple-400 text-xs font-semibold transition-colors flex items-center gap-1"
                    >
                      <History className="h-3 w-3" />
                      History
                    </button>
                  </td>
                )}
              </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden">
        <div className="divide-y divide-purple-500/20">
          {users.map((user, index) => {
            const userId = ("_id" in user ? user._id : undefined) || 
                          ("id" in user ? user.id : undefined) || 
                          `user-mobile-${index}`;
            return (
            <motion.div
              key={String(userId)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => handleUserClick(userId)}
              className="p-6 hover:bg-white/5 transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 h-14 w-14 relative">
                  <div className="h-14 w-14 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center glow-purple">
                    <span className="text-lg font-bold text-white">
                      {user.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  {"isOnline" in user && user.isOnline && (
                    <Circle className="absolute -bottom-1 -right-1 h-5 w-5 text-green-400 fill-green-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-gray-900 dark:text-white truncate">
                        {user.name}
                      </h3>
                      {"isOnline" in user && (
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold ${
                          user.isOnline
                            ? "bg-green-500/20 text-green-300 border border-green-500/50"
                            : "bg-gray-500/20 text-gray-300 border border-gray-500/50"
                        }`}>
                          <Circle className={`h-2 w-2 ${user.isOnline ? "fill-green-300" : "fill-gray-300"}`} />
                          {user.isOnline ? "Online" : "Offline"}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {getRoleIcon(user.role)}
                      <span
                        className={`px-2 py-1 text-xs font-semibold rounded-lg border ${getRoleColor(
                          user.role
                        )}`}
                      >
                        {user.role}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm text-gray-400 mb-3">
                    {user.email}
                  </p>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <div className="flex items-center gap-2">
                        <UserIcon className="h-3 w-3 text-purple-400" />
                        <span>
                          {user.role !== "CEO" && ("managerId" in user && user.managerId)
                            ? (typeof user.managerId === "object"
                              ? user.managerId.name
                              : "Manager")
                            : "No manager"}
                        </span>
                      </div>
                    </div>
                    {"lastSeen" in user && user.lastSeen && (
                      <div className="flex items-center gap-1 text-xs text-gray-500">
                        <Clock className="h-3 w-3 text-purple-400" />
                        <span>Last seen {formatDistanceToNow(new Date(user.lastSeen), { addSuffix: true })}</span>
                      </div>
                    )}
                    {attendanceStatuses[userId] && (
                      <div className="flex items-center gap-1 text-xs">
                        {attendanceStatuses[userId].status === "CHECKED_IN" ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-green-500/20 text-green-300 text-xs font-semibold border border-green-500/50">
                            <LogIn className="h-3 w-3" />
                            Checked In
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-500/20 text-gray-300 text-xs font-semibold border border-gray-500/50">
                            <LogOut className="h-3 w-3" />
                            Checked Out
                          </span>
                        )}
                      </div>
                    )}
                    <div className="text-xs text-gray-500">
                      Joined {("createdAt" in user && user.createdAt) ? new Date(user.createdAt).toLocaleDateString() : "N/A"}
                    </div>
                    {onViewHistory && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onViewHistory(userId, user.name);
                        }}
                        className="mt-2 px-3 py-1.5 bg-purple-500/20 hover:bg-purple-500/30 rounded-lg text-purple-400 text-xs font-semibold transition-colors flex items-center gap-1 w-full justify-center"
                      >
                        <History className="h-3 w-3" />
                        View History
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
