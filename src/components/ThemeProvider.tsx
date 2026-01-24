"use client";

import { useEffect, useState } from "react";
import { useThemeStore } from "@/store/themeStore";

interface ThemeProviderProps {
  children: React.ReactNode;
}

export default function ThemeProvider({ children }: ThemeProviderProps) {
  const { isDarkMode, setDarkMode } = useThemeStore();
  const [mounted, setMounted] = useState(false);

  // Apply theme to HTML element
  const applyTheme = (darkMode: boolean) => {
    if (typeof window === "undefined") return;

    const root = window.document.documentElement;

    // Remove dark class first
    root.classList.remove("dark");

    // Add dark class if needed
    if (darkMode) {
      root.classList.add("dark");
    }
  };

  useEffect(() => {
    setMounted(true);
    
    // Sync with the script that ran before hydration
    const root = window.document.documentElement;
    const hasDarkClass = root.classList.contains("dark");
    
    // If the script set dark mode, sync the store
    if (hasDarkClass && !isDarkMode) {
      setDarkMode(true);
    } else if (!hasDarkClass && isDarkMode) {
      setDarkMode(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount - intentionally excluding isDarkMode and setDarkMode

  // Apply theme when isDarkMode changes - only after mount
  useEffect(() => {
    if (!mounted) return;
    applyTheme(isDarkMode);
  }, [isDarkMode, mounted]);

  // Render children immediately to avoid hydration mismatch
  return <>{children}</>;
}
