"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { Announcement } from "@/types/announcement";
import AnnouncementsList from "@/components/AnnouncementsList";
import AnnouncementForm from "@/components/AnnouncementForm";
import { Megaphone, Plus } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "@/lib/axios";

export default function AnnouncementsPage() {
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState<Announcement | undefined>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [users, setUsers] = useState<any[]>([]);

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, router]);

  // Fetch announcements
  const fetchAnnouncements = async () => {
    try {
      setIsLoading(true);
      setError(null);
      
      const response = await axios.get("/announcements");
      const announcementsData = response.data?.data || response.data || [];
      const fetchedAnnouncements = Array.isArray(announcementsData) ? announcementsData : [];
      
      // Sort by createdAt descending (newest first)
      fetchedAnnouncements.sort((a: Announcement, b: Announcement) => {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      
      setAnnouncements(fetchedAnnouncements);
    } catch (err: unknown) {
      console.error("Failed to fetch announcements:", err);
      setError(err instanceof Error ? err.message : "Failed to load announcements");
      setAnnouncements([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch users (for CEO to create announcements)
  const fetchUsers = useCallback(async () => {
    if (user?.role !== "CEO") return;
    
    try {
      const response = await axios.get("/users");
      const usersData = response.data?.data?.users || response.data?.users || response.data || [];
      setUsers(Array.isArray(usersData) ? usersData : []);
    } catch (err) {
      console.error("Failed to fetch users:", err);
    }
  }, [user?.role]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchAnnouncements();
      if (user?.role === "CEO") {
        fetchUsers();
      }
    }
  }, [isAuthenticated, user, fetchUsers]);

  const handleFormSuccess = () => {
    setShowForm(false);
    setEditingAnnouncement(undefined);
    fetchAnnouncements();
  };

  const handleFormCancel = () => {
    setShowForm(false);
    setEditingAnnouncement(undefined);
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <main className="min-h-screen">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Megaphone className="h-8 w-8 text-purple-600 dark:text-purple-400" />
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Announcements</h1>
              {announcements.length > 0 && (
                <span className="px-3 py-1 bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 rounded-full text-sm">
                  {announcements.length}
                </span>
              )}
            </div>
            {user?.role === "CEO" && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  setEditingAnnouncement(undefined);
                  setShowForm(true);
                }}
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-lg text-white font-semibold shadow-lg hover:shadow-xl transition-all"
              >
                <Plus className="h-5 w-5" />
                New Announcement
              </motion.button>
            )}
          </div>
        </motion.div>

        {/* Error Message */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-6 p-4 bg-red-50 dark:bg-red-500/20 border border-red-200 dark:border-red-500/50 rounded-lg text-red-700 dark:text-red-300"
          >
            <p className="font-semibold">Error loading announcements</p>
            <p className="text-sm">{error}</p>
            <button
              onClick={fetchAnnouncements}
              className="mt-2 px-4 py-2 bg-red-600 hover:bg-red-700 rounded text-white text-sm"
            >
              Retry
            </button>
          </motion.div>
        )}

        {/* Announcements List */}
        <AnimatePresence mode="wait">
          <motion.div
            key={isLoading ? "loading" : "loaded"}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <AnnouncementsList announcements={announcements} isLoading={isLoading} />
          </motion.div>
        </AnimatePresence>

        {/* Announcement Form Modal */}
        <AnimatePresence>
          {showForm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
              onClick={handleFormCancel}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.9, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-gray-800 rounded-xl border border-purple-500/20 p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto"
              >
                <AnnouncementForm
                  announcement={editingAnnouncement}
                  users={users}
                  onSuccess={handleFormSuccess}
                  onCancel={handleFormCancel}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
    </main>
  );
}

