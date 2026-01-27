# Build Configuration Guide

## Skipping Warnings in Build

**Next.js automatically ignores warnings during builds** - only errors will cause the build to fail. This is the default behavior.

### How It Works

- ✅ **Errors** (TypeScript type errors, ESLint errors like unused vars, `any` types) → **FAIL the build**
- ⚠️ **Warnings** (React Hook dependencies, image optimization suggestions) → **Shown but IGNORED** (build succeeds)

## Build Commands

### Standard Build (Shows warnings but ignores them)
```bash
npm run build
```
This is the default Next.js behavior - warnings are displayed but don't fail the build.

### Build with Errors Only (Filters out warnings)
```bash
npm run build:errors-only
```
This script filters the output to show only errors, making it easier to see what's actually failing.

### Production/Server Build
```bash
npm run build
```
Same behavior - warnings are ignored, only errors fail the build.

## Configuration Files

### 1. `next.config.ts`
```typescript
eslint: {
  ignoreDuringBuilds: false, // false = check for errors (warnings auto-ignored)
},
typescript: {
  ignoreBuildErrors: false, // false = check for errors (warnings auto-ignored)
},
```

**Note:** Next.js treats warnings differently from errors automatically. You don't need special configuration to ignore warnings.

### 2. `eslint.config.mjs`
- Rules set to `"error"` → Will fail the build
- Rules set to `"warn"` → Won't fail the build (shown but ignored)

## To Completely Ignore Errors (⚠️ Not Recommended)

**Only use this for debugging!** Modify `next.config.ts`:

```typescript
eslint: {
  ignoreDuringBuilds: true, // ⚠️ Ignores ALL ESLint issues (errors + warnings)
},
typescript: {
  ignoreBuildErrors: true, // ⚠️ Ignores ALL TypeScript errors
},
```

**Warning:** This should only be used temporarily. Production builds should always check for errors.

## Summary

| Issue Type | Build Behavior | Example |
|------------|---------------|---------|
| **Error** | ❌ Fails build | `@typescript-eslint/no-explicit-any`, unused imports |
| **Warning** | ✅ Build succeeds | `react-hooks/exhaustive-deps`, `@next/next/no-img-element` |

**Current Status:** Your build is configured correctly. Warnings are automatically ignored by Next.js.
