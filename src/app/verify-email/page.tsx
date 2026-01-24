"use client";

import { useEffect, useState, Suspense } from "react";
import { useForm } from "react-hook-form";
import { useSearchParams, useRouter } from "next/navigation";
import axios from "@/lib/axios";
import { parseApiError } from "@/utils/apiError";
import { useAuthStore } from "@/store/authStore";
import { initializeSocket } from "@/lib/socket";

type FormValues = {
  email: string;
  code: string;
};

function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { register, handleSubmit, setValue, getValues, formState: { errors } } = useForm<FormValues>();

  useEffect(() => {
    // Try to get email from URL params first, then from sessionStorage (from login redirect)
    const emailFromUrl = searchParams.get("email");
    const emailFromSession = typeof window !== "undefined" ? sessionStorage.getItem("verifyEmail") : null;
    const email = emailFromUrl || emailFromSession;
    
    if (email) {
      setValue("email", email);
      // Clear sessionStorage after using it
      if (emailFromSession && typeof window !== "undefined") {
        sessionStorage.removeItem("verifyEmail");
      }
    }
  }, [searchParams, setValue]);

  const { login } = useAuthStore();

  const onVerify = async (data: FormValues) => {
    setIsLoading(true);
    setError(null);
    setMessage(null);

    // Ensure email is set if it's missing
    if (!data.email) {
      const emailFromUrl = searchParams.get("email");
      const emailFromSession = typeof window !== "undefined" ? sessionStorage.getItem("verifyEmail") : null;
      data.email = emailFromUrl || emailFromSession || "";
    }

    if (!data.email || !data.code) {
      setError("Email and verification code are required");
      setIsLoading(false);
      return;
    }

    console.log("Submitting verification:", { email: data.email, codeLength: data.code.length });

    try {
      const res = await axios.post("/auth/verify-email", data);
      setMessage(res.data.message || "Email verified successfully");

      const accessToken = res.data.data?.accessToken;
      const refreshToken = res.data.data?.refreshToken;
      const user = res.data.data?.user;

      if (accessToken && user) {
        // Persist tokens and update auth store
        localStorage.setItem("accessToken", accessToken);
        if (refreshToken) localStorage.setItem("refreshToken", refreshToken);
        login(user, accessToken, refreshToken || "", undefined);
        initializeSocket(accessToken);
        setTimeout(() => router.push("/dashboard"), 700);
        return;
      }

      // Redirect to login if no tokens returned
      setTimeout(() => router.push("/login"), 1200);
    } catch (err: unknown) {
      const { message: m } = parseApiError(err);
      setError(m || "Verification failed");
    } finally {
      setIsLoading(false);
    }
  };

  const onResend = async () => {
    setIsLoading(true);
    setError(null);
    setMessage(null);
    try {
      // Get email from form, URL params, or sessionStorage
      let email = getValues("email");
      if (!email) {
        const emailFromUrl = searchParams.get("email");
        const emailFromSession = typeof window !== "undefined" ? sessionStorage.getItem("verifyEmail") : null;
        email = emailFromUrl || emailFromSession || "";
      }
      
      // Fallback to getting from hidden input
      if (!email) {
        const emailInput = document.getElementById("email") as HTMLInputElement;
        email = emailInput?.value || "";
      }

      if (!email) {
        setError("Email is required. Please refresh the page.");
        setIsLoading(false);
        return;
      }

      const res = await axios.post("/auth/send-verification", { email });
      setMessage(res.data.message || "Verification code sent");
    } catch (err: unknown) {
      const { message: m } = parseApiError(err);
      setError(m || "Failed to send code");
    } finally {
      setIsLoading(false);
    }
  };

  const onSkip = async () => {
    setIsLoading(true);
    setError(null);
    setMessage(null);
    try {
      // Get email from form, URL params, or sessionStorage
      let email = getValues("email");
      if (!email) {
        const emailFromUrl = searchParams.get("email");
        const emailFromSession = typeof window !== "undefined" ? sessionStorage.getItem("verifyEmail") : null;
        email = emailFromUrl || emailFromSession || "";
      }
      
      // Fallback to getting from hidden input
      if (!email) {
        const emailInput = document.getElementById("email") as HTMLInputElement;
        email = emailInput?.value || "";
      }

      if (!email) {
        setError("Email is required. Please refresh the page.");
        setIsLoading(false);
        return;
      }

      console.log("Skipping verification for email:", email);

      const res = await axios.post("/auth/skip-verification", { email });
      setMessage(res.data.message || "Verification skipped for 15 days");

      const accessToken = res.data.data?.accessToken;
      const refreshToken = res.data.data?.refreshToken;
      const user = res.data.data?.user;

      if (accessToken && user) {
        localStorage.setItem("accessToken", accessToken);
        if (refreshToken) localStorage.setItem("refreshToken", refreshToken);
        login(user, accessToken, refreshToken || "", undefined);
        initializeSocket(accessToken);
        setTimeout(() => router.push("/dashboard"), 700);
        return;
      }

      setTimeout(() => router.push("/login"), 1200);
    } catch (err: unknown) {
      const { message: m } = parseApiError(err);
      setError(m || "Failed to skip verification");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <h2 className="mt-6 text-center text-3xl font-extrabold text-white">Verify your email</h2>
          <p className="mt-2 text-center text-sm text-gray-400">Enter the code sent to your email</p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit(onVerify, (errors) => {
          console.error("Form validation errors:", errors);
          if (errors.email) {
            setError("Email is required. Please refresh the page or enter your email.");
          }
          if (errors.code) {
            setError("Verification code is required.");
          }
        })}>
          <input id="email" type="hidden" {...register("email", { required: "Email is required" })} />

          <div className="rounded-md shadow-sm -space-y-px">
            <div>
              <label htmlFor="code" className="sr-only">Code</label>
              <input
                {...register("code", { 
                  required: "Verification code is required",
                  minLength: { value: 4, message: "Code must be at least 4 characters" }
                })}
                id="code"
                name="code"
                type="text"
                autoComplete="one-time-code"
                className="appearance-none rounded-none relative block w-full px-3 py-3 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-t-md focus:outline-none focus:ring-indigo-500 focus:border-indigo-500 focus:z-10 sm:text-sm"
                placeholder="Verification code"
              />
              {errors.code && <p className="text-xs text-red-400 mt-1">{errors.code.message}</p>}
            </div>
          </div>

          {message && <p className="text-sm text-green-400">{message}</p>}
          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={onResend}
                disabled={isLoading}
                className="group relative w-1/2 flex justify-center py-2 px-4 mr-2 border border-transparent text-sm font-medium rounded-md text-white bg-gray-600 hover:bg-gray-500 disabled:opacity-50"
              >
                Resend Code
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className="group relative w-1/2 flex justify-center py-2 px-4 ml-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50"
              >
                Verify
              </button>
            </div>
            <button
              type="button"
              onClick={onSkip}
              disabled={isLoading}
              className="w-full flex justify-center py-2 px-4 border border-yellow-600 text-sm font-medium rounded-md text-yellow-400 bg-yellow-900/20 hover:bg-yellow-900/40 disabled:opacity-50"
            >
              Skip Verification (15 days)
            </button>
            <p className="text-xs text-center text-gray-400">
              You can skip email verification for 15 days. After that, you&apos;ll need to verify your email.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    }>
      <VerifyEmailForm />
    </Suspense>
  );
}
