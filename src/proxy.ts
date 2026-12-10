import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Protected pages are authoritatively checked in the dashboard layout and
  // protected route handlers. Keep the proxy only for the login-page shortcut
  // (signed-in visitors go straight to /dashboard) so normal page requests do
  // not wait for a second remote auth validation.
  matcher: ["/login"],
};
