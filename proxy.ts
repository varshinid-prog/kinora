import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { readSupabasePublicConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  const config = readSupabasePublicConfig();
  if (!config) return NextResponse.next({ request });

  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  try {
    const { data, error } = await supabase.auth.getClaims();
    const isWorkspaceRoute = request.nextUrl.pathname.startsWith("/therapist/")
      || request.nextUrl.pathname === "/therapist"
      || request.nextUrl.pathname.startsWith("/patient/")
      || request.nextUrl.pathname === "/patient";

    if (isWorkspaceRoute && (error || !data?.claims)) {
      const loginResponse = NextResponse.redirect(new URL("/login", request.url));
      for (const cookie of response.cookies.getAll()) loginResponse.cookies.set(cookie);
      return loginResponse;
    }
  } catch {
    // The server-side account check reports service failures without exposing workspace data.
  }

  return response;
}

export const config = {
  matcher: ["/login", "/therapist/:path*", "/patient/:path*"],
};
