"use client";

import { useEffect, useState } from "react";

export default function MainContentWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(256);

  useEffect(() => {
    const updateWidth = () => {
      const sidebar = document.querySelector('aside[data-sidebar]');
      if (sidebar) {
        const width = sidebar.getBoundingClientRect().width;
        setSidebarWidth(width);
      }
    };

    // Initial update
    updateWidth();

    // Watch for sidebar width changes
    const observer = new MutationObserver(updateWidth);
    const sidebar = document.querySelector('aside[data-sidebar]');
    if (sidebar) {
      observer.observe(sidebar, {
        attributes: true,
        attributeFilter: ['style'],
        childList: false,
        subtree: false,
      });
    }

    // Also listen for resize events
    window.addEventListener('resize', updateWidth);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateWidth);
    };
  }, []);

  return (
    <main 
      className="flex-1 min-h-screen w-full transition-all duration-200"
      style={{ marginLeft: `${sidebarWidth}px` }}
    >
      {children}
    </main>
  );
}

