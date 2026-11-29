'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { getOAuthRedirectUrl, supabase } from '@/lib/supabase'

export default function RegistroEmpleado() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const router = useRouter()

  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      const { data, error } = await supabase.auth.signUp({
        email: String(fields.get('email') ?? '').trim(),
        password: String(fields.get('password') ?? ''),
        options: { emailRedirectTo: getOAuthRedirectUrl('/auth/callback?next=/accesos-equipo') },
      })
      if (error) setMessage('No pudimos crear la cuenta. Revisá los datos o intentá iniciar sesión.')
      else if (data.session) router.replace('/accesos-equipo')
      else setMessage('Revisá tu correo para confirmar la cuenta y abrir la invitación.')
    } catch {
      setMessage('No pudimos conectar. Intentá nuevamente.')
    } finally {
      setBusy(false)
    }
  }

  return <main className="mx-auto max-w-md space-y-5 px-4 py-8 text-product-ink">
    <h1 className="text-3xl font-black">Crear cuenta de empleado</h1>
    <p>Usá el correo al que el comercio dirigió la invitación.</p>
    <form onSubmit={register} className="space-y-4">
      <label className="block">Correo electrónico
        <input name="email" type="email" required autoComplete="email" className="mt-1 block w-full rounded border border-product-line bg-product-bg p-3" />
      </label>
      <label className="block">Contraseña nueva
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="mt-1 block w-full rounded border border-product-line bg-product-bg p-3" />
      </label>
      <button disabled={busy} className="min-h-11 rounded border border-product-line px-4">
        {busy ? 'Creando cuenta…' : 'Crear cuenta'}
      </button>
    </form>
    {message && <p role="status">{message}</p>}
    <Link href="/login?next=/accesos-equipo" className="underline">Ya tengo cuenta</Link>
  </main>
}
