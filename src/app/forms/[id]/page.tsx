"use client";
import { useEffect, useState } from "react";
import { authenticatedFetch } from "@/utils/authenticatedFetch";

interface Question {
  label?: string;
  question?: string;
  type?: string;
}

interface Form {
  id: string;
  title: string;
  description?: string;
  questions?: Question[];
  createdAt: string;
}

export default function FormDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [form, setForm] = useState<Form | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchForm() {
      const { id } = await params;
      setLoading(true);
      setError(null);
      try {
        const res = await authenticatedFetch(`/api/forms/${id}`);
        if (!res.ok) throw new Error("Failed to fetch form");
        const data = await res.json();
        setForm(data);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Error loading form");
      } finally {
        setLoading(false);
      }
    }
    fetchForm();
  }, [params]);

  if (loading) return <div className="p-8">Loading...</div>;
  if (error) return <div className="p-8 text-red-600">{error}</div>;
  if (!form) return <div className="p-8">Form not found.</div>;

  return (
    <div className="max-w-2xl mx-auto p-8">
      <h1 className="text-2xl font-bold mb-2">{form.title}</h1>
      {form.description && <div className="mb-4 text-gray-400">{form.description}</div>}
      <div className="mb-6 text-xs text-gray-500">Created: {new Date(form.createdAt).toLocaleString()}</div>
      <h2 className="font-semibold mb-2">Questions</h2>
      {form.questions && form.questions.length > 0 ? (
        <ul className="space-y-2 mb-8">
          {form.questions.map((q, i) => (
            <li key={i} className="border rounded p-3 bg-cosmic-dark/40">
              <div className="font-medium">{q.label || q.question || `Question ${i + 1}`}</div>
              {q.type && <div className="text-xs text-gray-500">Type: {q.type}</div>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-gray-400 mb-8">No questions found.</div>
      )}
      {/* TODO: Add send form button here */}
    </div>
  );
}
