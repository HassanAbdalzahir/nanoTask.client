
"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { User } from "@/types/user";
import { AnimatePresence, motion } from "framer-motion";
import { useAuthStore } from "@/store/authStore";
import { useNotificationStore } from "@/store/notificationStore";
import { authenticatedFetch } from "@/utils/authenticatedFetch";
import FormTable from "@/components/FormTable";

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
  const [scheduleFrequency, setScheduleFrequency] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY'>('DAILY');
  const [scheduleTime, setScheduleTime] = useState<string>('09:00');
  const [scheduleDayOfWeek, setScheduleDayOfWeek] = useState<number>(1); // 0=Sunday, 1=Monday, etc.
  const [scheduleDayOfMonth, setScheduleDayOfMonth] = useState<number>(1); // 1-31

  const { user, accessToken } = useAuthStore();
  const { addNotification } = useNotificationStore();
  const isManager = !!user && (user.role === 'Manager' || user.role === 'CEO');
  const [tab, setTab] = useState<'templates' | 'received' | 'submitted-subtree' | 'scheduled'>(isManager ? 'templates' : 'received');
  const [receivedCount, setReceivedCount] = useState(0);
  const [templatesCount, setTemplatesCount] = useState(0);
  const [submittedCount, setSubmittedCount] = useState(0);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [submissions, setSubmissions] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [scheduledForms, setScheduledForms] = useState<any[]>([]);
  const [scheduledFormsLoading, setScheduledFormsLoading] = useState(false);
  const [scheduledFormsCount, setScheduledFormsCount] = useState(0);
  // For submitted-subtree: track selected user and form template filter
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [formTemplateFilter, setFormTemplateFilter] = useState<string | null>(null);
  const apiBase = '/api/forms';
  const [answers, setAnswers] = useState<(string | number | File | null)[]>([]);
  const [attachmentFiles, setAttachmentFiles] = useState<File[][]>([]); // For storing files per question
  const [submissionsVisible, setSubmissionsVisible] = useState(false);
  const [formViewContext, setFormViewContext] = useState<'templates' | 'received' | 'submitted-subtree' | 'submitted' | 'scheduled'>('templates');

  // Determine if user should see answer inputs (recipient view) vs manager controls (creator view)
  const isRecipientView = formViewContext === 'received';
  const isCreatorView = formViewContext === 'templates';
  
  // Debug logging
  console.log('Form view context:', formViewContext, 'isRecipientView:', isRecipientView, 'isCreatorView:', isCreatorView);

  // Fetch all counts separately so they're always visible
  useEffect(() => {
    const fetchAllCounts = async () => {
      if (!user) return;
      
      // Fetch received count
      try {
        const resReceived = await authenticatedFetch(`${apiBase}/for-user`);
        if (resReceived.ok) {
          const data = await resReceived.json();
          const formsData = data.success ? data.data : data;
          setReceivedCount(Array.isArray(formsData) ? formsData.length : 0);
        }
      } catch (err) {
        console.error('Error fetching received count:', err);
      }
      
      // Fetch templates count (for managers/CEOs)
      if (isManager) {
        try {
          const resTemplates = await authenticatedFetch(`${apiBase}/for-manager`);
          if (resTemplates.ok) {
            const data = await resTemplates.json();
            let formsData = data.success ? data.data : data;
            if (Array.isArray(formsData)) {
              // Filter to only forms created by current user
              const userId = user?._id || user?.id;
              if (userId) {
                formsData = formsData.filter((form: unknown) => {
                  const f = form as FormApi;
                  const formCreatorId = f.createdById || f.createdBy?.id || f.createdBy?._id;
                  return formCreatorId === userId;
                });
              }
              setTemplatesCount(formsData.length);
            } else {
              setTemplatesCount(0);
            }
          }
        } catch (err) {
          console.error('Error fetching templates count:', err);
        }
        
        // Fetch submitted-subtree count
        try {
          const resSubmitted = await authenticatedFetch(`${apiBase}/submitted-subtree`);
          if (resSubmitted.ok) {
            const data = await resSubmitted.json();
            const formsData = data.success ? data.data : data;
            setSubmittedCount(Array.isArray(formsData) ? formsData.length : 0);
          }
        } catch (err) {
          console.error('Error fetching submitted count:', err);
        }
        
        // Fetch scheduled forms count
        try {
          const resScheduled = await authenticatedFetch(`${apiBase}/scheduled`);
          if (resScheduled.ok) {
            const data = await resScheduled.json();
            const formsData = data.success ? data.data : data;
            setScheduledFormsCount(Array.isArray(formsData) ? formsData.length : 0);
          }
        } catch (err) {
          console.error('Error fetching scheduled count:', err);
        }
      }
    };
    
    fetchAllCounts();
    
    // Listen for refresh events to update counts
    const handleRefresh = () => {
      fetchAllCounts();
    };
    window.addEventListener('forms-refresh', handleRefresh);
    
    return () => {
      window.removeEventListener('forms-refresh', handleRefresh);
    };
  }, [user, accessToken, isManager]);

  // Fetch scheduled forms when tab changes to scheduled
  useEffect(() => {
    if (tab === 'scheduled' && isManager) {
      const fetchScheduledForms = async () => {
        setScheduledFormsLoading(true);
        try {
          const res = await authenticatedFetch(`${apiBase}/scheduled`);
          if (!res.ok) throw new Error('Failed to fetch scheduled forms');
          
          const data = await res.json();
          setScheduledForms(Array.isArray(data) ? data : []);
        } catch (err) {
          console.error('Error fetching scheduled forms:', err);
          addNotification({
            type: 'error',
            title: 'Failed to load scheduled forms',
            message: err instanceof Error ? err.message : 'Unknown error'
          });
        } finally {
          setScheduledFormsLoading(false);
        }
      };
      
      fetchScheduledForms();
    }
  }, [tab, isManager, accessToken, addNotification]);

  // Reset selected user when switching tabs
  useEffect(() => {
    if (tab !== 'submitted-subtree') {
      setSelectedUserId(null);
      setFormTemplateFilter(null);
    }
  }, [tab]);

  useEffect(() => {
    const fetchForms = async () => {
      setLoading(true);
      setError(null);
      try {
        let res;
        
        if (tab === 'templates' && isManager) {
          // Templates: Forms created by the current user
          res = await authenticatedFetch(`${apiBase}/for-manager`);
        } else if (tab === 'received' && user) {
          // Received: Forms sent to the user
          res = await authenticatedFetch(`${apiBase}/for-user`);
        } else if (tab === 'submitted-subtree' && isManager) {
          // Submitted Subtree: Forms submitted by employees in manager's subtree
          res = await authenticatedFetch(`${apiBase}/submitted-subtree`);
        } else if (tab === 'scheduled' && isManager) {
          // Scheduled: Active scheduled forms
          res = await authenticatedFetch(`${apiBase}/scheduled`);
        } else if (tab === 'templates' && !isManager) {
          // For non-managers, show empty or redirect
          setForms([]);
          setLoading(false);
          return;
        } else {
          res = await authenticatedFetch(`${apiBase}`);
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
        
        // For scheduled tab, store separately
        if (tab === 'scheduled') {
          setScheduledForms(Array.isArray(formsData) ? formsData : []);
          setForms([]); // Clear regular forms
          setLoading(false);
          return;
        }
        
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
    setScheduleFrequency('DAILY');
    setScheduleTime('09:00');
    setScheduleDayOfWeek(1);
    setScheduleDayOfMonth(1);
    setSubmissions([]);
    setSubmissionsVisible(false);

    try {
      console.log('Fetching form from:', `${apiBase}/${id}`);
      const res = await authenticatedFetch(`${apiBase}/${id}`);
      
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
        const resUsers = await authenticatedFetch(`/api/users`);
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
    setScheduleFrequency('DAILY');
    setScheduleTime('09:00');
    setScheduleDayOfWeek(1);
    setScheduleDayOfMonth(1);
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
      const res = await authenticatedFetch(`${apiBase}/${selectedFormId}/submissions`);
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
        
        // authenticatedFetch handles headers automatically (including FormData)
        const res = await authenticatedFetch(`${apiBase}/${selectedFormId}/response`, {
          method: 'POST',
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
        
        // authenticatedFetch handles headers automatically
        const res = await authenticatedFetch(`${apiBase}/${selectedFormId}/response`, {
          method: 'POST',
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
    
    // Validate schedule fields if scheduled
    if (scheduleType === 'scheduled') {
      if (!scheduleTime) {
        addNotification({ 
          type: 'error', 
          title: 'Schedule Time Required',
          message: 'Please select a time for the scheduled form' 
        });
        return;
      }
      if (scheduleFrequency === 'WEEKLY' && scheduleDayOfWeek === undefined) {
        addNotification({ 
          type: 'error', 
          title: 'Day of Week Required',
          message: 'Please select a day of the week for weekly schedule' 
        });
        return;
      }
      if (scheduleFrequency === 'MONTHLY' && scheduleDayOfMonth === undefined) {
        addNotification({ 
          type: 'error', 
          title: 'Day of Month Required',
          message: 'Please select a day of the month for monthly schedule' 
        });
        return;
      }
    }
    
    try {
      // Prepare schedule data based on scheduleType
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const scheduleData: any = {
        recipientIds: selectedRecipients,
      };

      if (scheduleType === 'scheduled') {
        scheduleData.scheduleType = scheduleFrequency;
        scheduleData.scheduleTime = scheduleTime;
        
        if (scheduleFrequency === 'WEEKLY') {
          scheduleData.scheduleDayOfWeek = scheduleDayOfWeek;
        } else if (scheduleFrequency === 'MONTHLY') {
          scheduleData.scheduleDayOfMonth = scheduleDayOfMonth;
        }
        
        console.log('📅 Sending scheduled form with data:', scheduleData);
      } else {
        scheduleData.scheduleType = 'ONCE';
      }

      // authenticatedFetch handles headers automatically
      const res = await authenticatedFetch(`${apiBase}/${selectedFormId}/send`, {
        method: 'POST',
        body: JSON.stringify(scheduleData),
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Failed to send form' }));
        throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
      }
      
      await res.json().catch(() => ({}));
      const recipientCount = selectedRecipients.length;
      
      // Show success notification with title
      const isScheduled = scheduleType === 'scheduled';
      addNotification({ 
        type: 'success', 
        title: isScheduled ? 'Form Scheduled Successfully' : 'Form Sent Successfully',
        message: isScheduled 
          ? `Form has been scheduled and will be sent to ${recipientCount} recipient${recipientCount !== 1 ? 's' : ''} at the scheduled time`
          : `Form has been sent to ${recipientCount} recipient${recipientCount !== 1 ? 's' : ''}`,
        duration: 5000
      });
      
      // Close the form detail modal
      closeFormDetail();
      
      // Clear selected recipients
      setSelectedRecipients([]);
      
      // Refresh the forms list to show updated status
      window.dispatchEvent(new Event('forms-refresh'));
      
      // Refresh scheduled forms if on scheduled tab
      if (tab === 'scheduled') {
        const res = await authenticatedFetch(`${apiBase}/scheduled`);
        if (res.ok) {
          const data = await res.json();
          setScheduledForms(Array.isArray(data) ? data : []);
        }
      }
      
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

  const handleToggleSchedule = async (formId: string, isActive: boolean) => {
    try {
      const res = await authenticatedFetch(`${apiBase}/${formId}/schedule`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ error: 'Failed to toggle schedule' }));
        throw new Error(errorData.error || errorData.message || `HTTP ${res.status}`);
      }
      
      // Update local state
      setScheduledForms(prev => prev.map(f => f.id === formId ? { ...f, isActive } : f));
      
      addNotification({
        type: 'success',
        title: 'Schedule Updated',
        message: `Form schedule ${isActive ? 'enabled' : 'disabled'}`,
        duration: 3000
      });
    } catch (err: unknown) {
      console.error('Error toggling schedule:', err);
      addNotification({
        type: 'error',
        title: 'Failed to Update Schedule',
        message: err instanceof Error ? err.message : 'Unknown error',
        duration: 5000
      });
    }
  };

  const handleResend = async () => {
    if (!selectedFormId) return;
    try {
      const res = await authenticatedFetch(`${apiBase}/${selectedFormId}/resend`, {
        method: 'POST',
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

  const handlePrintForm = () => {
    if (!formDetail) return;

    // Create a print-friendly HTML content
    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>${formDetail.title || 'Form Submission'}</title>
          <style>
            @media print {
              @page {
                margin: 1cm;
                size: A4;
              }
              body {
                margin: 0;
                padding: 20px;
                font-family: Arial, sans-serif;
                font-size: 12pt;
                color: #000;
                background: #fff;
              }
              .no-print {
                display: none !important;
              }
            }
            body {
              font-family: Arial, sans-serif;
              max-width: 800px;
              margin: 0 auto;
              padding: 20px;
              color: #000;
              background: #fff;
            }
            .header {
              border-bottom: 3px solid #000;
              padding-bottom: 15px;
              margin-bottom: 30px;
            }
            .header h1 {
              margin: 0 0 10px 0;
              font-size: 24pt;
              color: #000;
            }
            .header-info {
              display: grid;
              grid-template-columns: 1fr 1fr;
              gap: 15px;
              margin-top: 15px;
              font-size: 10pt;
            }
            .info-item {
              margin: 5px 0;
            }
            .info-label {
              font-weight: bold;
              display: inline-block;
              min-width: 120px;
            }
            .description {
              margin: 20px 0;
              padding: 15px;
              background: #f5f5f5;
              border-left: 4px solid #6366f1;
              font-style: italic;
            }
            .questions-section {
              margin-top: 30px;
            }
            .questions-section h2 {
              font-size: 18pt;
              margin-bottom: 20px;
              border-bottom: 2px solid #000;
              padding-bottom: 10px;
            }
            .question-item {
              margin-bottom: 25px;
              page-break-inside: avoid;
              border: 1px solid #ddd;
              padding: 15px;
              background: #fafafa;
            }
            .question-title {
              font-weight: bold;
              font-size: 12pt;
              margin-bottom: 8px;
              color: #000;
            }
            .question-type {
              font-size: 9pt;
              color: #666;
              margin-bottom: 10px;
            }
            .answer-label {
              font-weight: bold;
              font-size: 10pt;
              margin-top: 10px;
              margin-bottom: 5px;
              color: #333;
            }
            .answer-content {
              padding: 10px;
              background: #fff;
              border: 1px solid #ccc;
              min-height: 50px;
              white-space: pre-wrap;
              word-wrap: break-word;
            }
            .file-link {
              display: block;
              margin: 5px 0;
              color: #6366f1;
              text-decoration: underline;
            }
            .footer {
              margin-top: 40px;
              padding-top: 20px;
              border-top: 2px solid #000;
              text-align: center;
              font-size: 9pt;
              color: #666;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${formDetail.title || 'Form Submission'}</h1>
            <div class="header-info">
              <div>
                <div class="info-item">
                  <span class="info-label">Submitted by:</span>
                  ${formDetail.responder?.name || formDetail.responder?.email || user?.name || 'Unknown'}
                  ${formDetail.responder?.email && formDetail.responder?.email !== user?.email ? ` (${formDetail.responder.email})` : ''}
                </div>
                <div class="info-item">
                  <span class="info-label">Submitted on:</span>
                  ${formDetail.respondedAt ? new Date(formDetail.respondedAt).toLocaleString() : 'N/A'}
                </div>
              </div>
              <div>
                ${formDetail.createdBy ? `
                <div class="info-item">
                  <span class="info-label">Form created by:</span>
                  ${formDetail.createdBy.name || formDetail.createdBy.email || 'Unknown'}
                </div>
                ` : ''}
                <div class="info-item">
                  <span class="info-label">Form created:</span>
                  ${new Date(formDetail.createdAt).toLocaleString()}
                </div>
              </div>
            </div>
          </div>
          
          ${formDetail.description ? `
          <div class="description">
            ${formDetail.description}
          </div>
          ` : ''}
          
          <div class="questions-section">
            <h2>Questions & Answers</h2>
            ${formDetail.questions && formDetail.questions.length > 0 ? formDetail.questions.map((q: Question, i: number) => {
              const submittedAnswer: ResponseItem | undefined = Array.isArray(formDetail.submittedResponse) 
                ? formDetail.submittedResponse.find((r: unknown) => {
                    const response = r as ResponseItem;
                    return response.questionIndex === i || response.question === (q.label || q.question);
                  }) as ResponseItem | undefined
                : undefined;
              
              const fileUrls = submittedAnswer?.fileUrls || [];
              const answerText = submittedAnswer?.answer || 'No answer provided';
              
              return `
                <div class="question-item">
                  <div class="question-title">${i + 1}. ${q.label || q.question || `Question ${i + 1}`}</div>
                  ${q.type ? `<div class="question-type">Type: ${q.type}</div>` : ''}
                  <div class="answer-label">Answer:</div>
                  <div class="answer-content">
                    ${fileUrls.length > 0 ? `
                      ${fileUrls.map((url: string) => `<a href="${url}" class="file-link">${url}</a>`).join('')}
                      ${answerText && answerText !== `[${fileUrls.length} file(s) uploaded]` ? `<div style="margin-top: 10px;">${answerText}</div>` : ''}
                    ` : answerText}
                  </div>
                </div>
              `;
            }).join('') : '<p>No questions found.</p>'}
          </div>
          
          <div class="footer">
            <p>Generated on ${new Date().toLocaleString()}</p>
            <p>NanoTask Form Submission Report</p>
          </div>
        </body>
      </html>
    `;

    // Open print window
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      
      // Wait for content to load, then print
      printWindow.onload = () => {
        setTimeout(() => {
          printWindow.print();
        }, 250);
      };
    }
  };

  // ScheduledFormCard component
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ScheduledFormCard = ({ form, onToggle, onReschedule }: { form: any; onToggle: (isActive: boolean) => void; onReschedule: () => void }) => {
    const getScheduleDescription = () => {
      if (form.scheduleType === 'DAILY') {
        return `Daily at ${form.scheduleTime || 'N/A'}`;
      } else if (form.scheduleType === 'WEEKLY') {
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        return `Weekly on ${days[form.scheduleDayOfWeek || 0]} at ${form.scheduleTime || 'N/A'}`;
      } else if (form.scheduleType === 'MONTHLY') {
        return `Monthly on day ${form.scheduleDayOfMonth || 1} at ${form.scheduleTime || 'N/A'}`;
      } else if (form.scheduleType === 'SPECIFIC_DATE') {
        return `On ${form.scheduleDate ? new Date(form.scheduleDate).toLocaleDateString() : 'N/A'} at ${form.scheduleTime || 'N/A'}`;
      }
      return 'Unknown schedule';
    };

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="border border-gray-300 dark:border-gray-700 rounded-xl p-6 bg-white dark:bg-gray-800 shadow-md hover:shadow-xl transition-all duration-300"
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <h3 className="font-bold text-xl text-gray-900 dark:text-white mb-2">{form.title}</h3>
            {form.description && (
              <p className="text-gray-600 dark:text-gray-400 text-sm mb-3">{form.description}</p>
            )}
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => onToggle(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-purple-300 dark:peer-focus:ring-purple-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-purple-600"></div>
            <span className="ml-3 text-sm font-medium text-gray-700 dark:text-gray-300">
              {form.isActive ? 'Active' : 'Inactive'}
            </span>
          </label>
        </div>
        
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-600 dark:text-gray-400 font-medium">Schedule:</span>
            <span className="text-gray-900 dark:text-white">{getScheduleDescription()}</span>
          </div>
          
          <div className="flex items-center gap-2 text-sm">
            <span className="text-gray-600 dark:text-gray-400 font-medium">Recipients:</span>
            <span className="text-gray-900 dark:text-white">
              {form.recipients?.length || 0} {form.recipients?.length === 1 ? 'recipient' : 'recipients'}
            </span>
          </div>
          
          {form.recipients && form.recipients.length > 0 && (
            <div className="mt-2">
              <div className="flex flex-wrap gap-2">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {form.recipients.map((recipient: any) => (
                  <span
                    key={recipient.id}
                    className="px-2 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-800 dark:text-purple-300 text-xs rounded-full"
                  >
                    {recipient.user?.name || recipient.user?.email || 'Unknown'}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        
        <div className="mt-4 flex gap-2">
          <button
            onClick={onReschedule}
            className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg hover:from-purple-700 hover:to-blue-700 transition-all font-medium text-sm"
          >
            Reschedule
          </button>
          <button
            onClick={() => {
              openFormDetail(form.id);
            }}
            className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition-all font-medium text-sm"
          >
            View Details
          </button>
        </div>
      </motion.div>
    );
  };

  
  return (
    <div className="max-w-6xl mx-auto p-8">
      {/* Header with Create Form button */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Forms</h1>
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
      <div className="flex gap-3 mb-6 border-b border-gray-300 dark:border-gray-700">
        {isManager && (
        <button
            className={`px-4 py-3 rounded-t-lg font-medium transition-all ${
              tab === 'templates' 
                ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-b-2 border-purple-600' 
                : 'bg-gray-100 dark:bg-gray-800/40 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800/60'
            }`}
            onClick={() => setTab('templates')}
          >
            Templates
          {templatesCount > 0 && (
            <span className="ml-2 px-2 py-0.5 bg-blue-500 text-white text-xs font-bold rounded-full">
              {templatesCount}
            </span>
          )}
        </button>
        )}
        <button
          className={`px-4 py-3 rounded-t-lg font-medium transition-all relative ${
            tab === 'received' 
              ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-b-2 border-purple-600' 
              : 'bg-gray-100 dark:bg-gray-800/40 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800/60'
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
          <>
            <button
              className={`px-4 py-3 rounded-t-lg font-medium transition-all ${
                tab === 'submitted-subtree' 
                  ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-b-2 border-purple-600' 
                  : 'bg-gray-100 dark:bg-gray-800/40 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800/60'
              }`}
              onClick={() => setTab('submitted-subtree')}
            >
              Submitted (Subtree)
              {submittedCount > 0 && (
                <span className="ml-2 px-2 py-0.5 bg-green-500 text-white text-xs font-bold rounded-full">
                  {submittedCount}
                </span>
              )}
            </button>
            <button
              className={`px-4 py-3 rounded-t-lg font-medium transition-all ${
                tab === 'scheduled' 
                  ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white border-b-2 border-purple-600' 
                  : 'bg-gray-100 dark:bg-gray-800/40 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800/60'
              }`}
              onClick={() => setTab('scheduled')}
            >
              Scheduled
              {scheduledFormsCount > 0 && (
                <span className="ml-2 px-2 py-0.5 bg-yellow-500 text-white text-xs font-bold rounded-full">
                  {scheduledFormsCount}
                </span>
              )}
            </button>
          </>
        )}
      </div>
      {loading && <div>Loading...</div>}
      {error && <div className="text-red-600">{error}</div>}

      {/* Scheduled Forms Tab */}
      {tab === 'scheduled' && isManager && (
        <div className="mt-6">
          {scheduledFormsLoading ? (
            <div className="text-center py-8">Loading scheduled forms...</div>
          ) : scheduledForms.length === 0 ? (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-lg">No scheduled forms found.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {scheduledForms.map((form: any) => (
                <ScheduledFormCard
                  key={form.id}
                  form={form}
                  onToggle={(isActive) => handleToggleSchedule(form.id, isActive)}
                  onReschedule={() => {
                    setSelectedFormId(form.id);
                    setFormDetail(form);
                    setScheduleType('scheduled');
                    setScheduleFrequency(form.scheduleType || 'DAILY');
                    setScheduleTime(form.scheduleTime || '09:00');
                    setScheduleDayOfWeek(form.scheduleDayOfWeek || 1);
                    setScheduleDayOfMonth(form.scheduleDayOfMonth || 1);
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    setSelectedRecipients(form.recipients?.map((r: any) => r.userId) || []);
                    // Open send modal
                    const sendButton = document.querySelector('[data-send-form]');
                    if (sendButton) (sendButton as HTMLElement).click();
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {!loading && !error && tab !== 'scheduled' && (
        <>
          {tab === 'submitted-subtree' && isManager ? (
            // Special UI for submitted-subtree: show users first, then their forms
            (() => {
              // Group forms by user
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const formsByUser = new Map<string, { user: any; forms: any[] }>();
              
              forms.forEach((form: FormDetail) => {
                const responderId = form.responder?.id || (form.responder as { _id?: string })?._id;
                if (!responderId) return;
                
                if (!formsByUser.has(responderId)) {
                  formsByUser.set(responderId, {
                    user: form.responder!,
                    forms: []
                  });
                }
                formsByUser.get(responderId)!.forms.push(form);
              });
              
              // Filter by selected user and template
              let filteredUsers = Array.from(formsByUser.values());
              if (selectedUserId) {
                filteredUsers = filteredUsers.filter(u => (u.user.id || u.user._id) === selectedUserId);
              }
              if (formTemplateFilter) {
                filteredUsers = filteredUsers.map(u => ({
                  ...u,
                  forms: u.forms.filter((f: FormDetail) => f.id === formTemplateFilter)
                })).filter(u => u.forms.length > 0);
              }
              
              return (
                <div className="space-y-6">
                  {/* Filter Section */}
                  <div className="glass-card rounded-2xl border border-purple-500/20 p-6">
                    <div className="flex flex-wrap gap-4 items-center">
                      <div className="flex-1 min-w-[200px]">
                        <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                          Filter by Form Template
                        </label>
                        <select
                          value={formTemplateFilter || ''}
                          onChange={(e) => setFormTemplateFilter(e.target.value || null)}
                          className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-xl text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
                        >
                          <option value="">All Templates</option>
                          {Array.from(
                            new Map(forms.map((f: FormDetail) => [f.id, f])).values()
                          ).map((form: FormDetail) => (
                            <option key={form.id} value={form.id}>
                              {form.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      {(selectedUserId || formTemplateFilter) && (
                        <button
                          onClick={() => {
                            setSelectedUserId(null);
                            setFormTemplateFilter(null);
                          }}
                          className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-xl hover:bg-gray-300 dark:hover:bg-gray-600 transition-all font-medium"
                        >
                          Clear Filters
                        </button>
                      )}
                    </div>
                  </div>
                  
                  {/* Users List */}
                  {selectedUserId ? (
                    // Show forms for selected user
                    (() => {
                      const selectedUserData = filteredUsers.find(u => (u.user.id || u.user._id) === selectedUserId);
                      if (!selectedUserData) return null;
                      
                      return (
                        <div className="space-y-4">
                          <div className="flex items-center gap-4 mb-4">
                            <button
                              onClick={() => setSelectedUserId(null)}
                              className="px-4 py-2 glass-card rounded-xl text-white font-semibold border border-purple-500/30 hover:border-purple-500/50 transition-all"
                            >
                              ← Back to Users
                            </button>
                            <div>
                              <h2 className="text-2xl font-bold text-white">
                                {selectedUserData.user.name || selectedUserData.user.email}
                              </h2>
                              <p className="text-gray-400">
                                {selectedUserData.forms.length} form{selectedUserData.forms.length !== 1 ? 's' : ''} submitted
                              </p>
                            </div>
                          </div>
                          <FormTable
                            forms={selectedUserData.forms.filter((form: FormDetail) => form && form.id)}
                            onFormClick={openFormDetail}
                            tab={tab}
                          />
                        </div>
                      );
                    })()
                  ) : (
                    // Show users list
                    filteredUsers.length === 0 ? (
                      <div className="glass-card rounded-2xl border border-purple-500/20 p-12 text-center">
                        <svg className="w-16 h-16 mx-auto mb-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                        <p className="text-lg text-gray-400">No users with submitted forms found.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredUsers.map((userData, index) => {
                          const userId = userData.user.id || userData.user._id;
                          return (
                            <motion.div
                              key={userId}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: index * 0.05 }}
                              onClick={() => setSelectedUserId(userId)}
                              className="glass-card rounded-2xl border border-purple-500/20 p-6 cursor-pointer hover:border-purple-500/50 hover:bg-purple-500/10 transition-all"
                            >
                              <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-white font-bold text-lg">
                                  {(userData.user.name || userData.user.email || 'U').charAt(0).toUpperCase()}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h3 className="text-lg font-bold text-white truncate">
                                    {userData.user.name || userData.user.email}
                                  </h3>
                                  <p className="text-sm text-gray-400">
                                    {userData.forms.length} form{userData.forms.length !== 1 ? 's' : ''} submitted
                                  </p>
                                </div>
                                <svg className="w-5 h-5 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    )
                  )}
                </div>
              );
            })()
          ) : forms.length === 0 ? (
            <div className="glass-card rounded-2xl border border-purple-500/20 p-12 text-center">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-lg text-gray-400">No forms found.</p>
              {tab === 'templates' && isManager && (
                <Link href="/forms/create" className="mt-4 inline-block text-purple-600 dark:text-purple-400 hover:underline">
                  Create your first form template
                </Link>
              )}
            </div>
          ) : (
            <FormTable
              forms={forms.filter((form) => form && form.id)}
              onFormClick={openFormDetail}
              tab={tab}
            />
          )}
        </>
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
              className="bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] my-8 p-8 relative z-50 border border-gray-200 dark:border-gray-700 overflow-y-auto"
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
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 dark:border-purple-400"></div>
                  <span className="ml-3 text-gray-600 dark:text-gray-400">Loading form...</span>
                </div>
              )}
              {formDetailError && (
                <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-600 text-red-700 dark:text-red-400 p-4 rounded-lg mb-4">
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
                  
                  {(formViewContext === 'submitted-subtree' || formDetail.submittedResponse) && formDetail.submittedResponse && (
                    <div className="mb-4 p-4 bg-green-900/20 border border-green-600/50 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="font-semibold text-green-300">Submitted</span>
                        </div>
                        <button
                          onClick={handlePrintForm}
                          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors shadow-md hover:shadow-lg"
                          title="Print form as PDF"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                          </svg>
                          Print PDF
                        </button>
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
                  
                  <h2 className="text-2xl font-bold mb-2 text-gray-900 dark:text-white">{formDetail.title}</h2>
                  {formDetail.description && (
                    <div className="mb-4 text-gray-700 dark:text-gray-300 italic leading-relaxed">{formDetail.description}</div>
                  )}
                  <div className="mb-6 text-xs text-gray-600 dark:text-gray-400 flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Created: {new Date(formDetail.createdAt).toLocaleString()}
                  </div>

                  <h3 className="font-semibold mb-3 text-gray-900 dark:text-white text-lg">Questions</h3>
                  {formDetail.questions && formDetail.questions.length > 0 ? (
                    <div className="space-y-4 mb-6">
                      {formDetail.questions.map((q, i) => (
                        <div key={i} className="border border-gray-300 dark:border-gray-600 rounded-lg p-5 bg-gray-50 dark:bg-gray-800/50 shadow-sm">
                          <div className="mb-3">
                            <div className="font-semibold text-lg text-gray-900 dark:text-white mb-1">
                              {q.label || q.question || `Question ${i + 1}`}
                            </div>
                            {q.type && (
                              <div className="text-xs text-gray-600 dark:text-gray-400">
                                Type: <span className="font-mono text-purple-600 dark:text-purple-400 text-sm">{q.type}</span>
                              </div>
                            )}
                          </div>
                          
                          {formViewContext === 'submitted-subtree' && formDetail.submittedResponse ? (
                            // Show submitted answer (read-only)
                            <div className="mt-3">
                              <label className="block text-sm font-medium text-green-300 mb-2">
                                Your Answer:
                              </label>
                              <div className="w-full min-h-[100px] p-3 rounded-lg bg-gray-100 dark:bg-gray-800/80 text-gray-900 dark:text-white border-2 border-green-200 dark:border-green-600/50">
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
                                            className="flex items-center gap-2 text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 underline break-all"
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
                              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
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
                                  className="w-full p-3 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-2 border-gray-200 dark:border-gray-600 focus:border-purple-500 dark:focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 dark:focus:ring-purple-500/50 transition-colors"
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
                                  className="w-full p-3 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-2 border-gray-200 dark:border-gray-600 focus:border-purple-500 dark:focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 dark:focus:ring-purple-500/50 transition-colors"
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
                                    className="w-full p-2 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-2 border-gray-200 dark:border-gray-600 focus:border-purple-500 dark:focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 dark:focus:ring-purple-500/50 transition-colors file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-purple-600 dark:file:bg-purple-600 file:text-white hover:file:bg-purple-700 dark:hover:file:bg-purple-700"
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
                                  className="w-full p-3 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-2 border-gray-200 dark:border-gray-600 focus:border-purple-500 dark:focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/50 dark:focus:ring-purple-500/50 transition-colors"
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
                                    className="w-full min-h-[100px] p-3 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white border-2 border-gray-200 dark:border-gray-600 focus:border-purple-500 dark:focus:border-cosmic focus:outline-none focus:ring-2 focus:ring-purple-500/50 dark:focus:ring-cosmic/50 transition-colors resize-y"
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
                            <div className="mt-3 p-3 bg-gray-100 dark:bg-gray-800/50 rounded border border-gray-300 dark:border-gray-700">
                              <p className="text-sm text-gray-600 dark:text-gray-400 italic">
                                {isCreatorView ? 'View responses in submissions' : 'Answer this question to submit the form'}
                              </p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-gray-600 dark:text-gray-400 mb-8 p-4 bg-gray-100 dark:bg-gray-800/60 rounded border border-gray-300 dark:border-gray-700">
                      No questions found in this form.
                    </div>
                  )}

                  {/* Show recipients and schedule controls only for manager/creator view */}
                  {isCreatorView && (
                    <>
                  <div className="mb-4">
                    <label className="block font-semibold mb-1 text-gray-900 dark:text-white">Recipients</label>
                    {usersLoading ? (
                      <div className="text-gray-600 dark:text-gray-400">Loading users...</div>
                    ) : usersError ? (
                      <div className="text-red-600 dark:text-red-400">{usersError}</div>
                    ) : (
                      <div className="max-h-32 overflow-y-auto border border-gray-300 dark:border-gray-700 rounded bg-gray-50 dark:bg-gray-800/60 p-2">
                        {users.length === 0 ? (
                          <div className="text-gray-600 dark:text-gray-400">No users found.</div>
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
                                className="accent-purple-600 dark:accent-purple-400"
                              />
                              <span className="text-gray-900 dark:text-white">{u.name} <span className="text-xs text-gray-600 dark:text-gray-400">({u.email})</span></span>
                            </label>
                          ))
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mb-6">
                    <label className="block font-semibold mb-3 text-gray-900 dark:text-white">Schedule</label>
                    <div className="flex gap-4 mb-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="scheduleType"
                          value="one-time"
                          checked={scheduleType === 'one-time'}
                          onChange={() => setScheduleType('one-time')}
                          className="accent-purple-600 dark:accent-purple-400"
                        />
                        <span className="text-gray-900 dark:text-white">One Time</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="scheduleType"
                          value="scheduled"
                          checked={scheduleType === 'scheduled'}
                          onChange={() => setScheduleType('scheduled')}
                          className="accent-purple-600 dark:accent-purple-400"
                        />
                        <span className="text-gray-900 dark:text-white">Scheduled</span>
                      </label>
                    </div>

                    {scheduleType === 'scheduled' && (
                      <div className="mt-4 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-300 dark:border-gray-700 space-y-4">
                        {/* Frequency Selection */}
                        <div>
                          <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                            Frequency
                          </label>
                          <div className="flex gap-3">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name="scheduleFrequency"
                                value="DAILY"
                                checked={scheduleFrequency === 'DAILY'}
                                onChange={(e) => setScheduleFrequency(e.target.value as 'DAILY' | 'WEEKLY' | 'MONTHLY')}
                                className="accent-purple-600 dark:accent-purple-400"
                              />
                              <span className="text-gray-900 dark:text-white">Daily</span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name="scheduleFrequency"
                                value="WEEKLY"
                                checked={scheduleFrequency === 'WEEKLY'}
                                onChange={(e) => setScheduleFrequency(e.target.value as 'DAILY' | 'WEEKLY' | 'MONTHLY')}
                                className="accent-purple-600 dark:accent-purple-400"
                              />
                              <span className="text-gray-900 dark:text-white">Weekly</span>
                            </label>
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="radio"
                                name="scheduleFrequency"
                                value="MONTHLY"
                                checked={scheduleFrequency === 'MONTHLY'}
                                onChange={(e) => setScheduleFrequency(e.target.value as 'DAILY' | 'WEEKLY' | 'MONTHLY')}
                                className="accent-purple-600 dark:accent-purple-400"
                              />
                              <span className="text-gray-900 dark:text-white">Monthly</span>
                            </label>
                          </div>
                        </div>

                        {/* Time Selection */}
                        <div>
                          <label htmlFor="scheduleTime" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                            Time
                          </label>
                          <input
                            type="time"
                            id="scheduleTime"
                            value={scheduleTime}
                            onChange={(e) => setScheduleTime(e.target.value)}
                            className="px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
                            required
                          />
                        </div>

                        {/* Day of Week (for Weekly) */}
                        {scheduleFrequency === 'WEEKLY' && (
                          <div>
                            <label htmlFor="scheduleDayOfWeek" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                              Day of Week
                            </label>
                            <select
                              id="scheduleDayOfWeek"
                              value={scheduleDayOfWeek}
                              onChange={(e) => setScheduleDayOfWeek(Number(e.target.value))}
                              className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
                              required
                            >
                              <option value={0}>Sunday</option>
                              <option value={1}>Monday</option>
                              <option value={2}>Tuesday</option>
                              <option value={3}>Wednesday</option>
                              <option value={4}>Thursday</option>
                              <option value={5}>Friday</option>
                              <option value={6}>Saturday</option>
                            </select>
                          </div>
                        )}

                        {/* Day of Month (for Monthly) */}
                        {scheduleFrequency === 'MONTHLY' && (
                          <div>
                            <label htmlFor="scheduleDayOfMonth" className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                              Day of Month
                            </label>
                            <select
                              id="scheduleDayOfMonth"
                              value={scheduleDayOfMonth}
                              onChange={(e) => setScheduleDayOfMonth(Number(e.target.value))}
                              className="w-full px-4 py-2 bg-white dark:bg-white/10 border-2 border-gray-200 dark:border-purple-500/30 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/60 transition-all"
                              required
                            >
                              {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                                <option key={day} value={day}>
                                  {day}
                                  {day === 1 && 'st'}
                                  {day === 2 && 'nd'}
                                  {day === 3 && 'rd'}
                                  {day > 3 && 'th'}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {/* Summary */}
                        <div className="mt-3 p-3 bg-purple-50 dark:bg-purple-900/20 rounded-lg border border-purple-200 dark:border-purple-700/30">
                          <p className="text-sm text-purple-800 dark:text-purple-300">
                            <strong>Schedule Summary:</strong> This form will be sent{' '}
                            {scheduleFrequency === 'DAILY' && 'every day'}
                            {scheduleFrequency === 'WEEKLY' && `every ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][scheduleDayOfWeek]}`}
                            {scheduleFrequency === 'MONTHLY' && `on the ${scheduleDayOfMonth}${scheduleDayOfMonth === 1 ? 'st' : scheduleDayOfMonth === 2 ? 'nd' : scheduleDayOfMonth === 3 ? 'rd' : 'th'} of each month`}
                            {' '}at {scheduleTime}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                    <div className="mb-4 flex gap-3">
                      <button onClick={fetchSubmissions} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition-colors shadow-md hover:shadow-lg">View Submissions</button>
                      <button onClick={handleResend} className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-medium transition-colors shadow-md hover:shadow-lg">Resend</button>
                      <button onClick={handleSend} className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition-colors shadow-md hover:shadow-lg">Send</button>
                    </div>
                    </>
                  )}

                  {/* Show submit button only for received forms that haven't been submitted */}
                  {isRecipientView && formViewContext === 'received' && !formDetail.submittedResponse && (
                    <div className="mt-6 pt-6 border-t border-gray-700">
                      <div className="flex items-center justify-between">
                        <div className="text-sm text-gray-600 dark:text-gray-400">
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
                            <li key={i} className="p-3 border border-gray-300 dark:border-gray-700 rounded bg-gray-50 dark:bg-gray-800/70">
                              <div className="text-sm text-gray-900 dark:text-gray-300">From: {s.user?.name || s.user?.email || 'Unknown'}</div>
                              <div className="text-xs text-gray-600 dark:text-gray-400">At: {new Date(s.createdAt).toLocaleString()}</div>
                              <pre className="mt-2 text-xs text-gray-800 dark:text-gray-200 whitespace-pre-wrap">{JSON.stringify(s.answers, null, 2)}</pre>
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

