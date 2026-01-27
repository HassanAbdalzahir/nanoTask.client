#!/bin/bash
# Build script that only shows errors, filters out warnings

echo "Building frontend (showing errors only)..."
npm run build 2>&1 | grep -E "(Error|error|Failed|✗)" | grep -v "Warning" | grep -v "warning"

BUILD_EXIT_CODE=${PIPESTATUS[0]}

if [ $BUILD_EXIT_CODE -eq 0 ]; then
  echo "✓ Build succeeded (warnings were ignored)"
  exit 0
else
  echo "✗ Build failed due to errors"
  exit $BUILD_EXIT_CODE
fi
