import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createUserServerClient } from '@/lib/server/supabase'
import { validUuid } from '@/lib/server/public-booking'

async function acceptAssignment(form: FormData) {
  'use server'
  const professional = form.get('professional')
  if (!validUuid(professional)) redirect('/accesos-equipo?estado=error')
  const supabase = await createUserServerClient()
  const { error } = await supabase.rpc('turnly_accept_staff_assignment', { professional })
  redirect(error ? '/accesos-equipo?estado=error' : '/turnos')
}

export default async function TeamAccess({ searchParams }: { searchParams: Promise<{ estado?: string }> }) {
  const supabase = await createUserServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?next=/accesos-equipo')
  const [{ data, error }, params] = await Promise.all([
    supabase.rpc('turnly_pending_staff_assignments'),
    searchParams,
  ])
  const invitations: { staff_id: string; professional: string; business: string }[] = data ?? []

  return <main className="mx-auto max-w-lg space-y-5 px-4 py-8 text-product-ink">
    <h1 className="text-3xl font-black">Accesos de equipo</h1>
    {params.estado === 'error' && <p role="alert">No pudimos aceptar la invitación. Comprobá que siga vigente y que tu cuenta esté disponible para el equipo.</p>}
    {error && <p role="alert">No pudimos cargar las invitaciones. <Link href="/accesos-equipo" className="underline">Reintentar</Link></p>}
    {!error && invitations.length === 0 && <p>No hay invitaciones vigentes para el correo de esta cuenta.</p>}
    {invitations.map(invitation => <form action={acceptAssignment} key={invitation.staff_id}
      className="space-y-3 rounded-2xl border border-product-line bg-product-subtle p-4">
      <p className="font-bold">{invitation.business}</p>
      <p className="text-sm text-product-muted">Agenda de {invitation.professional}</p>
      <input type="hidden" name="professional" value={invitation.staff_id} />
      <button className="min-h-11 rounded-xl border border-product-line px-4">Aceptar invitación</button>
    </form>)}
    <Link href="/turnos" className="underline">Ir a la agenda</Link>
  </main>
}
