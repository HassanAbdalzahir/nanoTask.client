import axios, { AxiosError } from "axios";

type ParsedError = {
  message: string;
  fieldErrors?: Record<string, string>;
};

export function parseApiError(err: unknown): ParsedError {
  // Default
  const defaultMsg = "Something went wrong";

  if (!err) return { message: defaultMsg };

  // Axios errors
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<unknown>;
    const data = axiosErr.response?.data as unknown;

    // Field level errors (object map)
    if (data && typeof data === "object") {
      const d = data as Record<string, unknown>;

      // If errors is an object map { field: message }
      if (d.errors && typeof d.errors === "object" && !Array.isArray(d.errors)) {
        const fieldErrors: Record<string, string> = {};
        const errs = d.errors as Record<string, unknown>;
        for (const key of Object.keys(errs)) {
          const val = errs[key];
          fieldErrors[key] = typeof val === "string" ? val : JSON.stringify(val);
        }
        return { message: String(d.message || defaultMsg), fieldErrors };
      }

      // If errors is an array of { field, message }
      if (Array.isArray(d.errors as unknown[])) {
        const fieldErrors: Record<string, string> = {};
        const arr = d.errors as unknown[];
        arr.forEach((e) => {
          const obj = e as Record<string, unknown>;
          if (obj && typeof obj.field === "string" && obj.message) {
            fieldErrors[String(obj.field)] = String(obj.message);
          }
        });
        const firstErr = arr[0] as Record<string, unknown> | undefined;
        const msg = String(d.message || (firstErr && firstErr.message) || defaultMsg);
        return { message: msg, fieldErrors };
      }

      // Fallback to message property
      if (d.message) return { message: String(d.message) };
    }

    // Generic axios error message
    return { message: axiosErr.message || defaultMsg };
  }

  // Generic Error
  if (err instanceof Error) return { message: err.message };

  // Last resort
  return { message: String(err) || defaultMsg };
}

export default parseApiError;
