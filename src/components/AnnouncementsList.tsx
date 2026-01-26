"use client";

import { Announcement } from "@/types/announcement";
import { format } from "date-fns";
import { motion } from "framer-motion";
import { Megaphone, User, Calendar } from "lucide-react";
import AnnouncementAttachments from "./AnnouncementAttachments";

interface AnnouncementsListProps {
  announcements: Announcement[];
  isLoading?: boolean;
}

export default function AnnouncementsList({
  announcements,
  isLoading = false,
}: AnnouncementsListProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-purple-500 border-t-transparent"></div>
      </div>
    );
  }

  if (announcements.length === 0) {
    return (
      <div className="text-center py-12">
        <Megaphone className="h-16 w-16 text-gray-400 dark:text-gray-600 mx-auto opacity-50 mb-4" />
        <p className="text-gray-600 dark:text-gray-400">No announcements yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {announcements.map((announcement, index) => (
        <motion.div
          key={announcement.id}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
          className="glass-card rounded-xl border border-gray-200 dark:border-purple-500/20 p-6 hover:border-purple-500/40 dark:hover:border-purple-500/40 transition-all"
        >
          <div className="flex items-start justify-between mb-3">
            <h3 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              {announcement.title}
            </h3>
            <div className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-400">
              <Calendar className="h-4 w-4" />
              {format(new Date(announcement.createdAt), "MMM dd, yyyy")}
            </div>
          </div>

          <div className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap mb-4 leading-relaxed">
            {announcement.content}
          </div>

          <AnnouncementAttachments attachments={announcement.attachments} />

          <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-purple-500/20">
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <User className="h-4 w-4" />
              <span>By {announcement.createdBy?.name || "Unknown"}</span>
            </div>
            {announcement.viewers && announcement.viewers.length > 0 && (
              <div className="text-xs text-gray-500 dark:text-gray-500">
                {announcement.viewers.length} viewer
                {announcement.viewers.length !== 1 ? "s" : ""}
              </div>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
}

