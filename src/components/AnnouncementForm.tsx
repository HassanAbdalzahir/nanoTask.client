"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { X, Save, Megaphone, CheckSquare, Square } from "lucide-react";
import { Paperclip, Trash } from "lucide-react";
import axios from "@/lib/axios";
import { useNotificationStore } from "@/store/notificationStore";
import { useAuthStore } from "@/store/authStore";
import { User } from "@/types/user";
import { Announcement } from "@/types/announcement";

interface AnnouncementFormProps {
  announcement?: Announcement;
  users: User[];
  onSuccess: () => void;
  onCancel: () => void;
}

export default function AnnouncementForm({
  announcement,
  users,
  onSuccess,
  onCancel,
}: AnnouncementFormProps) {
  const { addNotification } = useNotificationStore();
  const { user: currentUser } = useAuthStore();
  const [title, setTitle] = useState(announcement?.title || "");
  const [content, setContent] = useState(announcement?.content || "");
  
  // Filter out the current user (CEO) from available viewers
  const availableUsers = users.filter((user) => {
    const userId = ("id" in user ? (user as { id: string }).id : undefined) || ("_id" in user ? (user as { _id: string })._id : undefined);
    const currentUserId = currentUser ? (("id" in currentUser ? (currentUser as { id: string }).id : undefined) || ("_id" in currentUser ? (currentUser as { _id: string })._id : undefined)) : undefined;
    return userId !== currentUserId;
  });

  // Get all available user IDs
  const availableUserIds = availableUsers.map((user) => {
    return ("id" in user ? (user as { id: string }).id : undefined) || ("_id" in user ? (user as { _id: string })._id : undefined) || "";
  }).filter((id) => id !== "");

  // Initialize selected viewers: if editing, use existing; if new, select creator by default
  const [selectedViewerIds, setSelectedViewerIds] = useState<string[]>(() => {
    if (announcement?.viewers) {
      return announcement.viewers.map((v) => v.userId);
    }
    // For new announcements, don't select anyone by default (CEO doesn't need to see their own announcements)
    return [];
  });

  const [published, setPublished] = useState(announcement?.published ?? true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [attachments, setAttachments] = useState<File[]>([]);

  const MAX_FILES = 5;
  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const arr = Array.from(files);
    const combined = [...attachments, ...arr];
    if (combined.length > MAX_FILES) {
      addNotification({ type: "error", title: "Attachments", message: `Maximum ${MAX_FILES} files allowed`, duration: 3000 });
      return;
    }
    const tooLarge = arr.find((f) => f.size > MAX_FILE_SIZE);
    if (tooLarge) {
      addNotification({ type: "error", title: "Attachments", message: `File ${tooLarge.name} is too large (max 10MB)`, duration: 3000 });
      return;
    }
    setAttachments(combined);
  };

  const removeAttachmentAt = (idx: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !content.trim()) {
      addNotification({
        type: "error",
        title: "Validation Error",
        message: "Title and content are required",
        duration: 3000,
      });
      return;
    }

    try {
      setIsSubmitting(true);

      if (attachments.length > 0) {
        const form = new FormData();
        form.append("title", title.trim());
        form.append("content", content.trim());
        form.append("published", String(published));
        selectedViewerIds.forEach((id) => form.append("viewerIds", id));
        attachments.forEach((file) => form.append("attachments", file));

        if (announcement) {
          await axios.put(`/announcements/${announcement.id}`, form, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        } else {
          await axios.post(`/announcements`, form, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        }
      } else {
        const data = {
          title: title.trim(),
          content: content.trim(),
          viewerIds: selectedViewerIds,
          published,
        };

        if (announcement) {
          await axios.put(`/announcements/${announcement.id}`, data);
        } else {
          await axios.post("/announcements", data);
        }
      }

      addNotification({
        type: "success",
        title: announcement ? "Announcement Updated" : "Announcement Created",
        message: announcement ? "Announcement has been updated successfully" : "Announcement has been created and emails sent to selected viewers",
        duration: 3000,
      });

      onSuccess();
    } catch (error: unknown) {
      const errorMessage =
        (error && typeof error === "object" && "response" in error && error.response && typeof error.response === "object" && "data" in error.response && error.response.data && typeof error.response.data === "object" && "message" in error.response.data ? String(error.response.data.message) : undefined) ||
        "Failed to save announcement";
      addNotification({
        type: "error",
        title: "Error",
        message: errorMessage,
        duration: 5000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };


  const toggleViewer = (userId: string) => {
    setSelectedViewerIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  const handleSelectAll = () => {
    setSelectedViewerIds(availableUserIds);
  };

  const handleClearSelected = () => {
    setSelectedViewerIds([]);
  };

    return (
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="glass-card rounded-2xl border border-purple-500/30 p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto"
        >
          <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-purple-400" />
            {announcement ? "Edit Announcement" : "Create Announcement"}
          </h2>
          <button
            onClick={onCancel}
            className="text-gray-400 hover:text-white transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Title */}
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
              placeholder="Enter announcement title"
              required
            />
          </div>

          {/* Content */}
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Content *
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={8}
              className="w-full px-4 py-3 bg-white/10 border-2 border-purple-500/30 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all resize-none"
              placeholder="Enter announcement content"
              required
            />
          </div>

          {/* Attachments */}
          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Attachments (optional)
            </label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 bg-white/5 px-3 py-2 rounded-lg cursor-pointer">
                <Paperclip className="h-4 w-4" />
                <span className="text-sm text-gray-300">Add files</span>
                <input
                  type="file"
                  multiple
                  onChange={(e) => handleFiles(e.target.files)}
                  className="hidden"
                />
              </label>
              <div className="text-xs text-gray-400">Max {MAX_FILES} files, 10MB each</div>
            </div>

            {attachments.length > 0 && (
              <div className="mt-3 grid grid-cols-4 gap-2">
                {attachments.map((file, idx) => {
                  const isImage = file.type.startsWith("image/");
                  const url = URL.createObjectURL(file);
                  return (
                    <div key={idx} className="relative rounded-md overflow-hidden bg-white/5">
                      {isImage ? (
                        <img src={url} className="w-full h-32 object-cover" alt={file.name} />
                      ) : (
                        <div className="flex items-center justify-center h-32 p-2 text-sm text-gray-300">
                          {file.name}
                        </div>
                      )}
                      <button type="button" onClick={() => removeAttachmentAt(idx)} className="absolute top-1 right-1 p-1 bg-black/40 rounded-full">
                        <Trash className="h-4 w-4 text-white" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Viewers Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-semibold text-gray-300">
                Select Viewers *
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-xs px-3 py-1.5 glass-card rounded-lg text-purple-300 hover:text-purple-200 border border-purple-500/30 hover:border-purple-500/50 transition-all flex items-center gap-1"
                >
                  <CheckSquare className="h-3 w-3" />
                  Select All
                </button>
                <button
                  type="button"
                  onClick={handleClearSelected}
                  className="text-xs px-3 py-1.5 glass-card rounded-lg text-gray-300 hover:text-gray-200 border border-gray-500/30 hover:border-gray-500/50 transition-all flex items-center gap-1"
                >
                  <Square className="h-3 w-3" />
                  Clear
                </button>
              </div>
            </div>
            <div className="glass-card rounded-xl border border-purple-500/20 p-4 max-h-48 overflow-y-auto">
              {availableUsers.length === 0 ? (
                <p className="text-gray-400 text-sm">No users available</p>
              ) : (
                <div className="space-y-2">
                  {availableUsers.map((user) => {
                    const userId = ("id" in user ? (user as { id: string }).id : undefined) || ("_id" in user ? (user as { _id: string })._id : undefined) || "";
                    const isSelected = selectedViewerIds.includes(userId);
                    return (
                      <label
                        key={userId}
                        className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 cursor-pointer transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleViewer(userId)}
                          className="w-5 h-5 rounded border-purple-500/50 bg-white/10 text-purple-500 focus:ring-purple-500 focus:ring-2"
                        />
                        <div className="flex-1">
                          <div className="text-white font-medium">
                            {user.name}
                          </div>
                          <div className="text-xs text-gray-400">
                            {user.email} • {user.role}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-2">
              {selectedViewerIds.length > 0 
                ? `${selectedViewerIds.length} viewer${selectedViewerIds.length !== 1 ? 's' : ''} selected. They will receive an email notification when the announcement is published.`
                : 'No viewers selected. Selected viewers will receive an email notification when the announcement is published.'}
            </p>
          </div>

          {/* Published Toggle */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="published"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="w-5 h-5 rounded border-purple-500/50 bg-white/10 text-purple-500 focus:ring-purple-500 focus:ring-2"
            />
            <label
              htmlFor="published"
              className="text-sm font-semibold text-gray-300 cursor-pointer"
            >
              Publish immediately (emails will be sent to selected viewers)
            </label>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-4 pt-4 border-t border-purple-500/20">
            <button
              type="button"
              onClick={onCancel}
              className="px-6 py-3 glass-card rounded-xl text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !title.trim() || !content.trim() || selectedViewerIds.length === 0}
              className="px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold glow-purple hover:glow-blue transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-5 w-5" />
                  {announcement ? "Update" : "Create"} Announcement
                </>
              )}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

