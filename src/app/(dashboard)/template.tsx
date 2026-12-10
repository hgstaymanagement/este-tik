import { ViewTransition } from "react";

/**
 * Templates remount on navigation, unlike the persistent dashboard layout.
 * That gives every dashboard page change a native View Transition boundary.
 */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="estate-page-enter" exit="estate-page-exit" default="none">
      {children}
    </ViewTransition>
  );
}
