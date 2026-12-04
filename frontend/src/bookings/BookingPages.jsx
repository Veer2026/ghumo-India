import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import packagesApi from '../lib/packagesApi.js'
import { bookingPrefill } from '../lib/tripSearch.js'

const steps = ['Trip details', 'Travellers', 'Stay & arrival', 'Review']

function todayInIndia() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]))
  return `${values.year}-${values.month}-${values.day}`
}

function asDate(value) {
  if (!value) return '—'
  return new Date(`${String(value).slice(0, 10)}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
}

function money(value, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(value))
}

function BookingError({ children }) {
  return <p className="booking-error" role="alert">{children}</p>
}

export function BookingPage() {
  const { packageSlug } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { travelDate: requestedDate, travellerCount: requestedTravellerCount } = bookingPrefill(searchParams)
  const [packageItem, setPackageItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [travelDate, setTravelDate] = useState(requestedDate)
  const [travellerCount, setTravellerCount] = useState(requestedTravellerCount)
  const [travellers, setTravellers] = useState(() => Array.from({ length: requestedTravellerCount }, () => ({ fullName: '', age: '' })))
  const [hotelPreference, setHotelPreference] = useState('STANDARD')
  const [hotelNotes, setHotelNotes] = useState('')
  const [arrivalMode, setArrivalMode] = useState('RAILWAY_STATION')
  const [arrivalLocation, setArrivalLocation] = useState('')
  const [arrivalReference, setArrivalReference] = useState('')
  const [arrivalAt, setArrivalAt] = useState('')
  const [pickupRequested, setPickupRequested] = useState(false)
  const [pickupDetails, setPickupDetails] = useState('')
  const [dropoffRequested, setDropoffRequested] = useState(false)
  const [dropoffDetails, setDropoffDetails] = useState('')
  const submissionLock = useRef(false)
  const idempotencyKey = useRef(null)

  useEffect(() => {
    let active = true
    packagesApi.get(`/packages/${encodeURIComponent(packageSlug)}`)
      .then(({ data }) => { if (active) setPackageItem(data.package) })
      .catch((requestError) => { if (active) setError(requestError.response?.status === 404 ? 'This package is not available for booking.' : 'Package details could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [packageSlug])

  function setCount(value) {
    const count = Math.max(1, Math.min(20, Number(value) || 1))
    setTravellerCount(count)
    setTravellers((current) => Array.from({ length: count }, (_, index) => current[index] || { fullName: '', age: '' }))
  }

  function updateTraveller(index, field, value) {
    setTravellers((current) => current.map((traveller, travellerIndex) => travellerIndex === index ? { ...traveller, [field]: value } : traveller))
  }

  function continueStep() {
    const form = document.getElementById('booking-form')
    if (!form?.reportValidity()) return
    setError('')
    setStep((current) => Math.min(steps.length - 1, current + 1))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function confirmBooking(event) {
    event.preventDefault()
    if (submissionLock.current) return
    submissionLock.current = true
    setSubmitting(true)
    setError('')
    if (!idempotencyKey.current) idempotencyKey.current = window.crypto.randomUUID()
    const payload = {
      packageId: packageItem.id,
      travelDate,
      travellerCount,
      travellers: travellers.map((traveller) => ({ fullName: traveller.fullName.trim(), age: Number(traveller.age) })),
      hotelPreference,
      hotelNotes,
      arrivalMode,
      arrivalLocation,
      arrivalReference,
      arrivalAt: arrivalAt ? new Date(arrivalAt).toISOString() : null,
      pickupRequested,
      pickupDetails,
      dropoffRequested,
      dropoffDetails,
    }
    try {
      const { data } = await packagesApi.post('/bookings', payload, { headers: { 'Idempotency-Key': idempotencyKey.current } })
      navigate(`/account/bookings/${encodeURIComponent(data.booking.reference)}`, { replace: true })
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Booking could not be confirmed. Please try again.')
    } finally {
      submissionLock.current = false
      setSubmitting(false)
    }
  }

  if (loading) return <main className="booking-loading" role="status">Loading package details…</main>
  if (!packageItem) return <main className="booking-page"><BookingError>{error || 'Package not found.'}</BookingError><Link className="booking-secondary-button" to="/packages">Browse packages</Link></main>

  const totalAmount = Number(packageItem.pricePerPerson) * travellerCount
  return <main className="booking-page">
    <Link className="package-back-link" to={`/packages/${packageItem.slug}`}>← Back to package</Link>
    <header className="booking-heading"><p className="eyebrow">YOUR AYODHYA JOURNEY</p><h1>Complete your <em>booking.</em></h1><p>{packageItem.title} · {packageItem.durationNights} nights / {packageItem.durationDays} days</p></header>
    <ol className="booking-progress" aria-label="Booking progress">{steps.map((label, index) => <li key={label} className={index === step ? 'active' : index < step ? 'complete' : ''}><span>{index < step ? '✓' : index + 1}</span><small>{label}</small></li>)}</ol>
    <form id="booking-form" className="booking-form" onSubmit={confirmBooking}>
      {step === 0 && <section className="booking-panel"><h2>When would you like to travel?</h2><p className="booking-panel-intro">Your selected package is priced per traveller.</p>
        <div className="booking-selected-package"><img src={packageItem.imageUrl} alt={packageItem.imageAlt} /><div><strong>{packageItem.title}</strong><span>{packageItem.destination.name} · {packageItem.durationDays} days</span><b>{money(packageItem.pricePerPerson)} <small>per person</small></b></div></div>
        <div className="booking-field-grid"><label>Travel date<input type="date" min={todayInIndia()} value={travelDate} onChange={(event) => setTravelDate(event.target.value)} required /></label><label>Number of travellers<input type="number" min="1" max="20" value={travellerCount} onChange={(event) => setCount(event.target.value)} required /></label></div>
      </section>}
      {step === 1 && <section className="booking-panel"><h2>Who is travelling?</h2><p className="booking-panel-intro">Enter the details for all {travellerCount} {travellerCount === 1 ? 'traveller' : 'travellers'}.</p>
        <div className="booking-traveller-list">{travellers.map((traveller, index) => <fieldset className="booking-traveller" key={index}><legend>Traveller {index + 1}</legend><label>Full name<input autoComplete="name" maxLength="120" value={traveller.fullName} onChange={(event) => updateTraveller(index, 'fullName', event.target.value)} required minLength="2" /></label><label>Age<input type="number" min="0" max="120" value={traveller.age} onChange={(event) => updateTraveller(index, 'age', event.target.value)} required /></label></fieldset>)}</div>
      </section>}
      {step === 2 && <section className="booking-panel"><h2>Stay and arrival details</h2><p className="booking-panel-intro">Share your preferences so our trip team can prepare for your arrival.</p>
        <label className="booking-full-field">Hotel preference<select value={hotelPreference} onChange={(event) => setHotelPreference(event.target.value)}><option value="BUDGET">Budget</option><option value="STANDARD">Standard</option><option value="PREMIUM">Premium</option></select></label>
        <label className="booking-full-field">Hotel notes (optional)<textarea rows="2" maxLength="500" value={hotelNotes} onChange={(event) => setHotelNotes(event.target.value)} placeholder="Room preference or accessibility needs" /></label>
        <div className="booking-field-grid"><label>Arriving by<select value={arrivalMode} onChange={(event) => setArrivalMode(event.target.value)}><option value="RAILWAY_STATION">Railway station</option><option value="AIRPORT">Airport</option></select></label><label>Airport or station name<input maxLength="180" value={arrivalLocation} onChange={(event) => setArrivalLocation(event.target.value)} required /></label><label>Flight or train number (optional)<input maxLength="80" value={arrivalReference} onChange={(event) => setArrivalReference(event.target.value)} /></label><label>Arrival date and time (optional)<input type="datetime-local" min={`${travelDate}T00:00`} value={arrivalAt} onChange={(event) => setArrivalAt(event.target.value)} /></label></div>
        <fieldset className="booking-transfer-options"><legend>Local transfers</legend><label className="booking-check-row"><input type="checkbox" checked={pickupRequested} onChange={(event) => setPickupRequested(event.target.checked)} />Request pickup</label>{pickupRequested && <label>Pickup details<input minLength="3" maxLength="500" value={pickupDetails} onChange={(event) => setPickupDetails(event.target.value)} required placeholder="Pickup point or instructions" /></label>}<label className="booking-check-row"><input type="checkbox" checked={dropoffRequested} onChange={(event) => setDropoffRequested(event.target.checked)} />Request drop-off</label>{dropoffRequested && <label>Drop-off details<input minLength="3" maxLength="500" value={dropoffDetails} onChange={(event) => setDropoffDetails(event.target.value)} required placeholder="Drop-off point or instructions" /></label>}</fieldset>
      </section>}
      {step === 3 && <section className="booking-panel"><h2>Review and confirm</h2><p className="booking-panel-intro">Check your booking details before confirming.</p>
        <dl className="booking-review-list"><div><dt>Package</dt><dd>{packageItem.title}</dd></div><div><dt>Travel date</dt><dd>{asDate(travelDate)}</dd></div><div><dt>Travellers</dt><dd>{travellerCount}</dd></div><div><dt>Hotel preference</dt><dd>{hotelPreference.charAt(0) + hotelPreference.slice(1).toLowerCase()}</dd></div><div><dt>Arrival</dt><dd>{arrivalMode === 'AIRPORT' ? 'Airport' : 'Railway station'} · {arrivalLocation}{arrivalReference ? ` · ${arrivalReference}` : ''}</dd></div><div><dt>Pickup / drop-off</dt><dd>{pickupRequested ? 'Pickup requested' : 'No pickup'} / {dropoffRequested ? 'Drop-off requested' : 'No drop-off'}</dd></div></dl>
        <div className="booking-price-breakdown"><h3>Price breakdown</h3><div><span>{money(packageItem.pricePerPerson)} × {travellerCount} {travellerCount === 1 ? 'traveller' : 'travellers'}</span><strong>{money(totalAmount, packageItem.currency)}</strong></div><div className="booking-total-row"><span>Total package price</span><strong>{money(totalAmount, packageItem.currency)}</strong></div><p>Any hotel or transfer upgrades are requests only and will be confirmed separately before payment. No payment is collected by confirming this booking.</p></div>
        <p className="booking-payment-note"><strong>Payment status: Unpaid.</strong> This booking confirmation does not count as a payment receipt.</p>
      </section>}
      {error && <BookingError>{error}</BookingError>}
      <div className="booking-form-actions">{step > 0 && <button type="button" className="booking-secondary-button" onClick={() => { setError(''); setStep((current) => current - 1) }}>Back</button>}{step < steps.length - 1 ? <button type="button" className="booking-primary-button" onClick={continueStep}>Continue</button> : <button type="submit" className="booking-primary-button" disabled={submitting}>{submitting ? 'Confirming…' : 'Confirm booking'}</button>}</div>
    </form>
  </main>
}

function BookingStatus({ status }) {
  const label = status.charAt(0) + status.slice(1).toLowerCase()
  return <span className={`booking-status booking-status-${status.toLowerCase()}`}>{label}</span>
}

function PaymentStatus({ status }) {
  return <span className={`booking-payment-status booking-payment-${status.toLowerCase()}`}>{status === 'PAID' ? 'Paid' : status === 'PENDING' ? 'Payment pending' : status === 'FAILED' ? 'Payment failed' : 'Unpaid'}</span>
}

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    packagesApi.get('/admin/bookings')
      .then(({ data }) => { if (active) setBookings(data.bookings) })
      .catch(() => { if (active) setError('Booking records could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  async function changeStatus(booking, status) {
    setUpdating(booking.reference)
    setError('')
    setMessage('')
    try {
      const { data } = await packagesApi.patch(`/admin/bookings/${encodeURIComponent(booking.reference)}/status`, { status })
      setBookings((current) => current.map((item) => item.reference === booking.reference ? data.booking : item))
      setMessage(`Booking ${booking.reference} updated to ${status.toLowerCase()}.`)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'The booking status could not be changed.')
    } finally { setUpdating('') }
  }

  function availableStatuses(status) {
    if (status === 'PENDING') return ['PENDING', 'CONFIRMED', 'CANCELLED']
    if (status === 'CONFIRMED') return ['CONFIRMED', 'CANCELLED', 'COMPLETED']
    return [status]
  }

  return <main className="booking-page admin-booking-page"><Link className="package-back-link" to="/admin">← Admin dashboard</Link><header className="booking-heading"><p className="eyebrow">TRIP OPERATIONS</p><h1>Booking <em>status.</em></h1><p>Review reservations and update the trip status. Payment status is managed separately.</p></header>
    {error && <BookingError>{error}</BookingError>}{message && <p className="admin-success" role="status">{message}</p>}
    {loading ? <p className="booking-loading" role="status">Loading bookings…</p> : bookings.length === 0 ? <section className="booking-panel booking-empty-history"><h2>No bookings yet</h2><p>New customer bookings will appear here.</p></section> : <div className="admin-booking-list">{bookings.map((booking) => <article className="admin-booking-card" key={booking.id}>
      <div className="admin-booking-card-heading"><div><span className="booking-history-destination">{booking.package.destination.name} · {booking.reference}</span><h2>{booking.packageTitle}</h2><p>{asDate(booking.travelDate)} · {booking.travellerCount} {booking.travellerCount === 1 ? 'traveller' : 'travellers'}</p></div><strong>{money(booking.totalAmount, booking.currency)}</strong></div>
      <div className="admin-booking-card-details"><div><small>Arrival</small><span>{booking.arrivalMode === 'AIRPORT' ? 'Airport' : 'Railway station'} · {booking.arrivalLocation}</span></div><div><small>Travellers</small><span>{booking.travellers.map((person) => person.fullName).join(', ')}</span></div></div>
      <div className="admin-booking-card-footer"><div className="booking-status-row"><BookingStatus status={booking.status} /><PaymentStatus status={booking.paymentStatus} /></div><label>Trip status<select aria-label={`Update status for ${booking.reference}`} value={booking.status} disabled={updating === booking.reference} onChange={(event) => changeStatus(booking, event.target.value)}>{availableStatuses(booking.status).map((status) => <option key={status} value={status}>{status.charAt(0) + status.slice(1).toLowerCase()}</option>)}</select></label></div>
    </article>)}</div>}
  </main>
}

export function CustomerBookingsPage() {
  const { reference } = useParams()
  const [bookings, setBookings] = useState([])
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    const request = reference ? packagesApi.get(`/bookings/${encodeURIComponent(reference)}`).then(({ data }) => { if (active) setBooking(data.booking) }) : packagesApi.get('/bookings').then(({ data }) => { if (active) setBookings(data.bookings) })
    request.catch((requestError) => { if (active) setError(requestError.response?.status === 404 ? 'Booking not found.' : 'Booking information could not be loaded.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [reference])

  if (loading) return <main className="booking-loading" role="status">Loading your bookings…</main>
  if (error) return <main className="booking-page"><BookingError>{error}</BookingError><Link to="/account/bookings" className="booking-secondary-button">Booking history</Link></main>

  if (reference && booking) return <main className="booking-page">
    <Link className="package-back-link" to="/account/bookings">← All bookings</Link>
    <header className="booking-heading"><p className="eyebrow">BOOKING REFERENCE</p><h1>{booking.reference}</h1><p>{booking.packageTitle} · {asDate(booking.travelDate)}</p></header>
    <section className="booking-panel booking-confirmation"><div className="booking-status-row"><BookingStatus status={booking.status} /><PaymentStatus status={booking.paymentStatus} /></div><h2>Your booking is confirmed</h2><p>Keep your booking reference handy. Our trip team can use it to look up your details.</p><p><strong>Payment has not been received.</strong> The booking remains unpaid until a payment is verified by the payment provider.</p><div className="booking-reference-box"><span>Booking reference</span><strong>{booking.reference}</strong></div></section>
    <div className="booking-history-detail-grid"><section className="booking-panel"><h2>Trip details</h2><dl className="booking-review-list"><div><dt>Destination</dt><dd>{booking.package.destination.name}</dd></div><div><dt>Travel date</dt><dd>{asDate(booking.travelDate)}</dd></div><div><dt>Travellers</dt><dd>{booking.travellerCount}</dd></div><div><dt>Hotel preference</dt><dd>{booking.hotelPreference}</dd></div><div><dt>Arrival</dt><dd>{booking.arrivalMode === 'AIRPORT' ? 'Airport' : 'Railway station'} · {booking.arrivalLocation}</dd></div><div><dt>Pickup</dt><dd>{booking.pickupRequested ? booking.pickupDetails : 'Not requested'}</dd></div><div><dt>Drop-off</dt><dd>{booking.dropoffRequested ? booking.dropoffDetails : 'Not requested'}</dd></div></dl><h3 className="booking-subheading">Travellers</h3><ul className="booking-name-list">{booking.travellers.map((traveller) => <li key={traveller.id}>{traveller.fullName}<span>Age {traveller.age}</span></li>)}</ul></section><section className="booking-panel"><h2>Price snapshot</h2><div className="booking-price-breakdown"><div><span>{money(booking.pricePerPerson)} × {booking.travellerCount} travellers</span><strong>{money(booking.totalAmount, booking.currency)}</strong></div><div className="booking-total-row"><span>Total package price</span><strong>{money(booking.totalAmount, booking.currency)}</strong></div><p>Any separately confirmed upgrade charges are not included in this package price snapshot.</p></div><PaymentStatus status={booking.paymentStatus} />{booking.status === 'CONFIRMED' && booking.paymentStatus !== 'PAID' && <Link className="booking-primary-button booking-pay-link" to={`/payments/${encodeURIComponent(booking.reference)}`}>{booking.paymentStatus === 'FAILED' ? 'Retry payment' : 'Continue to payment'}</Link>}</section></div>
  </main>

  return <main className="booking-page"><Link to="/account" className="package-back-link">← Customer dashboard</Link><header className="booking-heading"><p className="eyebrow">YOUR GHUMO INDIA TRIPS</p><h1>Booking <em>history.</em></h1><p>Track booking references and payment status.</p></header>
    {bookings.length === 0 ? <section className="booking-panel booking-empty-history"><h2>No bookings yet</h2><p>Your confirmed trips will appear here.</p><Link className="booking-primary-button" to="/packages">Explore packages</Link></section> : <div className="booking-history-list">{bookings.map((item) => <Link className="booking-history-card" to={`/account/bookings/${encodeURIComponent(item.reference)}`} key={item.id}><div><span className="booking-history-destination">{item.package.destination.name}</span><h2>{item.packageTitle}</h2><p>{asDate(item.travelDate)} · {item.travellerCount} {item.travellerCount === 1 ? 'traveller' : 'travellers'}</p></div><strong>{money(item.totalAmount, item.currency)}</strong><div className="booking-status-row"><BookingStatus status={item.status} /><PaymentStatus status={item.paymentStatus} /></div><span className="booking-history-reference">{item.reference} →</span></Link>)}</div>}
  </main>
}
