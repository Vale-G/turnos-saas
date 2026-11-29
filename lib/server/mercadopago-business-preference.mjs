// @ts-check

/**
 * @param {string} accessToken
 * @param {Record<string, unknown>} payload
 * @returns {Promise<{ id: string | null, url: string } | null>}
 */
export async function requestBusinessPreference(accessToken, payload) {
  const response = await fetch('https://api.mercadopago.com/checkout/preferences', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  if (!response?.ok) return null

  const preference = await response.json().catch(() => null)
  const url = accessToken.startsWith('TEST-') ? preference?.sandbox_init_point : preference?.init_point
  if (typeof url !== 'string' || !url) return null
  return { id: typeof preference?.id === 'string' ? preference.id : null, url }
}
