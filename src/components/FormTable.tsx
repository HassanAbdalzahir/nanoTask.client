"use client";

import { motion } from "framer-motion";
import { format } from "date-fns";
import { FileText, Calendar, MessageSquare, Edit, ChevronRight } from "lucide-react";
import Link from "next/link";

interface Form {
  id: string;
  title: string;
  description?: string;
  createdAt: string;
  questions?: Array<{ label?: string; question?: string; type?: string }>;
  responder?: {
    id: string;
    name?: string;
    email?: string;
  };
  respondedAt?: string;
}

interface FormTableProps {
  forms: Form[];
  onFormClick?: (formId: string) => void;
  tab?: "templates" | "received" | "submitted-subtree";
}

export default function FormTable({
  forms,
  onFormClick,
  tab = "templates",
}: FormTableProps) {
  if (forms.length === 0) {
    return (
      <div className="glass-card rounded-2xl border border-purple-500/20 p-12 text-center">
        <FileText className="h-16 w-16 text-gray-600 mx-auto mb-4 opacity-50" />
        <p className="text-gray-500 dark:text-gray-400">No forms found</p>
      </div>
    );
  }

  return (
    <div className="glass-card rounded-2xl border border-purple-500/20 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 dark:border-purple-500/20 bg-gray-50 dark:bg-white/5">
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Form
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Questions
              </th>
              {tab === "submitted-subtree" && (
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  Responder
                </th>
              )}
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Created
              </th>
              {tab === "submitted-subtree" && (
                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                  Submitted
                </th>
              )}
              <th className="px-6 py-4 text-right text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-purple-500/10">
            {forms.map((form, index) => {
              const questionCount = form.questions?.length || 0;
              let createdDate = "Invalid Date";
              try {
                if (form.createdAt) {
                  const date = new Date(form.createdAt);
                  if (!isNaN(date.getTime())) {
                    createdDate = format(date, "MMM dd, yyyy");
                  }
                }
              } catch (e) {
                console.warn("Error parsing date:", form.createdAt, e);
              }

              let submittedDate = "";
              try {
                if (form.respondedAt) {
                  const date = new Date(form.respondedAt);
                  if (!isNaN(date.getTime())) {
                    submittedDate = format(date, "MMM dd, yyyy");
                  }
                }
              } catch (e) {
                console.warn("Error parsing submitted date:", form.respondedAt, e);
              }

              return (
                <motion.tr
                  key={form.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="hover:bg-purple-500/5 dark:hover:bg-purple-500/10 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-start gap-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white group-hover:text-purple-400 transition-colors line-clamp-2">
                          {form.title || "Untitled Form"}
                        </h3>
                        {form.description && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-2">
                            {form.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-purple-400 flex-shrink-0" />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {questionCount} {questionCount === 1 ? "question" : "questions"}
                      </span>
                    </div>
                  </td>
                  {tab === "submitted-subtree" && (
                    <td className="px-6 py-4">
                      {form.responder ? (
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          {form.responder.name || form.responder.email || "Unknown"}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-purple-400 flex-shrink-0" />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {createdDate}
                      </span>
                    </div>
                  </td>
                  {tab === "submitted-subtree" && (
                    <td className="px-6 py-4">
                      {submittedDate ? (
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          {submittedDate}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400 dark:text-gray-500">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-2">
                      {tab === "templates" && (
                        <Link
                          href={`/forms/create?id=${form.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg glass-card border border-purple-500/30 text-purple-400 hover:border-purple-500/50 hover:text-purple-300 transition-colors"
                          title="Edit form template"
                        >
                          <Edit className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                      )}
                      <button
                        onClick={() => onFormClick?.(form.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-700 hover:to-blue-700 transition-all"
                      >
                        {tab === "templates" ? "View" : "Open"}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
