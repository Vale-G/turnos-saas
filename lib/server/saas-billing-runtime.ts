import 'server-only'
import { createAdminClient } from '@/lib/server/supabase'
import { sandboxBillingConfig, subscriptionClient, type Config, type Delivery, type Rpc } from '@/lib/server/mercadopago-saas'

export function billingConfig(): Config | null {
  return sandboxBillingConfig(process.env)
}

export function billingRuntime(config: Config) {
  const client = createAdminClient()
  const rpc: Rpc = async (name, args) => {
    const { error, data } = await client.rpc(name, args)
    if (error) throw new Error('No se pudo conciliar la suscripción')
    return data
  }
  const provider = subscriptionClient(config, rpc)
  async function deliver(event: Delivery) {
    const outcome = await provider.process(event.topic, event.provider_id).catch(() => 'pending' as const)
    await rpc('turnly_saas_finish', { event_topic: event.topic, resource: event.provider_id, generation: event.revision, result: outcome })
    return outcome
  }
  return { rpc, provider, deliver }
}
