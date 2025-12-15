export interface Announcement {
  id: string;
  title: string;
  content: string;
  workspaceId: string;
  createdById: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy?: {
    id: string;
    name: string;
    email: string;
  };
  viewers?: AnnouncementViewer[];
  attachments?: AnnouncementAttachment[];
}

export interface AnnouncementViewer {
  id: string;
  announcementId: string;
  userId: string;
  emailSent: boolean;
  emailSentAt?: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface AnnouncementAttachment {
  id: string;
  filename: string;
  mime: string;
  url: string;
  createdAt: string;
}


