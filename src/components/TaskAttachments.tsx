"use client";

import { TaskFileAttachment } from "@/types/task";
import { Paperclip } from "lucide-react";

interface Props {
  attachments?: TaskFileAttachment[];
}

function isImage(mime?: string) {
  return !!mime && mime.startsWith("image/");
}

const resolveUrl = (path: string) => {
  // S3 URLs will be absolute; keep relative support just in case.
  if (path.startsWith("http")) return path;
  const base = (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3100/api/v1").replace(
    "/api/v1",
    ""
  );
  return `${base}${path.startsWith("/") ? "" : "/"}${path}`;
};

export default function TaskAttachments({ attachments = [] }: Props) {
  if (!attachments || attachments.length === 0) return null;

  const images = attachments.filter((a) => isImage(a.file?.mimeType));
  const others = attachments.filter((a) => !isImage(a.file?.mimeType));

  return (
    <div className="mt-3">
      {images.length > 0 && (
        <div className="mb-3">
          {images.length === 1 && (
            <img
              src={resolveUrl(images[0].file.path)}
              alt={images[0].file.originalName || images[0].file.filename}
              className="w-full rounded-md object-cover max-h-[460px]"
            />
          )}

          {images.length === 2 && (
            <div className="grid grid-cols-2 gap-2">
              {images.map((img) => (
                <img
                  key={img.id}
                  src={resolveUrl(img.file.path)}
                  alt={img.file.originalName || img.file.filename}
                  className="w-full h-48 object-cover rounded-md"
                />
              ))}
            </div>
          )}

          {images.length === 3 && (
            <div className="grid grid-cols-3 grid-rows-2 gap-2">
              <img
                src={resolveUrl(images[0].file.path)}
                key={images[0].id}
                alt={images[0].file.originalName || images[0].file.filename}
                className="col-span-2 row-span-2 w-full h-full object-cover rounded-md"
              />
              <img
                src={resolveUrl(images[1].file.path)}
                key={images[1].id}
                alt={images[1].file.originalName || images[1].file.filename}
                className="w-full h-24 object-cover rounded-md"
              />
              <img
                src={resolveUrl(images[2].file.path)}
                key={images[2].id}
                alt={images[2].file.originalName || images[2].file.filename}
                className="w-full h-24 object-cover rounded-md"
              />
            </div>
          )}

          {images.length >= 4 && (
            <div className="grid grid-cols-2 gap-2">
              {images.slice(0, 3).map((img) => (
                <img
                  key={img.id}
                  src={resolveUrl(img.file.path)}
                  alt={img.file.originalName || img.file.filename}
                  className="w-full h-48 object-cover rounded-md"
                />
              ))}

              <div className="relative">
                <img
                  src={resolveUrl(images[3].file.path)}
                  alt={images[3].file.originalName || images[3].file.filename}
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
              href={resolveUrl(f.file.path)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm text-gray-300 hover:underline"
            >
              <Paperclip className="h-4 w-4" />
              <span className="truncate max-w-[60ch]">
                {f.file.originalName || f.file.filename}
              </span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}


