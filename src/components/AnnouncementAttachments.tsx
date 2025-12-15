"use client";

import { AnnouncementAttachment } from "@/types/announcement";
import { Paperclip } from "lucide-react";

interface Props {
  attachments?: AnnouncementAttachment[];
}

function isImage(mime?: string) {
  return !!mime && mime.startsWith("image/");
}

const getApiBaseUrl = () => {
  if (typeof window === "undefined") {
    // Server-side, use environment variables
    return process.env.NEXT_PUBLIC_API_BASE_URL?.replace("/api/v1", "") || "http://localhost:3100";
  }
  // Client-side, use the browser's location
  const url = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3100/api/v1";
  return url.replace("/api/v1", "");
};

const resolveAttachmentUrl = (url: string) => {
  if (url.startsWith("http")) {
    return url;
  }
  const baseUrl = getApiBaseUrl();
  return `${baseUrl}${url.startsWith("/") ? "" : "/"}${url}`;
};

export default function AnnouncementAttachments({ attachments = [] }: Props) {
  if (!attachments || attachments.length === 0) return null;

  const images = attachments.filter((a) => isImage(a.mime));
  const others = attachments.filter((a) => !isImage(a.mime));

  return (
    <div className="mt-3">
      {images.length > 0 && (
        <div className="mb-3">
          {images.length === 1 && (
            <img
              src={resolveAttachmentUrl(images[0].url)}
              alt={images[0].filename}
              className="w-full rounded-md object-cover max-h-[460px]"
            />
          )}

          {images.length === 2 && (
            <div className="grid grid-cols-2 gap-2">
              {images.map((img) => (
                <img
                  key={img.id}
                  src={resolveAttachmentUrl(img.url)}
                  alt={img.filename}
                  className="w-full h-48 object-cover rounded-md"
                />
              ))}
            </div>
          )}

          {images.length === 3 && (
            <div className="grid grid-cols-3 grid-rows-2 gap-2">
              <img
                src={resolveAttachmentUrl(images[0].url)}
                key={images[0].id}
                alt={images[0].filename}
                className="col-span-2 row-span-2 w-full h-full object-cover rounded-md"
              />
              <img
                src={resolveAttachmentUrl(images[1].url)}
                key={images[1].id}
                alt={images[1].filename}
                className="w-full h-24 object-cover rounded-md"
              />
              <img
                src={resolveAttachmentUrl(images[2].url)}
                key={images[2].id}
                alt={images[2].filename}
                className="w-full h-24 object-cover rounded-md"
              />
            </div>
          )}

          {images.length >= 4 && (
            <div className="grid grid-cols-2 gap-2">
              {images.slice(0, 3).map((img) => (
                <img
                  key={img.id}
                  src={resolveAttachmentUrl(img.url)}
                  alt={img.filename}
                  className="w-full h-48 object-cover rounded-md"
                />
              ))}

              <div className="relative">
                <img
                  src={resolveAttachmentUrl(images[3].url)}
                  alt={images[3].filename}
                  className="w-full h-48 object-cover rounded-md"
                />
                {images.length > 4 && (
                  <div className="absolute inset-0 bg-black/50 rounded-md flex items-center justify-center text-white text-xl">
                    +{images.length - 4}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {others.length > 0 && (
        <div className="flex flex-col gap-2">
          {others.map((f) => (
            <a
              key={f.id}
              href={resolveAttachmentUrl(f.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm text-gray-300 hover:underline"
            >
              <Paperclip className="h-4 w-4" />
              <span className="truncate max-w-[60ch]">{f.filename}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
