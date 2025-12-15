import { Comment } from "@/types/task";

/**
 * Safely extract comment ID from a comment object (handles both id and _id)
 */
export function getCommentId(comment: Comment): string {
  return ("id" in comment && comment.id ? comment.id : undefined) || 
         ("_id" in comment && comment._id ? comment._id : undefined) || 
         "";
}


