import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import packagesApi from '../lib/packagesApi.js'

function money(value, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(value))
}

function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-razorpay-checkout]')
    if (existing) {
      existing.addEventListener('load', resolve, { once: true })
      existing.addEventListener('error', reject, { once: true })
      return
    }
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.dataset.razorpayCheckout = 'true'
    script.onload = resolve
    script.onerror = reject
    document.body.appendChild(script)
  })
}

export default function PaymentPage() {
  const { reference } = useParams()
  const navigate = useNavigate()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    packagesApi.get(`/bookings/${encodeURIComponent(reference)}`)
      .then(({ data }) => { if (active) setBooking(data.booking) })
      .catch((requestError) => { if (active) setError(requestError.response?.status === 404 ? 'Booking not found.' : 'Booking details could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reference])

  async function startPayment() {
    if (paying || !booking || booking.paymentStatus === 'PAID') return
    setPaying(true)
    setError('')
    setMessage('')
    try {
      const { data: order } = await packagesApi.post('/payments/orders', { bookingReference: booking.reference })
      await loadCheckoutScript()
      if (!window.Razorpay) throw new Error('Razorpay Checkout could not be loaded. Check your connection and try again.')

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Ghumo India',
        description: order.description,
        order_id: order.orderId,
        prefill: order.customer,
        notes: { booking_reference: order.bookingReference },
        theme: { color: '#142B45' },
        handler: async (checkoutResult) => {
          try {
            const { data: verification } = await packagesApi.post('/payments/verify', checkoutResult)
            setBooking(verification.booking)
            if (verification.booking.paymentStatus === 'PAID') setMessage('Payment captured and verified. Your booking is paid.')
            else setMessage('Payment is awaiting Razorpay capture confirmation. This booking is not marked paid yet.')
          } catch (verificationError) {
            const result = verificationError.response?.data
            if (result?.booking) setBooking(result.booking)
            setError(result?.error || 'Payment verification is pending. Your booking will remain unpaid until the server verifies capture.')
          } finally { setPaying(false) }
        },
        modal: { ondismiss: () => { setPaying(false); setMessage('Checkout closed. No payment was confirmed; you can continue or retry.') } },
      })

      checkout.on('payment.failed', async (event) => {
        const paymentId = event?.error?.metadata?.payment_id
        const gatewayOrderId = event?.error?.metadata?.order_id || order.orderId
        if (!paymentId) {
          setError('Razorpay reported a failed payment, but could not provide an ID to verify it. Check status before retrying.')
          setPaying(false)
          return
        }
        try {
          const { data } = await packagesApi.post('/payments/failure', { razorpay_order_id: gatewayOrderId, razorpay_payment_id: paymentId })
          setBooking(data.booking)
          setError(data.booking.paymentStatus === 'FAILED' ? 'Payment failed. You can retry securely.' : 'Razorpay is still processing this payment. Wait for its status before retrying.')
        } catch (failureError) {
          setError(failureError.response?.data?.error || 'Payment status could not be confirmed. Your booking will not be marked paid.')
        } finally { setPaying(false) }
      })
      checkout.open()
    } catch (requestError) {
      setError(requestError.response?.data?.error || requestError.message || 'Payment could not be started. Please retry.')
      setPaying(false)
    }
  }

  if (loading) return <main className="booking-loading" role="status">Loading payment details…</main>
  if (!booking) return <main className="booking-page"><p role="alert" className="booking-error">{error || 'Booking not found.'}</p><Link className="booking-secondary-button" to="/account/bookings">Booking history</Link></main>

  const paid = booking.paymentStatus === 'PAID'
  const canPay = booking.status === 'CONFIRMED' && !paid
  return <main className="booking-page payment-page">
    <Link className="package-back-link" to={`/account/bookings/${encodeURIComponent(booking.reference)}`}>← Booking details</Link>
    <header className="booking-heading"><p className="eyebrow">SECURE TEST PAYMENT</p><h1>{paid ? 'Payment verified.' : 'Complete your payment.'}</h1><p>{booking.packageTitle} · Booking {booking.reference}</p></header>
    <section className="booking-panel payment-summary-panel"><div className="booking-status-row"><span className={`booking-payment-status booking-payment-${booking.paymentStatus.toLowerCase()}`}>{booking.paymentStatus === 'PAID' ? 'Paid' : booking.paymentStatus === 'PENDING' ? 'Payment pending' : booking.paymentStatus === 'FAILED' ? 'Payment failed' : 'Unpaid'}</span></div><h2>{money(booking.totalAmount, booking.currency)}</h2><p>Booking total · {booking.travellerCount} {booking.travellerCount === 1 ? 'traveller' : 'travellers'}</p><p>Razorpay checkout runs in test mode. No live payment credentials are accepted by this integration.</p>
      {error && <p className="booking-error" role="alert">{error}</p>}{message && <p className="payment-info-message" role="status">{message}</p>}
      {paid ? <p className="booking-payment-note"><strong>Server verified payment capture.</strong> Transaction is recorded against this booking.</p> : canPay ? <><button className="booking-primary-button payment-submit-button" type="button" disabled={paying} onClick={startPayment}>{paying ? 'Opening secure checkout…' : booking.paymentStatus === 'FAILED' ? 'Retry payment' : booking.paymentStatus === 'PENDING' ? 'Continue payment' : 'Pay securely with Razorpay'}</button><p className="payment-security-note">The API secret stays on the server. Booking status changes to Paid only after server verification confirms capture.</p></> : <p className="booking-payment-note">This booking is {booking.status.toLowerCase()} and cannot be paid online.</p>}
      <Link to="/account/bookings" className="account-bookings-link">Return to booking history <span aria-hidden="true">→</span></Link>
    </section>
  </main>
}
