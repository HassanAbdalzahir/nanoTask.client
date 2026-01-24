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
    <div className="max-w-2xl mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">Create New Form</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="text"
          className="w-full border p-2 rounded"
          placeholder="Title"
          value={title}
          onChange={e => setTitle(e.target.value)}
          required
        />
        <textarea
          className="w-full border p-2 rounded"
          placeholder="Description"
          value={description}
          onChange={e => setDescription(e.target.value)}
        />
        <div>
          <label className="block mb-1">Attachments</label>
          <input type="file" multiple onChange={handleFileChange} />
        </div>
        <div>
          <label className="block font-semibold mb-2">Questions</label>
          {questions.length === 0 && <div className="text-gray-400 mb-2">No questions added.</div>}
          {questions.map((q, idx) => (
            <div key={idx} className="flex gap-2 mb-2 items-center">
              <input
                type="text"
                className="border p-2 rounded flex-1"
                placeholder={`Question ${idx + 1}`}
                value={q.label}
                onChange={e => handleQuestionChange(idx, "label", e.target.value)}
                required
              />
              <select
                className="border p-2 rounded"
                value={q.type}
                onChange={e => handleQuestionChange(idx, "type", e.target.value)}
              >
                {ANSWER_TYPES.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <button
                type="button"
                className="text-red-500 px-2 py-1 rounded hover:bg-red-100"
                onClick={() => handleRemoveQuestion(idx)}
                aria-label="Remove question"
              >
                &times;
              </button>
            </div>
          ))}
          <button
            type="button"
            className="bg-purple-600 text-white px-3 py-1 rounded mt-2"
            onClick={handleAddQuestion}
          >
            Add Question
          </button>
        </div>
        <button
          type="submit"
          className="bg-blue-600 text-white px-4 py-2 rounded disabled:opacity-50"
          disabled={submitting}
        >
          {submitting ? "Creating..." : "Create Form"}
        </button>
        {error && <div className="text-red-600">{error}</div>}
        {success && <div className="text-green-600">Form created successfully!</div>}
      </form>
    </div>
  );
}
