"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { id: "status", label: "Users Status", href: "/users" },
  { id: "tree", label: "Tree", href: "/users/tree" },
  // Add more tabs as needed
];

export default function UsersTabs() {
  const pathname = usePathname();
  return (
    <div className="border-b border-purple-500/20 bg-white/5">
      <nav className="flex space-x-1 px-6">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href || (tab.id === "status" && pathname === "/users");
          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={`relative px-6 py-4 font-semibold text-sm transition-all ${
                isActive ? "text-purple-400" : "text-gray-400 hover:text-gray-300"
              }`}
            >
              {tab.label}
              {isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-purple-500 to-blue-500" />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
