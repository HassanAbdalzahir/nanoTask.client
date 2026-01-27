"use client";
import Link from "next/link";
import { useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  Home,
  Users,
  ClipboardList,
  FileText,
  Bell,
  Settings,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Shield,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { motion, AnimatePresence } from "framer-motion";

const getNavLinks = (userRole?: string) => {
  const baseLinks = [
    { href: "/dashboard", label: "Dashboard", icon: Home },
    { href: "/users", label: "Users", icon: Users },
    { href: "/tasks", label: "Tasks", icon: ClipboardList },
    { href: "/announcements", label: "Announcements", icon: Bell },
    { href: "/forms", label: "Forms", icon: FileText },
  ];

  // Add Activity Logs only for CEO
  if (userRole === "CEO") {
    return [...baseLinks, { href: "/activity-logs", label: "Activity Logs", icon: Shield }];
  }

  return baseLinks;
};

export default function AppDrawer() {
  const [open, setOpen] = useState(true);
  const [isDark, setIsDark] = useState(false);
  const pathname = usePathname();
  const { user, logout } = useAuthStore();

  useEffect(() => {
    // Check initial theme
    const checkTheme = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
    };
    
    checkTheme();

    // Watch for theme changes
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => observer.disconnect();
  }, []);

  const handleLogout = () => {
    logout();
    window.location.href = "/login";
  };

  return (
    <motion.aside
      initial={false}
      animate={{
        width: open ? 256 : 80,
      }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      data-sidebar="true"
      className="fixed top-0 left-0 h-screen flex flex-col z-30 flex-shrink-0 border-r transition-all duration-200 border-gray-300 dark:border-purple-900/40 shadow-xl dark:shadow-none bg-white dark:bg-[#0a0a0f]"
      style={{
        color: isDark ? '#ffffff' : '#1f2937',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-300 dark:border-purple-900/40 min-h-[64px] bg-gradient-to-r from-purple-50 via-blue-50/50 to-purple-50 dark:from-transparent dark:via-transparent dark:to-transparent">
        <AnimatePresence mode="wait">
          {open ? (
            <motion.span
              key="logo-text"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              className="font-bold text-xl text-gradient whitespace-nowrap"
            >
              nanoTask
            </motion.span>
          ) : (
            <motion.div
              key="logo-icon"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center"
            >
              <span className="text-white font-bold text-sm">nT</span>
            </motion.div>
          )}
        </AnimatePresence>
        
        <motion.button
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.9 }}
          onClick={() => setOpen(!open)}
          className={`p-2 rounded-lg transition-colors ${
            open
              ? "hover:bg-gray-100 dark:hover:bg-white/10 text-gray-700 dark:text-white"
              : "hover:bg-gray-100 dark:hover:bg-white/10 text-gray-700 dark:text-white mx-auto"
          }`}
          aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
        >
          {open ? <ChevronLeft className="h-5 w-5 text-gray-700 dark:text-white" /> : <ChevronRight className="h-5 w-5 text-gray-700 dark:text-white" />}
        </motion.button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 px-2 overflow-y-auto">
        <div className="flex flex-col gap-1">
          {getNavLinks(user?.role).map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href || pathname?.startsWith(link.href + "/");
            
            return (
              <Link key={link.href} href={link.href}>
                <motion.div
                  whileHover={{ x: open ? 4 : 0 }}
                  whileTap={{ scale: 0.98 }}
                  className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 ${
                    isActive
                      ? "bg-gradient-to-r from-purple-100 via-purple-50 to-purple-100 dark:from-purple-900/30 dark:via-purple-900/20 dark:to-purple-900/30 text-purple-800 dark:text-purple-300 shadow-md dark:shadow-none border border-purple-200 dark:border-purple-700/30"
                      : "text-gray-800 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 hover:shadow-sm dark:hover:shadow-none border border-transparent hover:border-gray-200 dark:hover:border-transparent"
                  } ${open ? "justify-start" : "justify-center"}`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="activeIndicator"
                      className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-gradient-to-b from-purple-600 to-blue-600 rounded-r-full"
                      initial={false}
                    />
                  )}
                  <Icon className={`h-5 w-5 flex-shrink-0 ${isActive ? "text-purple-700 dark:text-purple-400" : "text-gray-800 dark:text-gray-300"}`} />
                  <AnimatePresence>
                    {open && (
                      <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: "auto" }}
                        exit={{ opacity: 0, width: 0 }}
                        className={`text-sm font-medium whitespace-nowrap overflow-hidden ${isActive ? "text-purple-800 dark:text-purple-300" : "text-gray-800 dark:text-gray-300"}`}
                      >
                        {link.label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.div>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* User Info & Actions */}
      <div className="border-t border-gray-300 dark:border-purple-900/40 p-3 space-y-2 bg-gray-50/50 dark:bg-transparent">
        {/* User Info */}
        {open && user && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="px-3 py-2 mb-2 rounded-lg bg-gradient-to-r from-white via-purple-50/50 to-white dark:from-white/5 dark:via-white/5 dark:to-white/5 border border-gray-300 dark:border-purple-900/20 shadow-md dark:shadow-none"
          >
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center flex-shrink-0">
                <span className="text-white text-xs font-bold">
                  {user.name?.charAt(0).toUpperCase() || "U"}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-gray-900 dark:text-white truncate">
                  {user.name}
                </p>
                <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                  {user.role}
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {/* Settings Button */}
        <Link href="/settings">
          <motion.div
            whileHover={{ x: open ? 4 : 0 }}
            whileTap={{ scale: 0.98 }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-gray-800 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10 hover:shadow-sm dark:hover:shadow-none border border-transparent hover:border-gray-300 dark:hover:border-transparent ${
              pathname === "/settings"
                ? "bg-gradient-to-r from-purple-100 to-purple-50 dark:from-purple-900/30 dark:to-purple-900/20 text-purple-800 dark:text-purple-300 shadow-sm dark:shadow-none border-purple-200 dark:border-purple-700/30"
                : ""
            } ${open ? "justify-start" : "justify-center"}`}
          >
            <Settings className={`h-5 w-5 flex-shrink-0 ${pathname === "/settings" ? "text-purple-700 dark:text-purple-400" : "text-gray-800 dark:text-gray-300"}`} />
            <AnimatePresence>
              {open && (
                <motion.span
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  className={`text-sm font-medium whitespace-nowrap overflow-hidden ${pathname === "/settings" ? "text-purple-800 dark:text-purple-300" : "text-gray-800 dark:text-gray-300"}`}
                >
                  Settings
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        </Link>

        {/* Logout Button */}
        <motion.button
          whileHover={{ x: open ? 4 : 0 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleLogout}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/20 hover:shadow-sm dark:hover:shadow-none border border-transparent hover:border-red-200 dark:hover:border-transparent ${
            open ? "justify-start" : "justify-center"
          }`}
        >
          <LogOut className="h-5 w-5 flex-shrink-0 text-red-700 dark:text-red-400" />
          <AnimatePresence>
            {open && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                className="text-sm font-medium whitespace-nowrap overflow-hidden text-red-700 dark:text-red-400"
              >
                Logout
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>
    </motion.aside>
  );
}
