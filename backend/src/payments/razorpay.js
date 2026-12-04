const RAZORPAY_API = 'https://api.razorpay.com/v1'

export class PaymentConfigurationError extends Error {
  constructor(message = 'Razorpay test credentials are not configured on the server.') {
    super(message)
    this.name = 'PaymentConfigurationError'
  }
}

export class RazorpayRequestError extends Error {
  constructor(status) {
    super('Razorpay could not complete the payment request.')
    this.name = 'RazorpayRequestError'
    this.status = status
  }
}

function getConfig() {
  const mode = (process.env.RAZORPAY_MODE || 'test').trim().toLowerCase()
  const keyId = process.env.RAZORPAY_KEY_ID?.trim()
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim()
  if (mode !== 'test' || !keyId?.startsWith('rzp_test_') || !keySecret) throw new PaymentConfigurationError()
  return { keyId, keySecret }
}

async function request(path, { method = 'GET', body } = {}) {
  const { keyId, keySecret } = getConfig()
  const authorization = Buffer.from(`${keyId}:${keySecret}`).toString('base64')
  let response
  try {
    response = await fetch(`${RAZORPAY_API}${path}`, {
      method,
      headers: { Authorization: `Basic ${authorization}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10000),
    })
  } catch {
    throw new RazorpayRequestError(503)
  }
  if (!response.ok) throw new RazorpayRequestError(response.status)
  try { return await response.json() } catch { throw new RazorpayRequestError(response.status) }
}

export function createRazorpayClient() {
  return {
    publicKeyId() { return getConfig().keyId },
    createOrder(data) { return request('/orders', { method: 'POST', body: data }) },
    fetchPayment(paymentId) { return request(`/payments/${encodeURIComponent(paymentId)}`) },
  }
}
