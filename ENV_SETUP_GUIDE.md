# Frontend Environment Variables Setup Guide

## Quick Start

1. **Create `.env.local` file:**
   ```bash
   cd task-manager-frontend
   cp .env.example .env.local
   ```

2. **Update with your backend URL** (if different from defaults)

3. **Restart the dev server** after making changes

---

## Required Variables

### NEXT_PUBLIC_API_BASE_URL
Backend API base URL. Should point to your backend server.

**Development:**
```env
NEXT_PUBLIC_API_BASE_URL="http://localhost:3100/api/v1"
```

**Production:**
```env
NEXT_PUBLIC_API_BASE_URL="https://api.yourdomain.com/api/v1"
```

**Note:** 
- Use `/api/v1` for the new versioned API
- Or `/api` for legacy compatibility
- Must include the `/api` or `/api/v1` prefix

---

### NEXT_PUBLIC_SOCKET_SERVER
Socket.io server URL for real-time features.

**Development:**
```env
NEXT_PUBLIC_SOCKET_SERVER="http://localhost:3100"
```

**Production:**
```env
NEXT_PUBLIC_SOCKET_SERVER="https://api.yourdomain.com"
```

**Note:**
- Should match your backend server URL
- No `/api` or path prefix needed (just the base URL)

---

### NEXT_PUBLIC_SOCKET_PATH
Socket.io connection path.

**Default:**
```env
NEXT_PUBLIC_SOCKET_PATH="/socket.io"
```

**Note:**
- Usually doesn't need to change
- Must match backend `SOCKET_PATH` setting

---

## Complete .env.local Example

### Development
```env
# Backend API URL (with /api/v1 for versioned API)
NEXT_PUBLIC_API_BASE_URL="http://localhost:3100/api/v1"

# Socket.io Configuration
NEXT_PUBLIC_SOCKET_SERVER="http://localhost:3100"
NEXT_PUBLIC_SOCKET_PATH="/socket.io"
```

### Production
```env
# Backend API URL
NEXT_PUBLIC_API_BASE_URL="https://api.yourdomain.com/api/v1"

# Socket.io Configuration
NEXT_PUBLIC_SOCKET_SERVER="https://api.yourdomain.com"
NEXT_PUBLIC_SOCKET_PATH="/socket.io"
```

---

## Important Notes

### Next.js Environment Variables
- **Must be prefixed with `NEXT_PUBLIC_`** to be accessible in the browser
- **File name**: Use `.env.local` (not `.env`) for local development
- **Restart required**: Changes to `.env.local` require restarting the dev server
- **Public**: These variables are exposed to the browser (client-side)
- **No secrets**: Never put sensitive data here (API keys, secrets, etc.)

### File Locations
- **Development**: `.env.local` (gitignored)
- **Production**: Set in your hosting platform (Vercel, Netlify, etc.)

### API Versioning
The backend now supports:
- `/api/v1/...` - New versioned API (recommended)
- `/api/...` - Legacy API (still works)

Update `NEXT_PUBLIC_API_BASE_URL` to use `/api/v1` for the new API.

---

## Setup Steps

### 1. Create .env.local
```bash
cd task-manager-frontend
cp .env.example .env.local
```

### 2. Update Values
Edit `.env.local` and set:
- `NEXT_PUBLIC_API_BASE_URL` - Your backend URL with `/api/v1`
- `NEXT_PUBLIC_SOCKET_SERVER` - Your backend URL (no path)
- `NEXT_PUBLIC_SOCKET_PATH` - Usually `/socket.io` (default)

### 3. Restart Dev Server
```bash
npm run dev
```

---

## Troubleshooting

### "API request failed" or CORS errors
- Check `NEXT_PUBLIC_API_BASE_URL` matches your backend
- Verify backend `CLIENT_URL` includes your frontend URL
- Check backend CORS settings

### "Socket connection failed"
- Verify `NEXT_PUBLIC_SOCKET_SERVER` matches backend URL
- Check `NEXT_PUBLIC_SOCKET_PATH` matches backend `SOCKET_PATH`
- Ensure backend Socket.io is running

### "Environment variable not found"
- Make sure variable name starts with `NEXT_PUBLIC_`
- Use `.env.local` (not `.env`)
- Restart the dev server after changes

### Variables not updating
- Restart the Next.js dev server
- Clear browser cache
- Check file is named `.env.local` (not `.env`)

---

## Production Deployment

### Vercel
1. Go to Project Settings → Environment Variables
2. Add each variable:
   - `NEXT_PUBLIC_API_BASE_URL`
   - `NEXT_PUBLIC_SOCKET_SERVER`
   - `NEXT_PUBLIC_SOCKET_PATH`

### Netlify
1. Go to Site Settings → Environment Variables
2. Add each variable with `NEXT_PUBLIC_` prefix

### Other Platforms
Set environment variables in your hosting platform's dashboard.

---

## Quick Reference

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| NEXT_PUBLIC_API_BASE_URL | ✅ Yes | http://localhost:3100/api | Backend API URL |
| NEXT_PUBLIC_SOCKET_SERVER | ✅ Yes | http://localhost:3100 | Socket.io server URL |
| NEXT_PUBLIC_SOCKET_PATH | No | /socket.io | Socket.io path |

---

## Migration Notes

### Current State
- Frontend currently uses `localStorage` for tokens
- API calls use `/api` (legacy)

### Future Migration (Cookie-based Auth)
When migrating to cookie-based authentication:
- Tokens will be in httpOnly cookies (automatic)
- Frontend won't need to manage tokens manually
- Update axios interceptor to work with cookies
- Remove localStorage token management

---

*Last Updated: Current Session*

