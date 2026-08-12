// middleware.ts  (root of project)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_ROUTES = [
  '/dashboard',
  '/messages',
  '/profile',
  '/manager',
  '/influencer',
  '/brand',
];

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  const isProtected = PROTECTED_ROUTES.some((route) =>
    pathname.startsWith(route)
  );

  const isAuthRoute = pathname.startsWith('/login') || pathname.startsWith('/signup');

  // ✅ Pass public routes through immediately without any Supabase connection or getUser() API calls
  if (!isProtected && !isAuthRoute) {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          // ✅ Critical: must re-create supabaseResponse AFTER updating cookies
          // so that Set-Cookie headers are forwarded to the browser.
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // ✅ IMPORTANT: Always call getUser() — this refreshes the session token
  // if it's expired, and ensures cookies are written via setAll() above.
  // Never skip this call; it's what keeps the navbar in sync.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect logged-in users away from login/signup routes to their respective dashboards
  if (user && isAuthRoute) {
    // Check membership against managers table directly rather than trusting client JWT
    const { data: isManagerRpc } = await supabase.rpc("is_manager", { p_user_id: user.id });
    let isManagerUser = !!isManagerRpc;
    if (!isManagerUser) {
      const { data: managerRow } = await supabase
        .from("managers")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      isManagerUser = !!managerRow;
    }

    const { data: userRow } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const role = userRow?.role;
    const redirectUrl = request.nextUrl.clone();

    if (isManagerUser || role === "manager") {
      redirectUrl.pathname = "/manager/dashboard";
    } else if (role === "brand" || role === "business") {
      redirectUrl.pathname = "/brand/profile";
    } else if (role === "influencer") {
      redirectUrl.pathname = "/influencer/profile";
    } else {
      redirectUrl.pathname = "/dashboard";
    }

    const redirectResponse = NextResponse.redirect(redirectUrl);
    // Forward the cookies from supabaseResponse to the redirectResponse
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value, {
        path: cookie.path,
        domain: cookie.domain,
        maxAge: cookie.maxAge,
        expires: cookie.expires,
        secure: cookie.secure,
        httpOnly: cookie.httpOnly,
        sameSite: cookie.sameSite,
      });
    });
    return redirectResponse;
  }

  // Not logged in + protected route → redirect to login
  if (!user) {
    if (isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirectTo', pathname);
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  // ✅ Secure Role-based route constraints
  // Check manager membership directly against the managers table / is_manager function
  if (pathname.startsWith('/manager')) {
    const { data: isManagerRpc } = await supabase.rpc("is_manager", { p_user_id: user.id });
    let isManagerUser = !!isManagerRpc;
    if (!isManagerUser) {
      const { data: managerRow } = await supabase
        .from("managers")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();
      isManagerUser = !!managerRow;
    }

    if (!isManagerUser) {
      const url = request.nextUrl.clone();
      url.pathname = '/dashboard';
      return NextResponse.redirect(url);
    }
  }

  const role = user?.user_metadata?.role;

  // /influencer -> influencer only for dashboard/profile paths
  const isInfluencerDashboardPath =
    pathname.startsWith('/influencer/profile') ||
    pathname.startsWith('/influencer/dashboard');

  if (isInfluencerDashboardPath && role !== 'influencer') {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }

  // ✅ Return supabaseResponse (not NextResponse.next()) so that
  // any Set-Cookie headers written by setAll() are included in the response.
  return supabaseResponse;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/messages/:path*',
    '/profile/:path*',
    '/manager/:path*',
    '/influencer/:path*',
    '/brand/:path*',
    '/login',
    '/signup',
  ],
};