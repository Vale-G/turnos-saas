import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const code = searchParams.get('code')
  const flowId = searchParams.get('sb_flow_id')
  const requested = searchParams.get('next') ?? ''
  const next = requested === '/onboarding' || requested === '/recuperar/restablecer' || requested === '/accesos-equipo' || /^\/reservar\/[a-z0-9-]+$/i.test(requested)
    ? requested : '/dashboard'

  if (code) {
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll: () => cookieStore.getAll(),
          setAll: (toSet: { name: string; value: string; options: CookieOptions }[]) => {
            toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          },
        },
      }
    )
    const result = await supabase.auth.exchangeCodeForSession(code, flowId === null ? undefined : { flowId })
      .catch(() => null)
    if (result?.data.session && !result.error) {
      return new NextResponse(null, { status: 307, headers: { Location: next } })
    }
  }

  return new NextResponse(null, { status: 307, headers: { Location: '/login?error=oauth' } })
}
