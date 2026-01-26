"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import AppDrawer from "./AppDrawer";

// Pages where sidebar should be hidden
const HIDDEN_PATHS = ["/login", "/register", "/verify-email"];

export default function ConditionalAppDrawer() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);
  
  // Hide sidebar on login, register, verify-email pages, and landing page (root)
  const shouldHide = HIDDEN_PATHS.includes(pathname) || pathname === "/";
  
  if (!mounted || shouldHide) {
    return null;
  }
  
  return <AppDrawer />;
}

