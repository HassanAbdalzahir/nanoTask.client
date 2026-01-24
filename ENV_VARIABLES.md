# Frontend Environment Variables

## Required Environment Variables

### Client-Side (NEXT_PUBLIC_*)
These variables are exposed to the browser and must be prefixed with `NEXT_PUBLIC_`.

#### 1. NEXT_PUBLIC_API_BASE_URL
**Required:** Yes  
**Description:** Backend API base URL for axios requests  
**Default:** `http://localhost:3100/api/v1`  
**Usage:** Used in `src/lib/axios.ts` for all API calls

**Examples:**
```env
# Development
NEXT_PUBLIC_API_BASE_URL=http://localhost:3100/api/v1

# Production
NEXT_PUBLIC_API_BASE_URL=https://api.yourdomain.com/api/v1
```

#### 2. NEXT_PUBLIC_SOCKET_SERVER
**Required:** Yes  
**Description:** Socket.io server URL for real-time features  
**Default:** `http://localhost:4000` (Note: Should match backend port, typically 3100)  
**Usage:** Used in `src/lib/socket.ts` for Socket.io connections

**Examples:**
```env
# Development
NEXT_PUBLIC_SOCKET_SERVER=http://localhost:3100

# Production
NEXT_PUBLIC_SOCKET_SERVER=https://api.yourdomain.com
```

#### 3. NEXT_PUBLIC_SOCKET_PATH
**Required:** No (has default)  
**Description:** Socket.io connection path  
**Default:** `/socket.io`  
**Usage:** Used in `src/lib/socket.ts`

**Example:**
```env
NEXT_PUBLIC_SOCKET_PATH=/socket.io
```

### Server-Side Only (No NEXT_PUBLIC_ prefix)
These variables are only used in Next.js API routes (server-side) and are NOT exposed to the browser.

#### 4. BACKEND_URL
**Required:** Yes (for Docker/production)  
**Description:** Backend URL for server-side API routes (Next.js API routes)  
**Default:** `http://backend:3100` (Docker) or `http://localhost:3100` (local)  
**Usage:** Used in `src/utils/apiProxy.ts` and `src/app/api/**/route.ts` files

**Examples:**
```env
# Docker/Production (use service name)
BACKEND_URL=http://backend:3100

# Local Development
BACKEND_URL=http://localhost:3100

# Production with domain
BACKEND_URL=https://api.yourdomain.com
```

#### 5. NODE_ENV
**Required:** No (auto-set by Next.js)  
**Description:** Node environment (development/production)  
**Default:** `development` (dev server) or `production` (build)  
**Usage:** Used for conditional logic in `apiProxy.ts`

---

## Complete .env.local Example

### Development (Local)
```env
# Client-Side Variables (exposed to browser)
NEXT_PUBLIC_API_BASE_URL=http://localhost:3100/api/v1
NEXT_PUBLIC_SOCKET_SERVER=http://localhost:3100
NEXT_PUBLIC_SOCKET_PATH=/socket.io

# Server-Side Variables (Next.js API routes only)
BACKEND_URL=http://localhost:3100
NODE_ENV=development
```

### Production (Docker)
```env
# Client-Side Variables
NEXT_PUBLIC_API_BASE_URL=https://api.yourdomain.com/api/v1
NEXT_PUBLIC_SOCKET_SERVER=https://api.yourdomain.com
NEXT_PUBLIC_SOCKET_PATH=/socket.io

# Server-Side Variables
BACKEND_URL=http://backend:3100
NODE_ENV=production
```

### Production (Standalone/Non-Docker)
```env
# Client-Side Variables
NEXT_PUBLIC_API_BASE_URL=https://api.yourdomain.com/api/v1
NEXT_PUBLIC_SOCKET_SERVER=https://api.yourdomain.com
NEXT_PUBLIC_SOCKET_PATH=/socket.io

# Server-Side Variables
BACKEND_URL=https://api.yourdomain.com
NODE_ENV=production
```

---

## Where Each Variable is Used

| Variable | Used In | Purpose |
|----------|---------|---------|
| `NEXT_PUBLIC_API_BASE_URL` | `src/lib/axios.ts` | Base URL for all API requests from client |
| `NEXT_PUBLIC_SOCKET_SERVER` | `src/lib/socket.ts` | Socket.io server URL |
| `NEXT_PUBLIC_SOCKET_PATH` | `src/lib/socket.ts` | Socket.io connection path |
| `BACKEND_URL` | `src/utils/apiProxy.ts`<br>`src/app/api/**/route.ts` | Server-side proxy to backend |
| `NODE_ENV` | `src/utils/apiProxy.ts` | Environment detection |

---

## Important Notes

### NEXT_PUBLIC_ Prefix
- **Required** for client-side variables
- These variables are **bundled into the JavaScript** and exposed to the browser
- **Never put secrets** in `NEXT_PUBLIC_` variables
- Changes require **restarting the dev server**

### Server-Side Variables
- `BACKEND_URL` is **NOT** prefixed with `NEXT_PUBLIC_`
- Only accessible in Next.js API routes (server-side)
- Safe for internal URLs (like Docker service names)

### File Locations
- **Development:** `.env.local` (gitignored, local only)
- **Production:** Set in hosting platform or Docker environment

### Port Numbers
- Backend typically runs on port **3100** (not 4000)
- Make sure `NEXT_PUBLIC_SOCKET_SERVER` uses the correct port
- Default in socket.ts is `4000` but should be `3100` to match backend

---

## Quick Setup

1. **Create `.env.local` file:**
   ```bash
   cd task-manager-frontend
   touch .env.local
   ```

2. **Add required variables:**
   ```env
   NEXT_PUBLIC_API_BASE_URL=http://localhost:3100/api/v1
   NEXT_PUBLIC_SOCKET_SERVER=http://localhost:3100
   NEXT_PUBLIC_SOCKET_PATH=/socket.io
   BACKEND_URL=http://localhost:3100
   ```

3. **Restart dev server:**
   ```bash
   npm run dev
   ```

---

## Docker Configuration

In `docker-compose.yml`, these are set as:
```yaml
environment:
  NEXT_PUBLIC_API_BASE_URL: ${NEXT_PUBLIC_API_BASE_URL:-http://localhost:3100/api/v1}
  NEXT_PUBLIC_SOCKET_SERVER: ${NEXT_PUBLIC_SOCKET_SERVER:-http://localhost:3100}
  NEXT_PUBLIC_SOCKET_PATH: ${NEXT_PUBLIC_SOCKET_PATH:-/socket.io}
  BACKEND_URL: ${BACKEND_URL:-http://backend:3100}
```

---

*Last Updated: 2026-01-24*

