import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";

export async function middleware(req: NextRequest) {
  const url = SUPABASE_URL, key = SUPABASE_ANON_KEY;
  let res = NextResponse.next({ request: req });
  const protectedPath = /^\/(dashboard|admin|book)(\/|$)/.test(req.nextUrl.pathname);
  if (!url || !key) {
    if (protectedPath) return NextResponse.redirect(new URL("/setup-required", req.url));
    return res;
  }
  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (protectedPath && !user && !req.nextUrl.pathname.startsWith("/book")) {
    const to = new URL("/login", req.url);
    to.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(to);
  }
  return res;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|api/webhooks|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"] };
