import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ThemeProvider from "@/components/ThemeProvider";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "nanoTask", template: "nanoTask - %s" },
  description: "A hierarchical task management system",
  icons: {
    icon: "/nanotask-icon.svg",
    shortcut: "/nanotask-icon.svg",
    apple: "/nanotask-icon.svg",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning className="dark">
      <body className={`${inter.className} w-full overflow-x-hidden`} suppressHydrationWarning>
        <ThemeProvider>
          <div className="min-h-screen bg-cosmic-dark w-full cosmic-gradient">
            {children}
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
