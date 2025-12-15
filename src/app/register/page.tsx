"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Mail, Lock, User, Crown, Building, Sparkles } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { RegisterRequest } from "@/types/user";
import { initializeSocket } from "@/lib/socket";
import axios from "@/lib/axios";
import Link from "next/link";
import Starfield from "@/components/shared/Starfield";

export default function RegisterPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const { login, isAuthenticated } = useAuthStore();
  const router = useRouter();

  const {
    register,
    setError: setFieldError,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterRequest>();

  useEffect(() => {
    if (isAuthenticated) {
      router.push("/dashboard");
    }
  }, [isAuthenticated, router]);

  const onSubmit = async (data: RegisterRequest) => {
    setIsLoading(true);
    setError("");

    try {
      // Force the role to be CEO for the first registration
      const registrationData = {
        ...data,
        role: "CEO" as const,
        workspaceName: data.workspaceName || `${data.name}'s Workspace`,
        workspaceDescription:
          data.workspaceDescription || `Workspace created by ${data.name}`,
      };

      const response = await axios.post("/auth/register", registrationData);
      const { user, accessToken, refreshToken, workspace } = response.data.data;

      // If backend returns tokens (old behavior), log in; otherwise prompt verification
      if (accessToken) {
        localStorage.setItem("accessToken", accessToken);
        localStorage.setItem("refreshToken", refreshToken);
        login(user, accessToken, refreshToken, workspace);
        initializeSocket(accessToken);
        router.push("/dashboard");
      } else {
        // Redirect to verification page
        router.push(`/verify-email?email=${encodeURIComponent(user.email)}`);
      }
    } catch (err: unknown) {
      const { message, fieldErrors } = (await import("@/utils/apiError")).parseApiError(err);

      if (fieldErrors) {
        Object.entries(fieldErrors).forEach(([field, msg]) => {
          try {
            setFieldError(field as keyof RegisterRequest, { type: "server", message: msg });
          } catch {
            // ignore invalid field name
          }
        });
      }

      setError(message || "Registration failed");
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

      <div className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 lg:px-8">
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
              Create Your Workspace
            </h2>
            <p className="text-base sm:text-lg text-gray-400 mt-2">
              Set up your workspace and CEO account
            </p>
          </div>

          <form className="space-y-8" onSubmit={handleSubmit(onSubmit)}>
            <div className="space-y-6">
              {/* Workspace Name */}
              <div className="space-y-2">
                <label
                  htmlFor="workspaceName"
                  className="block text-sm font-semibold text-gray-200 mb-3 tracking-wide"
                >
                  Workspace Name
                </label>
                <div className="relative group">
                  <Building className="absolute left-5 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 group-focus-within:text-purple-300 transition-colors z-10" />
                  <input
                    {...register("workspaceName", {
                      required: "Workspace name is required",
                    })}
                    id="workspaceName"
                    type="text"
                    className="w-full pl-14 pr-5 py-4 bg-white/10 border-2 border-purple-500/30 rounded-2xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all duration-300 backdrop-blur-sm hover:bg-white/15 hover:border-purple-500/40 text-base"
                    placeholder="My Awesome Workspace"
                  />
                </div>
                {errors.workspaceName && (
                  <motion.p
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3 text-sm text-red-400 flex items-center gap-2 font-medium"
                  >
                    <span className="text-red-500">⚠</span>
                    {errors.workspaceName.message}
                  </motion.p>
                )}
              </div>

              {/* Workspace Description */}
              <div className="space-y-2">
                <label
                  htmlFor="workspaceDescription"
                  className="block text-sm font-semibold text-gray-200 mb-3 tracking-wide"
                >
                  Workspace Description <span className="text-gray-500 font-normal">(Optional)</span>
                </label>
                <textarea
                  {...register("workspaceDescription")}
                  id="workspaceDescription"
                  rows={3}
                  className="w-full px-5 py-4 bg-white/10 border-2 border-purple-500/30 rounded-2xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all duration-300 backdrop-blur-sm hover:bg-white/15 hover:border-purple-500/40 resize-none text-base"
                  placeholder="Describe your workspace..."
                />
              </div>

              {/* Divider */}
              <div className="border-t-2 border-purple-500/20 pt-8 mt-8">
                <div className="flex items-center gap-3 mb-6">
                  <Crown className="h-6 w-6 text-purple-400" />
                  <h3 className="text-xl font-bold text-white">
                    CEO Account
                  </h3>
                </div>
              </div>

              {/* Full Name */}
              <div className="space-y-2">
                <label
                  htmlFor="name"
                  className="block text-sm font-semibold text-gray-200 mb-3 tracking-wide"
                >
                  Full Name
                </label>
                <div className="relative group">
                  <User className="absolute left-5 top-1/2 transform -translate-y-1/2 h-5 w-5 text-purple-400 group-focus-within:text-purple-300 transition-colors z-10" />
                  <input
                    {...register("name", { required: "Name is required" })}
                    id="name"
                    type="text"
                    autoComplete="name"
                    className="w-full pl-14 pr-5 py-4 bg-white/10 border-2 border-purple-500/30 rounded-2xl text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all duration-300 backdrop-blur-sm hover:bg-white/15 hover:border-purple-500/40 text-base"
                    placeholder="John Doe"
                  />
                </div>
                {errors.name && (
                  <motion.p
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3 text-sm text-red-400 flex items-center gap-2 font-medium"
                  >
                    <span className="text-red-500">⚠</span>
                    {errors.name.message}
                  </motion.p>
                )}
              </div>

              {/* Email */}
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

              {/* Password */}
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
                      minLength: {
                        value: 6,
                        message: "Password must be at least 6 characters",
                      },
                    })}
                    id="password"
                    type="password"
                    autoComplete="new-password"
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

              {/* CEO Role Info */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-purple-500/20 border-2 border-purple-500/40 rounded-2xl p-6 backdrop-blur-sm"
              >
                <div className="flex items-center gap-3 mb-3">
                  <Crown className="h-5 w-5 text-purple-400" />
                  <span className="text-base font-bold text-purple-300">
                    CEO Role
                  </span>
                </div>
                <p className="text-sm text-purple-200/90 leading-relaxed">
                  This account will be created as the CEO with full workspace access and management capabilities.
                </p>
              </motion.div>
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
                  <Building className="h-6 w-6" />
                  <span>Create Workspace & CEO Account</span>
                </>
              )}
            </motion.button>

            {/* Login Link */}
            <div className="text-center pt-6 border-t border-purple-500/20">
              <p className="text-sm sm:text-base text-gray-400">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-purple-400 hover:text-purple-300 transition-colors underline decoration-purple-500/50 hover:decoration-purple-400"
                >
                  Sign in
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
          <motion.div
            className="absolute top-1/2 left-1/2 w-64 h-64 bg-pink-500/10 rounded-full blur-3xl"
            animate={{
              scale: [1, 1.3, 1],
              opacity: [0.2, 0.4, 0.2],
            }}
            transition={{
              duration: 12,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: 2,
            }}
          />
        </div>
      </div>
    </div>
  );
}
