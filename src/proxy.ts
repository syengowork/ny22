import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function applyAdminSecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return res;
}

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isLoginPath = request.nextUrl.pathname === "/admin/login";

  // Fail closed if auth env vars are missing
  if (!url || !anonKey) {
    if (isLoginPath) return applyAdminSecurityHeaders(NextResponse.next());
    return applyAdminSecurityHeaders(
      NextResponse.redirect(new URL("/admin/login", request.url))
    );
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Always validate the JWT with Supabase Auth (never trust getSession() alone)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isLoginPath) {
    const loginUrl = new URL("/admin/login", request.url);
    const redirectRes = NextResponse.redirect(loginUrl);
    for (const cookie of response.cookies.getAll()) {
      redirectRes.cookies.set(cookie);
    }
    return applyAdminSecurityHeaders(redirectRes);
  }

  if (user && isLoginPath) {
    const adminUrl = new URL("/admin", request.url);
    const redirectRes = NextResponse.redirect(adminUrl);
    for (const cookie of response.cookies.getAll()) {
      redirectRes.cookies.set(cookie);
    }
    return applyAdminSecurityHeaders(redirectRes);
  }

  return applyAdminSecurityHeaders(response);
}

export const config = {
  matcher: ["/admin/:path*"],
};