/**
 * Helper function to safely redirect to login
 * Prevents redirect loops by checking current path
 */
export function redirectToLogin(router: { push: (path: string) => void }) {
  if (typeof window === "undefined") return;
  
  const currentPath = window.location.pathname;
  
  // Don't redirect if already on login/register/landing page
  if (currentPath === "/login" || currentPath === "/register" || currentPath === "/") {
    return;
  }
  
  // Store current path for redirect after login
  sessionStorage.setItem("returnUrl", currentPath + window.location.search);
  
  // Use router.push for client-side navigation (no page refresh)
  router.push("/login");
}
