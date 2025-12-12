export default function TaskDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Header is already included in the parent tasks/layout.tsx
  return <>{children}</>;
}

