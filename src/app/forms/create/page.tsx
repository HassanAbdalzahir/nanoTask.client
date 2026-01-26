"use client";
import { useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { useRouter } from "next/navigation";

const ANSWER_TYPES = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "attachment", label: "Attachment" },
  { value: "link", label: "Link" },
];

interface Question {
  label: string;
  type: string;
}

export default function FormCreatePage() {
  const { user, accessToken } = useAuthStore();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setAttachments(Array.from(e.target.files));
    }
  };

  const handleAddQuestion = () => {
    setQuestions([...questions, { label: "", type: "text" }]);
  };

  const handleRemoveQuestion = (idx: number) => {
    setQuestions(questions.filter((_, i) => i !== idx));
  };

  const handleQuestionChange = (idx: number, field: keyof Question, value: string) => {
    setQuestions(
      questions.map((q, i) => (i === idx ? { ...q, [field]: value } : q))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user) {
      setError("You must be logged in to create a form");
      return;
    }
    
    setSubmitting(true);
    setError(null);
    setSuccess(false);
    try {
      // Prepare form data
      const formData = new FormData();
      formData.append("title", title);
      formData.append("description", description);
      formData.append("questions", JSON.stringify(questions));
      // Attach files if any
      attachments.forEach((file) => {
        formData.append("attachments", file);
      });
      // Add workspaceId and createdById from authenticated user
      // User ID can be _id (frontend) or id (backend) - try both
      const userId = user?._id || user?.id;
      const workspaceId = user?.workspaceId;
      
      if (!userId) {
        console.error("User ID missing:", { user, has_id: !!user?._id, has_id_field: !!user?.id });
        throw new Error("User ID is missing. Please log out and log back in.");
      }
      
      if (!workspaceId) {
        console.error("Workspace ID missing:", { user, workspaceId: user?.workspaceId });
        throw new Error("Workspace ID is missing. Please log out and log back in.");
      }
      
      formData.append("workspaceId", workspaceId);
      formData.append("createdById", userId);
      
      // Get CSRF token from cookies
      const csrfToken = document.cookie
        .split('; ')
        .find(row => row.startsWith('csrf-token='))
        ?.split('=')[1];
      
      // Prepare headers
      const headers: Record<string, string> = {};
      if (accessToken) {
        headers['Authorization'] = `Bearer ${accessToken}`;
      }
      if (csrfToken) {
        headers['X-CSRF-Token'] = csrfToken;
      }
      
      // Send through Next.js API route which will proxy to backend with proper auth
      const res = await fetch("/api/forms", {
        method: "POST",
        credentials: "include", // Important for cookies
        headers,
        body: formData, // Don't set Content-Type for FormData, browser will set it with boundary
      });
      
      if (!res.ok) {
        let data;
        try {
          data = await res.json();
        } catch {
          data = { error: await res.text() };
        }
        throw new Error(data.error || data.message || "Failed to create form");
      }
      
      await res.json();
      setSuccess(true);
      setTitle("");
      setDescription("");
      setQuestions([]);
      setAttachments([]);
      
      // Redirect to forms page after a short delay
      setTimeout(() => {
        router.push("/forms");
      }, 1500);
    } catch (err: unknown) {
      console.error("Error creating form:", err);
      setError(err instanceof Error ? err.message : "Failed to create form");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6 text-gray-900 dark:text-white">Create New Form</h1>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Title</label>
          <input
            type="text"
            className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
            placeholder="Enter form title"
            value={title}
            onChange={e => setTitle(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Description</label>
          <textarea
            className="w-full px-4 py-3 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all resize-y min-h-[100px]"
            placeholder="Enter form description (optional)"
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Attachments</label>
          <input 
            type="file" 
            multiple 
            onChange={handleFileChange}
            className="w-full p-2 rounded-lg bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 text-gray-900 dark:text-white file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-purple-600 dark:file:bg-purple-600 file:text-white hover:file:bg-purple-700 dark:hover:file:bg-purple-700"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Questions</label>
          {questions.length === 0 && <div className="text-gray-600 dark:text-gray-400 mb-2 p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">No questions added.</div>}
          {questions.map((q, idx) => (
            <div key={idx} className="flex gap-2 mb-3 items-center p-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-200 dark:border-gray-700">
              <input
                type="text"
                className="flex-1 px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
                placeholder={`Question ${idx + 1}`}
                value={q.label}
                onChange={e => handleQuestionChange(idx, "label", e.target.value)}
                required
              />
              <select
                className="px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
                value={q.type}
                onChange={e => handleQuestionChange(idx, "type", e.target.value)}
              >
                {ANSWER_TYPES.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <button
                type="button"
                className="text-red-600 dark:text-red-400 px-3 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-bold"
                onClick={() => handleRemoveQuestion(idx)}
                aria-label="Remove question"
              >
                &times;
              </button>
            </div>
          ))}
          <button
            type="button"
            className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg font-medium transition-colors shadow-md hover:shadow-lg"
            onClick={handleAddQuestion}
          >
            Add Question
          </button>
        </div>
        <div className="flex gap-3 pt-4">
          <button
            type="submit"
            className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-6 py-3 rounded-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl"
            disabled={submitting}
          >
            {submitting ? "Creating..." : "Create Form"}
          </button>
        </div>
        {error && <div className="p-4 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-600 text-red-700 dark:text-red-400 rounded-lg">{error}</div>}
        {success && <div className="p-4 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-600 text-green-700 dark:text-green-400 rounded-lg">Form created successfully!</div>}
      </form>
    </div>
  );
}
