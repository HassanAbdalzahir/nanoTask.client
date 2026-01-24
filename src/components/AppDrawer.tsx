"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Home,
  Users,
  ClipboardList,
  FileText,
  Bell,
  Settings,
  LogOut,
  Menu,
} from "lucide-react";

const navLinks = [
  { href: "/dashboard", label: "Dashboard", icon: <Home /> },
  { href: "/users", label: "Users", icon: <Users /> },
  { href: "/tasks", label: "Tasks", icon: <ClipboardList /> },
  { href: "/announcements", label: "Announcements", icon: <Bell /> },
  { href: "/forms", label: "Forms", icon: <FileText /> },
  // Add more links as needed
];

export default function AppDrawer() {
  const [open, setOpen] = useState(true);

  return (
    <aside
      className={`h-screen bg-cosmic-dark border-r border-purple-900/40 transition-all duration-200 flex flex-col ${open ? "w-64" : "w-20"}`}
    >
      <div className="flex items-center justify-between p-4 border-b border-purple-900/40">
        {open ? (
          <span className="font-bold text-xl text-gradient">nanoTask</span>
        ) : (
          <span className="w-6 h-6" />
        )}
        <button
          className="p-2 rounded-lg hover:bg-white/10 absolute top-4 left-0 z-20"
          style={{ left: open ? '220px' : '8px', transition: 'left 0.2s' }}
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle drawer"
        >
          <Menu />
        </button>
      </div>
      <nav className="flex-1 py-4 flex flex-col gap-2">
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={`flex items-center gap-4 px-4 py-3 rounded-lg transition-colors hover:bg-purple-900/20 text-white ${open ? "justify-start" : "justify-center"}`}
          >
            <span className="text-xl">{link.icon}</span>
            {open && <span className="text-base font-medium">{link.label}</span>}
          </Link>
        ))}
      </nav>
      <div className="p-4 border-t border-purple-900/40 flex flex-col gap-2">
        <button className={`flex items-center gap-4 w-full px-2 py-2 rounded-lg hover:bg-purple-900/20 text-white ${open ? "justify-start" : "justify-center"}`}>
          <Settings className="text-xl" />
          {open && <span>Settings</span>}
        </button>
        <button className={`flex items-center gap-4 w-full px-2 py-2 rounded-lg hover:bg-purple-900/20 text-red-400 ${open ? "justify-start" : "justify-center"}`}>
          <LogOut className="text-xl" />
          {open && <span>Logout</span>}
        </button>
      </div>
    </aside>
  );
}
