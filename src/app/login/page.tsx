"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Mail, Lock, LogIn, Sparkles } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import { LoginRequest } from "@/types/user";
import { initializeSocket } from "@/lib/socket";
import axios from "@/lib/axios";
import Link from "next/link";
import Starfield from "@/components/shared/Starfield";

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const { login, isAuthenticated } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const router = useRouter();

  const {
    register,
    setError: setFieldError,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginRequest>();

  useEffect(() => {
    // Only redirect if authenticated and not already on target page
    if (isAuthenticated) {
      const currentPath = window.location.pathname;
      // Check for return URL and redirect back
      const returnUrl = sessionStorage.getItem("returnUrl");
      if (returnUrl && returnUrl !== "/login" && returnUrl !== currentPath) {
        sessionStorage.removeItem("returnUrl");
        router.push(returnUrl);
      } else if (currentPath === "/login") {
        // Only redirect to dashboard if we're still on login page
        router.push("/dashboard");
      }
    }
  }, [isAuthenticated, router]);

  const onSubmit = async (data: LoginRequest) => {
    setIsLoading(true);
    setError("");

    try {
      const response = await axios.post("/auth/login", data);
      const { user, accessToken, refreshToken, workspace } = response.data.data;

      // Store tokens in localStorage for axios interceptor
      localStorage.setItem("accessToken", accessToken);
      localStorage.setItem("refreshToken", refreshToken);

      // Update auth store
      login(user, accessToken, refreshToken, workspace);

      // Initialize socket connection
      initializeSocket(accessToken);

      // Check for return URL and redirect back
      const returnUrl = sessionStorage.getItem("returnUrl");
      if (returnUrl && returnUrl !== "/login") {
        sessionStorage.removeItem("returnUrl");
        router.push(returnUrl);
      } else {
        router.push("/dashboard");
      }

      // Attendance prompt (non-blocking) once per day
      try {
        const today = new Date().toISOString().slice(0, 10);
        const alreadyChecked = typeof window !== "undefined" && localStorage.getItem("attendanceCheckedAt") === today;
        if (!alreadyChecked) {
          const wantsCheckIn = typeof window !== "undefined" && window.confirm("Do you want to check in attendance now?");
          if (wantsCheckIn) {
            let payload: { latitude?: number; longitude?: number; accuracy?: number; locationText?: string } = {};

            if ("geolocation" in navigator) {
              try {
                const position = await new Promise<GeolocationPosition>((resolve, reject) => {
                  navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 8000,
                    maximumAge: 0,
                  });
                });
                const { latitude, longitude, accuracy } = position.coords;
                payload = { latitude, longitude, accuracy };
              } catch {
                const note = typeof window !== "undefined" ? window.prompt("Add a location note (optional):") : "";
                if (note && note.trim()) payload.locationText = note.trim();
                addNotification({
                  type: "info",
                  title: "Attendance",
                  message: "Location not available; checking in without location.",
                  duration: 4000,
                });
              }
            } else {
              const note = typeof window !== "undefined" ? window.prompt("Add a location note (optional):") : "";
              if (note && note.trim()) payload.locationText = note.trim();
              addNotification({
                type: "info",
                title: "Attendance",
                message: "Geolocation unsupported; checking in without location.",
                duration: 4000,
              });
            }

            const res = await axios.post("/attendance/check-in", payload);
            const alreadyCheckedInToday = Boolean(res.data?.data?.alreadyCheckedInToday);
            addNotification({
              type: alreadyCheckedInToday ? "info" : "success",
              title: "Attendance",
              message: alreadyCheckedInToday ? "Already checked in today." : "Checked in successfully.",
              duration: 4000,
            });
            if (!alreadyCheckedInToday && typeof window !== "undefined") {
              localStorage.setItem("attendanceCheckedAt", today);
            }
          }
        }
      } catch (attErr: unknown) {
        const { message } = (await import("@/utils/apiError")).parseApiError(attErr);
        addNotification({
          type: "error",
          title: "Attendance",
          message: message || "Failed to check in attendance.",
          duration: 5000,
        });
      }

      router.push("/dashboard");
    } catch (err: unknown) {
      const { message, fieldErrors } = (await import("@/utils/apiError")).parseApiError(err);

      // Check if error is EMAIL_NOT_VERIFIED
      const isAxiosError = err && typeof err === 'object' && 'response' in err;
      const errorData = isAxiosError ? (err as { response?: { data?: { code?: string; email?: string } } }).response?.data : undefined;
      
      if (errorData?.code === "EMAIL_NOT_VERIFIED") {
        // Store email in sessionStorage for verify-email page
        if (errorData.email) {
          sessionStorage.setItem("verifyEmail", errorData.email);
        }
        
        addNotification({
          type: "info",
          title: "Email Verification Required",
          message: "A verification code has been sent to your email.",
          duration: 5000,
        });
        
        // Redirect to verify-email page
        router.push("/verify-email");
        return;
      }

      // Set any field level errors on the form
      if (fieldErrors) {
        Object.entries(fieldErrors).forEach(([field, msg]) => {
          try {
            setFieldError(field as keyof LoginRequest, { type: "server", message: msg });
          } catch {
            // ignore invalid field name
          }
        });
      }

      setError(message || "Login failed");
    } finally {
      setIsLoading(false);
    }
  };

  const resendVerification = async () => {
    try {
      setIsLoading(true);
      setError("");
      const email = (document.getElementById("email") as HTMLInputElement).value;
      await axios.post("/auth/send-verification", { email });
      setError("Verification code sent. Check your email.");
    } catch (err: unknown) {
      const { message } = (await import("@/utils/apiError")).parseApiError(err);
      setError(message || "Failed to send verification code");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center overflow-hidden cosmic-gradient w-full py-8 sm:py-12 lg:py-16">
      <Starfield />
      
      {/* Gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-b from-purple-900/20 via-transparent to-transparent pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-blue-900/10 via-transparent to-pink-900/10 pointer-events-none" />

      <div className="relative z-10 w-full max-w-md mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="glass-card rounded-3xl p-10 sm:p-12 lg:p-14 border border-purple-500/30 shadow-2xl backdrop-blur-xl"
        >
          {/* Header */}
          <div className="text-center mb-10 sm:mb-12">
            <motion.div
              className="inline-block mb-6"
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
            >
              <div className="relative">
                <Sparkles className="w-16 h-16 text-purple-400 mx-auto glow-purple" />
                <div className="absolute inset-0 bg-purple-500/20 rounded-full blur-xl -z-10" />
              </div>
            </motion.div>
            <h2 className="text-4xl sm:text-5xl font-bold text-gradient mb-3 leading-tight">
              Welcome Back
            </h2>
            <p className="text-base sm:text-lg text-gray-400 mt-2">
              Sign in to your NanoTask workspace
            </p>
          </div>

          <form className="space-y-8" onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-6">
              {/* Email Field */}
              <div className="space-y-2">
                <label
                  htmlFor="email"
                  className="block text-sm font-semibold text-gray-200 mb-3 tracking-wide"
                >
                  Email address
                </label>
                <div className="relative group">
                  <Mail className="absolute left-5 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 group-focus-within:text-purple-300 transition-colors z-10" />
                  <input
                    {...register("email", {
                      required: "Email is required",
                      pattern: {
                        value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                        message: "Invalid email address",
                      },
                    })}
                    id="email"
                    type="email"
                    autoComplete="email"
                    className="w-full pl-14 pr-5 py-4 bg-white/10 border-2 border-purple-500/30 rounded-2xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all duration-300 backdrop-blur-sm hover:bg-white/15 hover:border-purple-500/40 text-base"
                    placeholder="you@example.com"
                  />
                </div>
                {errors.email && (
                  <motion.p
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3 text-sm text-red-400 flex items-center gap-2 font-medium"
                  >
                    <span className="text-red-500">⚠</span>
                    {errors.email.message}
                  </motion.p>
                )}
              </div>

              {/* Password Field */}
              <div className="space-y-2">
                <label
                  htmlFor="password"
                  className="block text-sm font-semibold text-gray-200 mb-3 tracking-wide"
                >
                  Password
                </label>
                <div className="relative group">
                  <Lock className="absolute left-5 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 group-focus-within:text-purple-300 transition-colors z-10" />
                  <input
                    {...register("password", {
                      required: "Password is required",
                    })}
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    className="w-full pl-14 pr-5 py-4 bg-white/10 border-2 border-purple-500/30 rounded-2xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all duration-300 backdrop-blur-sm hover:bg-white/15 hover:border-purple-500/40 text-base"
                    placeholder="Enter your password"
                  />
                </div>
                {errors.password && (
                  <motion.p
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3 text-sm text-red-400 flex items-center gap-2 font-medium"
                  >
                    <span className="text-red-500">⚠</span>
                    {errors.password.message}
                  </motion.p>
                )}
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-red-500/20 border-2 border-red-500/40 rounded-2xl p-5 backdrop-blur-sm"
              >
                <p className="text-sm text-red-300 flex items-center gap-3 font-medium">
                  <span className="text-lg">⚠</span>
                  <span>{error}</span>
                </p>
                {error && error.toLowerCase().includes("email not verified") && (
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={resendVerification}
                      className="text-sm font-semibold text-purple-300 hover:text-purple-200"
                    >
                      Resend Code
                    </button>
                  </div>
                )}
              </motion.div>
            )}

            {/* Submit Button */}
            <motion.button
              type="submit"
              disabled={isLoading}
              whileHover={{ scale: isLoading ? 1 : 1.02, y: -2 }}
              whileTap={{ scale: isLoading ? 1 : 0.98 }}
              className="w-full flex items-center justify-center gap-3 py-5 px-8 bg-gradient-to-r from-purple-600 via-purple-500 to-blue-600 rounded-2xl text-white font-bold text-lg glow-purple hover:glow-blue transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-xl"
            >
              {isLoading ? (
                <div className="animate-spin rounded-full h-6 w-6 border-3 border-white border-t-transparent"></div>
              ) : (
                <>
                  <LogIn className="h-6 w-6" />
                  <span>Sign in</span>
                </>
              )}
            </motion.button>

            {/* Register Link */}
            <div className="text-center pt-6 border-t border-purple-500/20">
              <p className="text-sm sm:text-base text-gray-400">
                Need to create a new workspace?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-purple-400 hover:text-purple-300 transition-colors underline decoration-purple-500/50 hover:decoration-purple-400"
                >
                  Create workspace
                </Link>
              </p>
            </div>
          </form>
        </motion.div>

        {/* Background decorations */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10">
          <motion.div
            className="absolute top-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl"
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.3, 0.5, 0.3],
            }}
            transition={{
              duration: 8,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
          <motion.div
            className="absolute bottom-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"
            animate={{
              scale: [1.2, 1, 1.2],
              opacity: [0.5, 0.3, 0.5],
            }}
            transition={{
              duration: 10,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: 1,
            }}
          />
        </div>
      </div>
    </div>
  );
}
