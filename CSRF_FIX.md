# CSRF Token Fix

## The Problem
You're getting `{success: false, message: "Invalid CSRF token"}` because the frontend isn't sending the CSRF token in requests.

## What Was Fixed

### Frontend (axios.ts)
1. ✅ Added `getCookie()` helper to read cookies
2. ✅ Updated request interceptor to read CSRF token from cookie
3. ✅ Added CSRF token to `X-CSRF-Token` header for all requests
4. ✅ Updated response interceptor to handle new CSRF tokens from server

### Backend (csrf.ts)
1. ✅ Improved development mode handling
2. ✅ Better error logging

## How It Works

1. **First Request**: Frontend makes a request (e.g., GET /api/auth/login page)
2. **Server Response**: Server sets `csrf-token` cookie via `generateCsrfToken` middleware
3. **Subsequent Requests**: Frontend reads cookie and sends it in `X-CSRF-Token` header
4. **Validation**: Server compares header token with cookie token

## Testing

1. **Clear browser cookies** (or use incognito)
2. **Make a request** (e.g., login)
3. **Check browser DevTools**:
   - Network tab → Request Headers → Should see `X-CSRF-Token`
   - Application tab → Cookies → Should see `csrf-token`

## If Still Not Working

### Check 1: CORS Configuration
Make sure backend allows credentials:
```typescript
cors({
  origin: env.CLIENT_URL,
  credentials: true, // ← Must be true
})
```

### Check 2: Cookie Settings
CSRF cookie should be:
- `httpOnly: false` (so JavaScript can read it)
- `sameSite: "strict"` or `"lax"`
- `secure: true` in production

### Check 3: Frontend Base URL
Make sure frontend `.env.local` has:
```env
NEXT_PUBLIC_API_BASE_URL="http://localhost:3100/api/v1"
```

### Check 4: Development Mode
In development, CSRF is more lenient. If you want to disable it completely for testing:

Update `src/middleware/csrf.ts`:
```typescript
if (env.NODE_ENV === "development") {
  return next(); // Skip CSRF in dev
}
```

## Manual Test

Open browser console and run:
```javascript
// Check if CSRF cookie exists
document.cookie.split(';').find(c => c.trim().startsWith('csrf-token='))

// Make a test request
fetch('http://localhost:3100/api/v1/auth/profile', {
  credentials: 'include',
  headers: {
    'X-CSRF-Token': document.cookie.split(';').find(c => c.trim().startsWith('csrf-token='))?.split('=')[1] || ''
  }
})
```

---

*The fix is now in place. Restart your frontend dev server if needed.*


