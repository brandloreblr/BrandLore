// src/app/auth/callback/route.ts
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = searchParams.get('next') ?? '/profile'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      // Fetch authenticated user to verify role metadata
      const { data: { user } } = await supabase.auth.getUser()
      const role = user?.user_metadata?.role

      // If the user registered as an influencer, redirect them to complete their profile
      const nextUrl =
        role === 'influencer' ? '/influencer/profile/edit' :
          role === 'freelancer' ? `/profile/${user?.id}` :
            role === 'brand' || role === 'business' ? '/brand/profile' :
              role === 'manager' ? '/manager/dashboard' :
                next 

      const forwardedHost = request.headers.get('x-forwarded-host')
      const isLocalEnv = process.env.NODE_ENV === 'development'

      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${nextUrl}`)
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${nextUrl}`)
      } else {
        return NextResponse.redirect(`${origin}${nextUrl}`)
      }
    }
  }

  return NextResponse.redirect(`${origin}/login?error=Could not authenticate`)
}