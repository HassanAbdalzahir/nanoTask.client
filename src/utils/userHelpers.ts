import { User } from "@/types/user";

/**
 * Safely extract user ID from a user object (handles both id and _id)
 */
export function getUserId(user: User): string {
  if ("id" in user && user.id && typeof user.id === "string") {
    return user.id;
  }
  if ("_id" in user && user._id && typeof user._id === "string") {
    return user._id;
  }
  return "";
}

