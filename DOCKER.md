# Docker Setup Guide - Frontend

This guide explains how to run the NanoTask frontend using Docker.

## Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+

## Quick Start

### Option 1: Full Stack (Recommended)

Run the entire stack (frontend + backend + database + redis) from the project root:

```bash
# From project root
cd /home/codet/projects/nanoTask

# Create .env file (see env.docker.example)
cp task-manager-backend/env.docker.example .env
# Edit .env with your configuration

# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f frontend
```

### Option 2: Frontend Only

Run only the frontend (requires backend to be running separately):

```bash
cd task-manager-frontend

# Create .env.local file
cp env.docker.example .env.local
# Edit .env.local with your backend URL

# Build and start
docker-compose up -d
```

## Environment Variables

The frontend requires the following environment variables (must be prefixed with `NEXT_PUBLIC_`):

### Required Variables

```env
# Backend API URL (with /api/v1 for versioned API)
NEXT_PUBLIC_API_BASE_URL=http://localhost:3100/api/v1

# Socket.io Configuration
NEXT_PUBLIC_SOCKET_SERVER=http://localhost:3100
NEXT_PUBLIC_SOCKET_PATH=/socket.io
```

### Docker Compose Configuration

When using Docker Compose, you can set these in the root `.env` file:

```env
# For external access (browser)
NEXT_PUBLIC_API_BASE_URL=http://localhost:3100/api/v1
NEXT_PUBLIC_SOCKET_SERVER=http://localhost:3100

# Or for internal Docker network (if frontend needs to call backend internally)
# NEXT_PUBLIC_API_BASE_URL=http://backend:3100/api/v1
# NEXT_PUBLIC_SOCKET_SERVER=http://backend:3100
```

**Important Notes:**
- `NEXT_PUBLIC_*` variables are embedded at build time
- For Docker, you can pass them as build args or runtime environment variables
- Runtime environment variables work for Next.js 15, but build args are more reliable

## Building the Image

### Build from Frontend Directory

```bash
cd task-manager-frontend
docker build -t nanotask-frontend .
```

### Build with Custom Environment Variables

```bash
docker build \
  --build-arg NEXT_PUBLIC_API_BASE_URL=http://localhost:3100/api/v1 \
  --build-arg NEXT_PUBLIC_SOCKET_SERVER=http://localhost:3100 \
  --build-arg NEXT_PUBLIC_SOCKET_PATH=/socket.io \
  -t nanotask-frontend .
```

## Running the Container

### Run with Docker Compose (Recommended)

```bash
# From project root
docker-compose up -d frontend

# Or from frontend directory (if you have a local docker-compose.yml)
docker-compose up -d
```

### Run with Docker

```bash
docker run -d \
  -p 3000:3000 \
  -e NEXT_PUBLIC_API_BASE_URL=http://localhost:3100/api/v1 \
  -e NEXT_PUBLIC_SOCKET_SERVER=http://localhost:3100 \
  -e NEXT_PUBLIC_SOCKET_PATH=/socket.io \
  --name nanotask-frontend \
  nanotask-frontend
```

## Dockerfile Details

The Dockerfile uses a multi-stage build:

1. **deps stage**: Installs all dependencies
2. **builder stage**: Builds the Next.js application with standalone output
3. **runner stage**: Minimal production image with only necessary files

### Standalone Output

The Next.js config is set to use `output: "standalone"` which:
- Creates a minimal production build
- Includes only necessary files
- Reduces image size significantly
- Improves startup time

## Health Checks

The frontend includes a health check that verifies the application is running:

```bash
# Check health status
docker-compose ps frontend

# View health check logs
docker inspect nanotask-frontend | grep -A 10 Health
```

## Logs

View frontend logs:

```bash
# All logs
docker-compose logs frontend

# Follow logs
docker-compose logs -f frontend

# Last 100 lines
docker-compose logs --tail=100 frontend
```

## Accessing the Application

Once running, the frontend will be available at:
- **URL**: `http://localhost:3000`
- **Port**: Configurable via `FRONTEND_PORT` in `.env`

## Development

For development, you may want to mount your source code:

```yaml
# Add to frontend service in docker-compose.yml
volumes:
  - ./src:/app/src
  - ./public:/app/public
  - /app/node_modules
  - /app/.next
```

Then run in development mode:

```bash
docker-compose run --rm frontend npm run dev
```

## Troubleshooting

### Build Fails

1. **Check Node version**: Ensure you're using Node 20+
2. **Clear cache**: `docker-compose build --no-cache frontend`
3. **Check logs**: `docker-compose build frontend 2>&1 | tee build.log`

### Environment Variables Not Working

1. **Rebuild image**: Environment variables prefixed with `NEXT_PUBLIC_` are embedded at build time
2. **Check build args**: Ensure build args are passed correctly
3. **Verify runtime**: For Next.js 15, runtime env vars should work, but build args are more reliable

### Cannot Connect to Backend

1. **Check backend is running**: `docker-compose ps backend`
2. **Verify URLs**: Ensure `NEXT_PUBLIC_API_BASE_URL` points to the correct backend
3. **Check network**: Ensure both services are on the same Docker network
4. **CORS issues**: Verify backend `CLIENT_URL` includes frontend URL

### Port Already in Use

Change the port in `.env`:

```env
FRONTEND_PORT=3001
```

### Build Takes Too Long

1. **Use build cache**: Docker will cache layers automatically
2. **Multi-stage build**: Already optimized for caching
3. **Skip unnecessary steps**: The Dockerfile is already optimized

## Production Considerations

### Security

1. **Environment Variables**: Never commit `.env` files
2. **Build Args**: Use build args for sensitive data or use secrets management
3. **HTTPS**: Use a reverse proxy (nginx/traefik) for HTTPS in production

### Performance

1. **Standalone Output**: Already enabled for optimal performance
2. **Image Size**: Multi-stage build minimizes final image size
3. **Caching**: Enable Docker layer caching in CI/CD

### Deployment

1. **Build on CI/CD**: Build the image in your CI/CD pipeline
2. **Tag versions**: Tag images with version numbers
3. **Health checks**: Already configured for orchestration platforms
4. **Resource limits**: Set appropriate CPU/memory limits

Example production docker-compose.yml additions:

```yaml
services:
  frontend:
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M
    restart: always
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

## Cleanup

Remove the frontend container:

```bash
docker-compose down frontend
```

Remove all containers, networks, and volumes:

```bash
docker-compose down -v
```

## NPM Scripts

The frontend includes Docker-related npm scripts:

```bash
# Build Docker image
npm run docker:build

# Start container
npm run docker:up

# Stop container
npm run docker:down

# View logs
npm run docker:logs

# Access shell
npm run docker:shell
```

## Integration with Backend

When running the full stack:

1. **Backend URL**: Use `http://backend:3100` for internal Docker network communication
2. **External Access**: Use `http://localhost:3100` for browser access
3. **CORS**: Backend must allow frontend origin in `CLIENT_URL`

The root `docker-compose.yml` handles this automatically by:
- Setting up a shared network
- Configuring service dependencies
- Exposing ports correctly

