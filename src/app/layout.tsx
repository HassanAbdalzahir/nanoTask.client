import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import ThemeProvider from "@/components/ThemeProvider";
import ConditionalAppDrawer from "@/components/ConditionalAppDrawer";
import MainContentWrapper from "@/components/MainContentWrapper";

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
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  const theme = localStorage.getItem('theme-storage');
                  const isDark = theme ? JSON.parse(theme).state?.isDarkMode : true;
                  if (isDark) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {
                  // Default to dark mode if there's an error
                  document.documentElement.classList.add('dark');
                }
              })();
            `,
          }}
        />
      </head>
      <body className={`${inter.className} w-full overflow-x-hidden`} suppressHydrationWarning>
        <ThemeProvider>
          <div className="min-h-screen bg-gray-50 dark:bg-[#0a0a0f] w-full cosmic-gradient flex flex-row">
            <ConditionalAppDrawer />
            <MainContentWrapper>
              {children}
            </MainContentWrapper>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
