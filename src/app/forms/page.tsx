
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@/types/user";
import { AnimatePresence, motion } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";

interface Question {
  label?: string;
  question?: string;
  type?: string;
}

interface FormApi {
  id: string;
  title: string;
  description?: string;
  createdAt: string;
  createdById?: string;
  createdBy?: {
    id?: string;
    _id?: string;
  };
  recipientId?: string;
  sent?: boolean;
  sentAt?: string | Date;
  responseId?: string;
  respondedAt?: string | Date;
}

interface ReceivedForm {
  form: FormApi;
  recipientId: string;
  sent: boolean;
  sentAt: string;
}

interface ResponseItem {
  answer?: string;
  questionIndex?: number;
  question?: string;
  fileUrls?: string[];
}

interface FormDetail {
  id: string;
  title: string;
  description?: string;
  questions?: Question[];
  createdAt: string;
  submittedResponse?: unknown[];
  respondedAt?: string;
  responseId?: string;
  responder?: {
    id: string;
    name?: string;
    email?: string;
  };
  createdBy?: {
    id: string;
    name?: string;
    email?: string;
  };
}

export default function FormsIndexPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [forms, setForms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedFormId, setSelectedFormId] = useState<string | null>(null);
  const [formDetail, setFormDetail] = useState<FormDetail | null>(null);
  const [formDetailLoading, setFormDetailLoading] = useState(false);
  const [formDetailError, setFormDetailError] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [scheduleType, setScheduleType] = useState<'one-time' | 'scheduled'>("one-time");

  const { user, accessToken } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const isManager = !!user && (user.role === 'Manager' || user.role === 'CEO');
  const [tab, setTab] = useState<'templates' | 'received' | 'submitted-subtree'>(isManager ? 'templates' : 'received');
  const [receivedCount, setReceivedCount] = useState(0);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [submissions, setSubmissions] = useState<any[]>([]);
  const apiBase = '/api/forms';
  const [answers, setAnswers] = useState<(string | number | File | null)[]>([]);
  const [attachmentFiles, setAttachmentFiles] = useState<File[][]>([]); // For storing files per question
  const [submissionsVisible, setSubmissionsVisible] = useState(false);
  const [formViewContext, setFormViewContext] = useState<'templates' | 'received' | 'submitted-subtree' | 'submitted'>('templates');

  // Determine if user should see answer inputs (recipient view) vs manager controls (creator view)
  const isRecipientView = formViewContext === 'received';
  const isCreatorView = formViewContext === 'templates';
  
  // Debug logging
  console.log('Form view context:', formViewContext, 'isRecipientView:', isRecipientView, 'isCreatorView:', isCreatorView);

  // Fetch received count separately
  useEffect(() => {
    const fetchReceivedCount = async () => {
      if (!user) return;
      try {
        const headers: Record<string, string> = {};
        if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
        
        const csrfToken = document.cookie
          .split('; ')
          .find(row => row.startsWith('csrf-token='))
          ?.split('=')[1];
        if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
        
        const res = await fetch(`${apiBase}/for-user`, { credentials: 'include', headers });
        if (res.ok) {
          const data = await res.json();
          const formsData = data.success ? data.data : data;
          setReceivedCount(Array.isArray(formsData) ? formsData.length : 0);
        }
      } catch (err) {
        console.error('Error fetching received count:', err);
      }
    };
    fetchReceivedCount();
  }, [user, accessToken]);

  useEffect(() => {
    const fetchForms = async () => {
      setLoading(true);
      setError(null);
      try {
        let res;
        const headers: Record<string, string> = {};
        if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
        
        // Get CSRF token from cookie
        const csrfToken = document.cookie
          .split('; ')
          .find(row => row.startsWith('csrf-token='))
          ?.split('=')[1];
        if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
        
        if (tab === 'templates' && isManager) {
          // Templates: Forms created by the current user
          res = await fetch(`${apiBase}/for-manager`, { credentials: 'include', headers });
        } else if (tab === 'received' && user) {
          // Received: Forms sent to the user
          res = await fetch(`${apiBase}/for-user`, { credentials: 'include', headers });
        } else if (tab === 'submitted-subtree' && isManager) {
          // Submitted Subtree: Forms submitted by employees in manager's subtree
          res = await fetch(`${apiBase}/submitted-subtree`, { credentials: 'include', headers });
        } else if (tab === 'templates' && !isManager) {
          // For non-managers, show empty or redirect
          setForms([]);
          setLoading(false);
          return;
        } else {
          res = await fetch(`${apiBase}`, { credentials: 'include', headers });
        }
        
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ error: 'Failed to fetch forms' }));
          throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
        }
        
        const data = await res.json();
        console.log(`📥 Raw response for tab "${tab}":`, data);
        // Handle both old and new response formats
        let formsData = data.success ? data.data : data;
        console.log(`📦 Extracted formsData:`, Array.isArray(formsData) ? `${formsData.length} items` : 'Not an array', formsData);
        
        // Normalize data structure for different tabs
        if (Array.isArray(formsData)) {
          // Filter templates to only show forms created by current user
          if (tab === 'templates' && isManager) {
            // User ID can be _id (frontend) or id (backend) - try both
            const userId = user?._id || user?.id;
            console.log('🔍 Filtering templates:', {
              userId,
              userObject: user,
              formsBeforeFilter: formsData.length,
              sampleForm: formsData[0],
              sampleFormCreatedBy: formsData[0]?.createdBy,
              sampleFormCreatedById: formsData[0]?.createdById
            });
            
            if (!userId) {
              console.error('❌ No user ID found! Cannot filter templates.');
            } else {
              formsData = formsData.filter((form: unknown) => {
                const f = form as FormApi;
                // Form can have createdById directly or via createdBy relation
                const formCreatorId = f.createdById || f.createdBy?.id || f.createdBy?._id;
                const matches = formCreatorId === userId;
                
                if (!matches) {
                  console.log('❌ Form filtered out:', {
                    formId: f.id,
                    formTitle: f.title,
                    formCreatorId,
                    userId,
                    createdBy: f.createdBy,
                    createdById: f.createdById
                  });
                } else {
                  console.log('✅ Form included:', f.title);
                }
                
                return matches;
              });
            }
            
            console.log('📊 Forms after filter:', formsData.length);
          }
          
          if (tab === 'received') {
            // For /for-user, data is nested: { form: {...}, recipientId: ..., ... }
            // Extract the form object and merge with recipient info
            formsData = formsData
              .map((item: unknown) => {
                const i = item as ReceivedForm;
                if (i.form) {
                  return {
                    ...i.form,
                    recipientId: i.recipientId,
                    sent: i.sent,
                    sentAt: i.sentAt,
                  };
                }
                return i;
              })
              .filter((form: unknown) => {
                const f = form as FormApi;
                return f && f.id;
              });
          } else if (tab === 'submitted-subtree') {
            // For submitted-subtree, data structure: { form: {...}, response: {...}, responder: {...}, ... }
            console.log('🔍 Processing submitted-subtree data:', {
              itemsCount: formsData.length,
              sampleItem: formsData[0],
              sampleItemKeys: formsData[0] ? Object.keys(formsData[0]) : []
            });
            
            formsData = formsData
              .map((item: unknown) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const i = item as any;
                // Check if data is nested with form property
                if (i.form) {
                  const normalized = {
                    ...i.form,
                    responseId: i.responseId,
                    respondedAt: i.respondedAt,
                    submittedResponse: i.response,
                    responder: i.responder,
                    createdBy: i.createdBy || i.form.createdBy,
                  };
                  console.log('✅ Normalized nested item:', {
                    formId: normalized.id,
                    formTitle: normalized.title,
                    hasResponse: !!normalized.submittedResponse,
                    responder: normalized.responder
                  });
                  return normalized;
                }
                // If already flat structure (response at top level)
                if (i.responseId || i.response) {
                  const normalized = {
                    ...i,
                    submittedResponse: i.response || i.submittedResponse,
                  };
                  console.log('✅ Normalized flat item:', {
                    formId: normalized.id,
                    formTitle: normalized.title,
                    hasResponse: !!normalized.submittedResponse
                  });
                  return normalized;
                }
                // If it's already a form object
                if (i.id && i.title) {
                  console.log('✅ Item is already a form:', i.title);
                  return i;
                }
                console.warn('⚠️ Unknown item structure:', i);
                return i;
              })
              .filter((form: unknown) => {
                const f = form as FormApi;
                const hasId = f && f.id;
                if (!hasId) {
                  console.warn('❌ Filtered out invalid form:', f);
                }
                return hasId;
              });
            
            console.log('📊 After normalization:', formsData.length, 'forms');
          }
          // For 'templates' tab, data is already flat
          // Also filter invalid forms
          if (tab === 'templates') {
            formsData = formsData.filter((form: unknown) => {
              const f = form as FormApi;
              return f && f.id;
            });
          }
        }
        
        console.log('✅ Final normalized forms data:', {
          tab,
          count: Array.isArray(formsData) ? formsData.length : 0,
          forms: formsData
        });
        setForms(Array.isArray(formsData) ? formsData : []);
      } catch (err: unknown) {
        console.error('Error fetching forms:', err);
        setError(err instanceof Error ? err.message : 'Error loading forms');
      } finally {
        setLoading(false);
      }
    };
    fetchForms();
    
    // Listen for refresh events (triggered after form submission)
    const handleRefresh = () => {
      fetchForms();
    };
    window.addEventListener('forms-refresh', handleRefresh);
    
    return () => {
      window.removeEventListener('forms-refresh', handleRefresh);
    };
  }, [tab, user, accessToken, isManager]);

  const openFormDetail = async (id: string) => {
    if (!id) {
      console.error('openFormDetail: No form ID provided');
      setFormDetailError('No form ID provided');
      return;
    }
    
    console.log('openFormDetail: Opening form with ID:', id, 'from tab:', tab);
    // Set the context based on which tab we're viewing from
    setFormViewContext(tab);
    setSelectedFormId(id);
    setFormDetail(null);
    setFormDetailError(null);
    setFormDetailLoading(true);
    setUsers([]);
    setUsersError(null);
    setUsersLoading(true);
    setSelectedRecipients([]);

    setScheduleType('one-time');
    setSubmissions([]);
    setSubmissionsVisible(false);

    try {
      const headers: Record<string, string> = {};
      if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
      
      // Get CSRF token from cookie
      const csrfToken = document.cookie
        .split('; ')
        .find(row => row.startsWith('csrf-token='))
        ?.split('=')[1];
      if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
      
      console.log('Fetching form from:', `${apiBase}/${id}`);
      const res = await fetch(`${apiBase}/${id}`, { credentials: 'include', headers });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Failed to fetch form details' }));
        console.error('Form fetch failed:', res.status, errorData);
        throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
      }
      
      const data = await res.json();
      console.log('Form data received:', data);
      let formData = data.success ? data.data : data;
      
      if (!formData || !formData.id) {
        throw new Error('Invalid form data received from server');
      }
      
      // If viewing from Submitted Subtree tab, try to get the submitted response from the forms list
      if (tab === 'submitted-subtree') {
        const submittedForm = forms.find((f: unknown) => {
          const form = f as FormApi;
          return form.id === id;
        });
        if (submittedForm && submittedForm.submittedResponse) {
          formData = {
            ...formData,
            submittedResponse: submittedForm.submittedResponse,
            respondedAt: submittedForm.respondedAt,
            responseId: submittedForm.responseId,
            responder: submittedForm.responder, // User who submitted
            createdBy: submittedForm.createdBy, // Form creator
          };
          
          // Pre-fill answers from submitted response
          if (Array.isArray(submittedForm.submittedResponse)) {
            const preFilledAnswers = submittedForm.submittedResponse.map((r: unknown) => {
              const response = r as ResponseItem;
              return response.answer || '';
            });
            setAnswers(preFilledAnswers);
          } else {
            setAnswers(Array((formData?.questions?.length || 0)).fill(''));
          }
        } else {
          setAnswers(Array((formData?.questions?.length || 0)).fill(''));
          setAttachmentFiles(Array((formData?.questions?.length || 0)).fill([]));
        }
      } else {
        setAnswers(Array((formData?.questions?.length || 0)).fill(''));
        setAttachmentFiles(Array((formData?.questions?.length || 0)).fill([]));
      }
      
      setFormDetail(formData);
    } catch (err: unknown) {
      console.error('Error fetching form details:', err);
      setFormDetailError(err instanceof Error ? err.message : 'Error loading form details');
    } finally {
      setFormDetailLoading(false);
    }

    // Only load users if we're in manager/creator view (needed for sending forms)
    // Check tab directly since isCreatorView depends on formViewContext which we just set
    const shouldLoadUsers = tab === 'templates' && isManager;
    if (shouldLoadUsers) {
    try {
        const headers: Record<string, string> = {};
        if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
        
        const resUsers = await fetch(`/api/users`, { credentials: 'include', headers });
      const dataUsers = await resUsers.json();
      if (resUsers.ok && dataUsers.success && dataUsers.data?.users) {
        setUsers(dataUsers.data.users);
      } else {
        setUsersError(dataUsers.error || 'Failed to fetch users');
      }
    } catch (err) {
        console.error('Error fetching users:', err);
      setUsersError('Failed to fetch users');
    } finally {
        setUsersLoading(false);
      }
    } else {
      // Skip loading users for recipient view
      setUsersLoading(false);
    }
  };

  const closeFormDetail = () => {
    setSelectedFormId(null);
    setFormDetail(null);
    setFormDetailError(null);
    setUsers([]);
    setUsersError(null);
    setSelectedRecipients([]);
    setScheduleType('one-time');
    setAnswers([]);
    setAttachmentFiles([]);
    setSubmissions([]);
    setSubmissionsVisible(false);
  };

  const fetchSubmissions = async () => {
    if (!selectedFormId) return;
    setFormDetailLoading(true);
    setFormDetailError(null);
    try {
      const headers: Record<string, string> = {};
      if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
      
      // Get CSRF token from cookie
      const csrfToken = document.cookie
        .split('; ')
        .find(row => row.startsWith('csrf-token='))
        ?.split('=')[1];
      if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
      
      const res = await fetch(`${apiBase}/${selectedFormId}/submissions`, { credentials: 'include', headers });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Failed to fetch submissions' }));
        throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
      }
      const data = await res.json();
      const submissionsData = data.success ? data.data : data;
      setSubmissions(Array.isArray(submissionsData) ? submissionsData : []);
      setSubmissionsVisible(true);
    } catch (err: unknown) {
      console.error('Error fetching submissions:', err);
      setFormDetailError(err instanceof Error ? err.message : 'Error loading submissions');
    } finally {
      setFormDetailLoading(false);
    }
  };

  // Helper function to check if an answer is valid (not empty)
  const isAnswerValid = (answer: string | number | File | null | undefined): boolean => {
    if (!answer) return false;
    if (typeof answer === 'string') return answer.trim().length > 0;
    if (typeof answer === 'number') return true;
    if (answer instanceof File) return true;
    return false;
  };

  const submitAnswers = async () => {
    if (!selectedFormId || !formDetail) return;
    try {
      // Get CSRF token from cookie
      const csrfToken = document.cookie
        .split('; ')
        .find(row => row.startsWith('csrf-token='))
        ?.split('=')[1];
      
      // Check if we have file uploads
      const hasAttachments = attachmentFiles.some(files => files && files.length > 0);
      
      if (hasAttachments) {
        // Use FormData for file uploads
        const formData = new FormData();
        
        // Add response data as JSON string
        const structuredResponse = formDetail.questions?.map((q: Question, i: number) => {
          let answerValue: unknown = answers[i] || '';
          
          // For attachment questions, we'll upload files and store URLs
          if (q.type === 'attachment' && attachmentFiles[i] && attachmentFiles[i].length > 0) {
            // Files will be uploaded separately, store placeholder for now
            answerValue = `[${attachmentFiles[i].length} file(s) uploaded]`;
          }
          
          return {
            questionIndex: i,
            question: q.label || q.question || `Question ${i + 1}`,
            questionType: q.type || 'text',
            answer: answerValue,
          };
        }) || answers.map((answer, i) => ({
          questionIndex: i,
          answer: answer || '',
        }));
        
        formData.append('response', JSON.stringify(structuredResponse));
        
        // Add files for each attachment question
        formDetail.questions?.forEach((q: Question, i: number) => {
          if (q.type === 'attachment' && attachmentFiles[i] && attachmentFiles[i].length > 0) {
            attachmentFiles[i].forEach((file) => {
              formData.append(`attachments_${i}`, file);
            });
          }
        });
        
        const headers: Record<string, string> = {};
        if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
        if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
        
        const res = await fetch(`${apiBase}/${selectedFormId}/response`, {
          method: 'POST',
          credentials: 'include',
          headers,
          body: formData,
        });
        
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ error: 'Failed to submit answers' }));
          throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
        }
        
        const responseData = await res.json().catch(() => ({}));
        console.log('Form submitted successfully with attachments:', responseData);
      } else {
        // Use JSON for non-file submissions
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
        if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
        
        // Structure the response with question-answer pairs
        const structuredResponse = formDetail.questions?.map((q: Question, i: number) => ({
          questionIndex: i,
          question: q.label || q.question || `Question ${i + 1}`,
          questionType: q.type || 'text',
          answer: answers[i] || '',
        })) || answers.map((answer, i) => ({
          questionIndex: i,
          answer: answer || '',
        }));
        
        console.log('Submitting form response:', structuredResponse);
        
        const res = await fetch(`${apiBase}/${selectedFormId}/response`, {
          method: 'POST',
          credentials: 'include',
          headers,
          body: JSON.stringify({ response: structuredResponse }),
        });
        
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ error: 'Failed to submit answers' }));
          throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
        }
        
        const responseData = await res.json().catch(() => ({}));
        console.log('Form submitted successfully:', responseData);
      }
      
      addNotification({ 
        type: 'success', 
        title: 'Answers Submitted Successfully',
        message: 'Your form response has been submitted',
        duration: 5000
      });
      closeFormDetail();
      
      // Force refresh the forms list to update both Received and Submitted tabs
      window.dispatchEvent(new Event('forms-refresh'));
      
      // Scroll to top to show the notification
      window.scrollTo({ top: 0, behavior: 'smooth' });
      
      // If on Received tab, the form will be removed automatically
      // If user wants to see it, they can switch to Submitted tab
    } catch (err: unknown) {
      console.error('Error submitting answers:', err);
      addNotification({ 
        type: 'error', 
        title: 'Submission Failed',
        message: err instanceof Error ? err.message : 'Submit failed' 
      });
    }
  };

  const handleSend = async () => {
    if (!selectedFormId) return;
    if (selectedRecipients.length === 0) {
      addNotification({ 
        type: 'error', 
        title: 'No Recipients Selected',
        message: 'Please select at least one recipient' 
      });
      return;
    }
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
      
      // Get CSRF token from cookie
      const csrfToken = document.cookie
        .split('; ')
        .find(row => row.startsWith('csrf-token='))
        ?.split('=')[1];
      if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
      
      const res = await fetch(`${apiBase}/${selectedFormId}/send`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ recipientIds: selectedRecipients, scheduleType }),
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Failed to send form' }));
        throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
      }
      
      await res.json().catch(() => ({}));
      const recipientCount = selectedRecipients.length;
      
      // Show success notification with title
      addNotification({ 
        type: 'success', 
        title: 'Form Sent Successfully',
        message: `Form has been sent to ${recipientCount} recipient${recipientCount !== 1 ? 's' : ''}`,
        duration: 5000
      });
      
      // Close the form detail modal
      closeFormDetail();
      
      // Clear selected recipients
      setSelectedRecipients([]);
      
      // Refresh the forms list to show updated status
      window.dispatchEvent(new Event('forms-refresh'));
      
      // Scroll to top to show the notification toast (notifications appear at top-right)
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      console.error('Error sending form:', err);
      addNotification({ 
        type: 'error', 
        title: 'Send Failed',
        message: err instanceof Error ? err.message : 'Failed to send form',
        duration: 5000
      });
    }
  };

  const handleResend = async () => {
    if (!selectedFormId) return;
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;
      
      // Get CSRF token from cookie
      const csrfToken = document.cookie
        .split('; ')
        .find(row => row.startsWith('csrf-token='))
        ?.split('=')[1];
      if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
      
      const res = await fetch(`${apiBase}/${selectedFormId}/resend`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ recipients: selectedRecipients }),
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Failed to resend form' }));
        throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
      }
      
      addNotification({ 
        type: 'success', 
        title: 'Form Resent Successfully',
        message: 'Form has been resent to recipients',
        duration: 5000
      });
      
      // Close the form detail modal
      closeFormDetail();
      
      // Refresh the forms list
      window.dispatchEvent(new Event('forms-refresh'));
      
      // Scroll to top to show the notification
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      console.error('Error resending form:', err);
      addNotification({ 
        type: 'error', 
        title: 'Resend Failed',
        message: err instanceof Error ? err.message : 'Resend failed' 
      });
    }
  };

  
  return (
    <div className="max-w-6xl mx-auto p-8">
      {/* Header with Create Form button */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-cosmic-light">Forms</h1>
        {isManager && (
          <Link
            href="/forms/create"
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl text-white font-semibold hover:from-purple-700 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-105"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create Form
          </Link>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-3 mb-6 border-b border-gray-700">
        {isManager && (
        <button
            className={`px-4 py-3 rounded-t-lg font-medium transition-all ${
              tab === 'templates' 
                ? 'bg-cosmic text-white border-b-2 border-cosmic' 
                : 'bg-cosmic-dark/40 text-gray-300 hover:bg-cosmic-dark/60'
            }`}
            onClick={() => setTab('templates')}
          >
            Templates
          {tab === 'templates' && forms.length > 0 && (
            <span className="ml-2 px-2 py-0.5 bg-blue-500 text-white text-xs font-bold rounded-full">
              {forms.length}
            </span>
          )}
        </button>
        )}
        <button
          className={`px-4 py-3 rounded-t-lg font-medium transition-all relative ${
            tab === 'received' 
              ? 'bg-cosmic text-white border-b-2 border-cosmic' 
              : 'bg-cosmic-dark/40 text-gray-300 hover:bg-cosmic-dark/60'
          }`}
          onClick={() => setTab('received')}
        >
          Received
          {receivedCount > 0 && (
            <span className="ml-2 px-2 py-0.5 bg-red-500 text-white text-xs font-bold rounded-full">
              {receivedCount}
            </span>
          )}
        </button>
        {isManager && (
          <button
            className={`px-4 py-3 rounded-t-lg font-medium transition-all ${
              tab === 'submitted-subtree' 
                ? 'bg-cosmic text-white border-b-2 border-cosmic' 
                : 'bg-cosmic-dark/40 text-gray-300 hover:bg-cosmic-dark/60'
            }`}
            onClick={() => setTab('submitted-subtree')}
          >
            Submitted (Subtree)
            {tab === 'submitted-subtree' && forms.length > 0 && (
              <span className="ml-2 px-2 py-0.5 bg-green-500 text-white text-xs font-bold rounded-full">
                {forms.length}
              </span>
            )}
          </button>
        )}
      </div>
      {loading && <div>Loading...</div>}
      {error && <div className="text-red-600">{error}</div>}

      {!loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {forms.length === 0 ? (
            <div className="text-gray-400 col-span-full text-center py-12">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-lg">No forms found.</p>
              {tab === 'templates' && isManager && (
                <Link href="/forms/create" className="mt-4 inline-block text-cosmic hover:underline">
                  Create your first form template
                </Link>
              )}
            </div>
          ) : (
            forms.map((form) => {
              // Ensure form has required fields
              if (!form || !form.id) {
                console.warn('Invalid form data:', form);
                return null;
              }
              
              // Handle date parsing safely
              let createdDate = 'Invalid Date';
              try {
                if (form.createdAt) {
                  const date = new Date(form.createdAt);
                  if (!isNaN(date.getTime())) {
                    createdDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
                  }
                }
              } catch (e) {
                console.warn('Error parsing date:', form.createdAt, e);
              }
              
              // Get question count
              const questionCount = form.questions?.length || 0;
              
              return (
                <motion.div
                  key={form.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="group relative border border-gray-700 rounded-xl p-6 bg-gradient-to-br from-cosmic-dark/80 to-cosmic-dark/60 shadow-lg hover:shadow-2xl transition-all duration-300 hover:border-cosmic/50 overflow-hidden"
                >
                  {/* Decorative gradient overlay */}
                  <div className="absolute inset-0 bg-gradient-to-br from-cosmic/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  
                  <div className="relative z-10">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="font-bold text-xl text-cosmic-light mb-2 line-clamp-2 group-hover:text-cosmic transition-colors">
                          {form.title || 'Untitled Form'}
                        </h3>
                        {form.description && (
                          <p className="text-gray-400 text-sm line-clamp-2 mb-3">{form.description}</p>
                        )}
                      </div>
                      {tab === 'templates' && (
                        <Link
                          href={`/forms/create?id=${form.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="ml-2 p-2 text-gray-400 hover:text-cosmic hover:bg-cosmic-dark/40 rounded-lg transition-colors"
                          title="Edit form template"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </Link>
                      )}
                    </div>
                    
                    {/* Stats */}
                    <div className="flex items-center gap-4 text-xs text-gray-500 mb-4">
                      <div className="flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                        </svg>
                        {questionCount} question{questionCount !== 1 ? 's' : ''}
                      </div>
                      <div className="flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {createdDate}
                      </div>
                    </div>
                    
                    {/* Actions */}
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          console.log('Opening form with ID:', form.id);
                          openFormDetail(form.id);
                        }}
                        className="flex-1 bg-cosmic hover:bg-cosmic/80 text-white font-medium px-4 py-2 rounded-lg transition-all transform hover:scale-105 active:scale-95"
                      >
                        {tab === 'templates' ? 'Edit' : 'View'}
                </button>
                      {tab === 'submitted-subtree' && form.responder && (
                        <div className="px-3 py-2 bg-gray-700/50 rounded-lg text-xs text-gray-300 flex items-center gap-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                          {form.responder.name || form.responder.email}
                        </div>
                      )}
                    </div>
              </div>
                </motion.div>
              );
            })
          )}
        </div>
      )}

      <AnimatePresence>
        {selectedFormId && (
          <motion.div
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 overflow-y-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeFormDetail}
          >
            <motion.div
              className="bg-cosmic-dark text-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] my-8 p-8 relative z-50 border border-gray-700 overflow-y-auto"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={closeFormDetail}
                className="absolute top-3 right-3 text-gray-400 hover:text-gray-700 dark:hover:text-white text-xl"
                aria-label="Close"
              >
                ×
              </button>
              {formDetailLoading && (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cosmic"></div>
                  <span className="ml-3 text-gray-400">Loading form...</span>
                </div>
              )}
              {formDetailError && (
                <div className="bg-red-900/30 border border-red-600 text-red-400 p-4 rounded-lg mb-4">
                  <strong>Error:</strong> {formDetailError}
                </div>
              )}
              {formDetail && (
                <div>
                  {isRecipientView && formViewContext === 'received' && (
                    <div className="mb-4 p-4 bg-blue-900/20 border border-blue-600/50 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        <span className="font-semibold text-blue-300">Please answer the questions below</span>
                      </div>
                      <p className="text-sm text-blue-200/80">Fill in your responses and click &quot;Submit Answers&quot; when you&apos;re done.</p>
                    </div>
                  )}
                  
                  {formViewContext === 'submitted-subtree' && formDetail.submittedResponse && (
                    <div className="mb-4 p-4 bg-green-900/20 border border-green-600/50 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="font-semibold text-green-300">Submitted</span>
                      </div>
                      <div className="space-y-1 text-sm text-green-200/80">
                        <p>
                          <span className="font-medium">Submitted by:</span> {formDetail.responder?.name || formDetail.responder?.email || user?.name || 'You'} 
                          {formDetail.responder?.email && formDetail.responder?.email !== user?.email && (
                            <span className="text-green-300/60"> ({formDetail.responder.email})</span>
                          )}
                        </p>
                        <p>
                          <span className="font-medium">Submitted on:</span> {formDetail.respondedAt ? new Date(formDetail.respondedAt).toLocaleString() : 'Previously'}
                        </p>
                        {formDetail.createdBy && (
                          <p>
                            <span className="font-medium">Form created by:</span> {formDetail.createdBy.name || formDetail.createdBy.email || 'Unknown'}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                  
                  <h2 className="text-2xl font-bold mb-2 text-cosmic-light">{formDetail.title}</h2>
                  {formDetail.description && (
                    <div className="mb-4 text-cosmic-light/90 italic leading-relaxed">{formDetail.description}</div>
                  )}
                  <div className="mb-6 text-xs text-gray-400 flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Created: {new Date(formDetail.createdAt).toLocaleString()}
                  </div>

                  <h3 className="font-semibold mb-3 text-cosmic-light text-lg">Questions</h3>
                  {formDetail.questions && formDetail.questions.length > 0 ? (
                    <div className="space-y-4 mb-6">
                      {formDetail.questions.map((q, i) => (
                        <div key={i} className="border border-gray-600 rounded-lg p-5 bg-cosmic-dark/90 shadow-md">
                          <div className="mb-3">
                            <div className="font-semibold text-lg text-cosmic-light mb-1">
                              {q.label || q.question || `Question ${i + 1}`}
                            </div>
                            {q.type && (
                              <div className="text-xs text-gray-400">
                                Type: <span className="font-mono text-cosmic text-sm">{q.type}</span>
                              </div>
                            )}
                          </div>
                          
                          {formViewContext === 'submitted-subtree' && formDetail.submittedResponse ? (
                            // Show submitted answer (read-only)
                            <div className="mt-3">
                              <label className="block text-sm font-medium text-green-300 mb-2">
                                Your Answer:
                              </label>
                              <div className="w-full min-h-[100px] p-3 rounded-lg bg-gray-800/80 text-white border-2 border-green-600/50">
                                {(() => {
                                  const submittedAnswer: ResponseItem | undefined = Array.isArray(formDetail.submittedResponse) 
                                    ? formDetail.submittedResponse.find((r: unknown) => {
                                        const response = r as ResponseItem;
                                        return response.questionIndex === i || response.question === (q.label || q.question);
                                      }) as ResponseItem | undefined
                                    : undefined;
                                  
                                  // Check if there are file URLs (for attachment questions)
                                  const fileUrls = submittedAnswer?.fileUrls || [];
                                  
                                  if (fileUrls.length > 0) {
                                    // Display file links
                                    return (
                                      <div className="space-y-2">
                                        {fileUrls.map((url: string, idx: number) => (
                                          <a
                                            key={idx}
                                            href={url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-2 text-cosmic hover:text-cosmic-light underline break-all"
                                          >
                                            <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                            </svg>
                                            <span className="truncate">{url}</span>
                                          </a>
                                        ))}
                                        {submittedAnswer?.answer && submittedAnswer.answer !== `[${fileUrls.length} file(s) uploaded]` && (
                                          <div className="mt-2 pt-2 border-t border-gray-600">
                                            <div className="text-sm text-gray-300">{submittedAnswer.answer}</div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  }
                                  
                                  // Regular text answer
                                  const answerText = submittedAnswer?.answer || 
                                    (typeof answers[i] === 'string' || typeof answers[i] === 'number' ? answers[i] : '') || 
                                    'No answer provided';
                                  return (
                                    <div className="whitespace-pre-wrap">{answerText}</div>
                                  );
                                })()}
                              </div>
                            </div>
                          ) : isRecipientView && formViewContext === 'received' ? (
                            // Show editable answer input for received forms - type-specific inputs
                            <div className="mt-3">
                              <label className="block text-sm font-medium text-gray-300 mb-2">
                                Your Answer:
                              </label>
                              
                              {q.type === 'number' ? (
                                <input
                                  type="number"
                                  value={typeof answers[i] === 'string' || typeof answers[i] === 'number' ? answers[i] : ''}
                                  onChange={(e) => {
                                    const newAnswers = [...answers];
                                    newAnswers[i] = e.target.value ? Number(e.target.value) : '';
                                    setAnswers(newAnswers);
                                  }}
                                  placeholder="Enter a number..."
                                  className="w-full p-3 rounded-lg bg-gray-800 text-white border-2 border-gray-600 focus:border-cosmic focus:outline-none focus:ring-2 focus:ring-cosmic/50 transition-colors"
                                />
                              ) : q.type === 'date' ? (
                                <input
                                  type="date"
                                  value={typeof answers[i] === 'string' || typeof answers[i] === 'number' ? answers[i] : ''}
                                  onChange={(e) => {
                                    const newAnswers = [...answers];
                                    newAnswers[i] = e.target.value;
                                    setAnswers(newAnswers);
                                  }}
                                  className="w-full p-3 rounded-lg bg-gray-800 text-white border-2 border-gray-600 focus:border-cosmic focus:outline-none focus:ring-2 focus:ring-cosmic/50 transition-colors"
                                />
                              ) : q.type === 'attachment' ? (
                                <div className="space-y-2">
                                  <input
                                    type="file"
                                    multiple
                                    onChange={(e) => {
                                      const files = Array.from(e.target.files || []);
                                      const newAttachmentFiles = [...attachmentFiles];
                                      newAttachmentFiles[i] = files;
                                      setAttachmentFiles(newAttachmentFiles);
                                      
                                      // Store file names in answers
                                      const newAnswers = [...answers];
                                      newAnswers[i] = files.map(f => f.name).join(', ');
                                      setAnswers(newAnswers);
                                    }}
                                    className="w-full p-2 rounded-lg bg-gray-800 text-white border-2 border-gray-600 focus:border-cosmic focus:outline-none focus:ring-2 focus:ring-cosmic/50 transition-colors file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-cosmic file:text-white hover:file:bg-cosmic/80"
                                  />
                                  {attachmentFiles[i] && attachmentFiles[i].length > 0 && (
                                    <div className="mt-2 space-y-1">
                                      <p className="text-xs text-gray-400">Selected files:</p>
                                      {attachmentFiles[i].map((file, idx) => (
                                        <div key={idx} className="text-xs text-gray-300 bg-gray-700/50 p-2 rounded">
                                          {file.name} ({(file.size / 1024).toFixed(2)} KB)
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ) : q.type === 'link' ? (
                                <input
                                  type="url"
                                  value={typeof answers[i] === 'string' || typeof answers[i] === 'number' ? answers[i] : ''}
                                  onChange={(e) => {
                                    const newAnswers = [...answers];
                                    newAnswers[i] = e.target.value;
                                    setAnswers(newAnswers);
                                  }}
                                  placeholder="Enter a URL (e.g., https://example.com)..."
                                  className="w-full p-3 rounded-lg bg-gray-800 text-white border-2 border-gray-600 focus:border-cosmic focus:outline-none focus:ring-2 focus:ring-cosmic/50 transition-colors"
                                />
                              ) : (
                                // Default: text (textarea)
                                <>
                                  <textarea
                                    value={typeof answers[i] === 'string' || typeof answers[i] === 'number' ? answers[i] : ''}
                                    onChange={(e) => {
                                      const newAnswers = [...answers];
                                      newAnswers[i] = e.target.value;
                                      setAnswers(newAnswers);
                                    }}
                                    placeholder="Type your answer here..."
                                    className="w-full min-h-[100px] p-3 rounded-lg bg-gray-800 text-white border-2 border-gray-600 focus:border-cosmic focus:outline-none focus:ring-2 focus:ring-cosmic/50 transition-colors resize-y"
                                    rows={4}
                                  />
                                  {answers[i] && typeof answers[i] === 'string' && (
                                    <div className="mt-1 text-xs text-gray-400">
                                      {answers[i].length} character{answers[i].length !== 1 ? 's' : ''}
                                    </div>
                                  )}
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="mt-3 p-3 bg-gray-800/50 rounded border border-gray-700">
                              <p className="text-sm text-gray-400 italic">
                                {isCreatorView ? 'View responses in submissions' : 'Answer this question to submit the form'}
                              </p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-gray-400 mb-8 p-4 bg-cosmic-dark/60 rounded border border-gray-700">
                      No questions found in this form.
                    </div>
                  )}

                  {/* Show recipients and schedule controls only for manager/creator view */}
                  {isCreatorView && (
                    <>
                  <div className="mb-4">
                    <label className="block font-semibold mb-1 text-cosmic-light">Recipients</label>
                    {usersLoading ? (
                      <div className="text-gray-400">Loading users...</div>
                    ) : usersError ? (
                      <div className="text-red-500">{usersError}</div>
                    ) : (
                      <div className="max-h-32 overflow-y-auto border border-gray-700 rounded bg-cosmic-dark/60 p-2">
                        {users.length === 0 ? (
                          <div className="text-gray-400">No users found.</div>
                        ) : (
                          users.map((u) => (
                            <label key={u._id || u.id} className="flex items-center gap-2 py-1 cursor-pointer">
                              <input
                                type="checkbox"
                                value={u._id || u.id}
                                checked={selectedRecipients.includes(u._id || u.id || '')}
                                onChange={e => {
                                  const id = u._id || u.id || '';
                                  setSelectedRecipients(prev =>
                                    e.target.checked ? [...prev, id] : prev.filter(r => r !== id)
                                  );
                                }}
                                className="accent-cosmic"
                              />
                              <span className="text-cosmic-light">{u.name} <span className="text-xs text-gray-400">({u.email})</span></span>
                            </label>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mb-6">
                    <label className="block font-semibold mb-1 text-cosmic-light">Schedule</label>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="scheduleType"
                          value="one-time"
                          checked={scheduleType === 'one-time'}
                          onChange={() => setScheduleType('one-time')}
                          className="accent-cosmic"
                        />
                        <span>One Time</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="scheduleType"
                          value="scheduled"
                          checked={scheduleType === 'scheduled'}
                          onChange={() => setScheduleType('scheduled')}
                          className="accent-cosmic"
                        />
                        <span>Scheduled</span>
                      </label>
                    </div>
                  </div>

                    <div className="mb-4 flex gap-3">
                      <button onClick={fetchSubmissions} className="px-3 py-1 bg-indigo-600 rounded">View Submissions</button>
                      <button onClick={handleResend} className="px-3 py-1 bg-amber-600 rounded">Resend</button>
                      <button onClick={handleSend} className="px-3 py-1 bg-green-600 rounded">Send</button>
                    </div>
                    </>
                  )}

                  {/* Show submit button only for received forms that haven't been submitted */}
                  {isRecipientView && formViewContext === 'received' && !formDetail.submittedResponse && (
                    <div className="mt-6 pt-6 border-t border-gray-700">
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-400">
                          {answers.filter(isAnswerValid).length} of {formDetail.questions?.length || 0} question{formDetail.questions?.length !== 1 ? 's' : ''} answered
                        </div>
                        <button 
                          onClick={submitAnswers} 
                          disabled={answers.filter(isAnswerValid).length === 0}
                          className="px-6 py-3 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg font-semibold text-white shadow-lg hover:shadow-xl transition-all transform hover:scale-105 active:scale-95"
                        >
                          {answers.filter(isAnswerValid).length === 0 
                            ? 'Please answer at least one question' 
                            : 'Submit Answers'}
                        </button>
                      </div>
                    </div>
                  )}

                  {submissionsVisible && (
                    <div className="mt-4">
                      <h4 className="font-semibold mb-2">Submissions</h4>
                      {submissions.length === 0 ? (
                        <div className="text-gray-400">No submissions yet.</div>
                      ) : (
                        <ul className="space-y-2">
                          {submissions.map((s, i) => (
                            <li key={i} className="p-3 border border-gray-700 rounded bg-cosmic-dark/70">
                              <div className="text-sm text-gray-300">From: {s.user?.name || s.user?.email || 'Unknown'}</div>
                              <div className="text-xs text-gray-400">At: {new Date(s.createdAt).toLocaleString()}</div>
                              <pre className="mt-2 text-xs text-cosmic-light whitespace-pre-wrap">{JSON.stringify(s.answers, null, 2)}</pre>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

