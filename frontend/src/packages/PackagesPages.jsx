import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import packagesApi from '../lib/packagesApi.js'
import { bookingPrefill, packageApiFilters } from '../lib/tripSearch.js'

function formatPrice(value) {
  return `₹${Number(value).toLocaleString('en-IN')}`
}

function ErrorMessage({ children }) {
  return <p role="alert" className="package-alert">{children}</p>
}

function PackageCard({ item, query = '' }) {
  return <article className="package-card">
    <Link to={`/packages/${item.slug}${query}`} className="package-image-wrap"><img src={item.imageUrl} alt={item.imageAlt} loading="lazy" /><span className="package-duration">{item.durationNights} nights · {item.durationDays} days</span></Link>
    <div className="package-body">
      <p className="package-card-destination">{item.destination.name}</p>
      <h2><Link to={`/packages/${item.slug}${query}`}>{item.title}</Link></h2>
      <p className="package-description">{item.summary}</p>
      <div className="package-inclusions">{item.includedServices.slice(0, 3).map((service) => <span key={service}>✓ {service}</span>)}</div>
      <div className="package-card-bottom"><p><small>Per person</small><strong>{formatPrice(item.pricePerPerson)}</strong></p><Link className="package-link" to={`/packages/${item.slug}${query}`}>View details <span aria-hidden="true">→</span></Link></div>
    </div>
  </article>
}

export function PackagesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [destinations, setDestinations] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState({ destination: searchParams.get('destination') || '', minPrice: searchParams.get('minPrice') || '', maxPrice: searchParams.get('maxPrice') || '', minDuration: searchParams.get('minDuration') || '', maxDuration: searchParams.get('maxDuration') || '' })
  const [applied, setApplied] = useState(Object.fromEntries([...searchParams.entries()]))
  const apiFilters = useMemo(() => packageApiFilters(new URLSearchParams(applied)), [applied])
  const parsedTrip = bookingPrefill(searchParams)
  const tripDate = parsedTrip.travelDate
  const tripTravellers = tripDate && parsedTrip.travellerCount ? String(parsedTrip.travellerCount) : ''
  const tripQuery = new URLSearchParams(Object.fromEntries([['travelDate', tripDate], ['travellers', tripTravellers]].filter(([, value]) => value)))
  const packageQueryString = tripQuery.toString()
  const packageQuery = packageQueryString ? `?${packageQueryString}` : ''

  useEffect(() => {
    const query = Object.fromEntries(searchParams.entries())
    setApplied((previous) => Object.keys(previous).length === Object.keys(query).length && Object.entries(query).every(([key, value]) => previous[key] === value) ? previous : query)
    setFilters({ destination: query.destination || '', minPrice: query.minPrice || '', maxPrice: query.maxPrice || '', minDuration: query.minDuration || '', maxDuration: query.maxDuration || '' })
  }, [searchParams])

  useEffect(() => {
    packagesApi.get('/destinations').then(({ data }) => setDestinations(data.destinations)).catch(() => setError('Destinations could not be loaded. Please try again.'))
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    packagesApi.get('/packages', { params: apiFilters }).then(({ data }) => { if (active) setItems(data.packages) }).catch(() => { if (active) setError('Packages could not be loaded. Check your connection and try again.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [apiFilters])

  function update(field, value) { setFilters((current) => ({ ...current, [field]: value })) }
  function applyFilters(event) {
    event.preventDefault()
    const next = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''))
    const trip = Object.fromEntries([['travelDate', tripDate], ['travellers', tripTravellers]].filter(([, value]) => value))
    setSearchParams({ ...trip, ...next })
  }
  function clearFilters() {
    setFilters({ destination: '', minPrice: '', maxPrice: '', minDuration: '', maxDuration: '' })
    const trip = Object.fromEntries([['travelDate', tripDate], ['travellers', tripTravellers]].filter(([, value]) => value))
    setSearchParams(trip)
  }

  return <main className="min-h-screen bg-canvas">
    <header className="package-page-header"><Link to="/" className="package-back-link">← Ghumo India</Link><p className="eyebrow">TRAVEL AT YOUR OWN PACE</p><h1>Find your <em>Ayodhya journey.</em></h1><p>Compare stays, experiences and transparent per-person pricing.</p></header>
    <div className="package-browse-layout">
      <aside className="package-filter-panel"><h2>Refine packages</h2><form onSubmit={applyFilters}>
        <label>Destination<select value={filters.destination} onChange={(event) => update('destination', event.target.value)}><option value="">All destinations</option>{destinations.map((destination) => <option key={destination.id} value={destination.slug}>{destination.name}</option>)}</select></label>
        <div className="package-filter-pair"><label>Min price<input type="number" min="0" value={filters.minPrice} onChange={(event) => update('minPrice', event.target.value)} placeholder="₹0" /></label><label>Max price<input type="number" min="0" value={filters.maxPrice} onChange={(event) => update('maxPrice', event.target.value)} placeholder="No limit" /></label></div>
        <div className="package-filter-pair"><label>Min days<input type="number" min="1" max="30" value={filters.minDuration} onChange={(event) => update('minDuration', event.target.value)} placeholder="Any" /></label><label>Max days<input type="number" min="1" max="30" value={filters.maxDuration} onChange={(event) => update('maxDuration', event.target.value)} placeholder="Any" /></label></div>
        <button className="button-primary w-full justify-center" type="submit">Apply filters</button><button className="package-clear-button" type="button" onClick={clearFilters}>Clear filters</button>
      </form></aside>
      <section aria-label="Travel packages">{tripDate && <p className="package-trip-context">Your trip: {new Date(`${tripDate}T12:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })} · {tripTravellers || '1'} traveller(s)</p>}<div className="package-results-heading"><h2>Available packages</h2><span>{items.length} {items.length === 1 ? 'journey' : 'journeys'}</span></div>
        {error && <ErrorMessage>{error}</ErrorMessage>}{loading ? <p role="status" className="package-empty-state">Loading packages…</p> : !error && items.length === 0 ? <p className="package-empty-state">No packages match those filters. Try widening your price or duration range.</p> : <div className="grid gap-6 lg:grid-cols-2">{items.map((item) => <PackageCard key={item.id} item={item} query={packageQuery} />)}</div>}
      </section>
    </div>
  </main>
}

export function PackageDetailPage() {
  const { slug } = useParams()
  const [searchParams] = useSearchParams()
  const [item, setItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    packagesApi.get(`/packages/${encodeURIComponent(slug)}`).then(({ data }) => { if (active) setItem(data.package) }).catch((requestError) => { if (active) setError(requestError.response?.status === 404 ? 'This travel package is not available.' : 'Package details could not be loaded. Please try again.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [slug])

  if (loading) return <main className="package-empty-state" role="status">Loading package details…</main>
  if (error || !item) return <main className="package-detail-wrap"><ErrorMessage>{error || 'Package not found.'}</ErrorMessage><Link className="package-link" to="/packages">Browse packages</Link></main>
  const bookingQuery = new URLSearchParams(Object.fromEntries(['travelDate', 'travellers'].map((key) => [key, searchParams.get(key) || '']).filter(([, value]) => value))).toString()

  return <main className="package-detail-wrap">
    <Link to="/packages" className="package-back-link">← All packages</Link>
    <div className="package-detail-hero"><img src={item.imageUrl} alt={item.imageAlt} /><div><p className="eyebrow">{item.destination.name} · {item.durationNights} nights / {item.durationDays} days</p><h1>{item.title}</h1><p>{item.summary}</p><strong>{formatPrice(item.pricePerPerson)} <small>per person</small></strong><p className="package-detail-description">{item.description}</p></div></div>
    <div className="package-detail-grid">
      <section className="package-info-panel"><h2>Your day-by-day itinerary</h2><ol className="itinerary-list">{item.itinerary.map((day) => <li key={day.dayNumber}><span className="itinerary-day">DAY {day.dayNumber}</span><h3>{day.title}</h3><p>{day.description}</p><ul>{day.activities.map((activity) => <li key={activity}>{activity}</li>)}</ul></li>)}</ol></section>
      <aside className="package-side-info"><section className="package-info-panel"><h2>Included</h2><ul className="service-list">{item.includedServices.map((service) => <li key={service}><span aria-hidden="true">✓</span>{service}</li>)}</ul></section><section className="package-info-panel"><h2>Not included</h2><ul className="service-list service-list-muted">{item.excludedServices.map((service) => <li key={service}><span aria-hidden="true">−</span>{service}</li>)}</ul></section><section className="package-price-panel"><small>Package price</small><strong>{formatPrice(item.pricePerPerson)}</strong><span>per person · {item.durationDays} days</span><Link className="button-primary w-full justify-center" to={`/book/${item.slug}${bookingQuery ? `?${bookingQuery}` : ''}`}>Continue to booking</Link></section></aside>
    </div>
  </main>
}

const emptyForm = { destinationId: '', slug: '', title: '', summary: '', description: '', durationDays: '3', durationNights: '2', pricePerPerson: '', imageUrl: '', imageAlt: '', includedServices: '', excludedServices: '', isActive: true, itineraryText: '[\n  {"dayNumber":1,"title":"Arrival","description":"Arrive and check in.","activities":["Station pickup","Hotel check-in"]},\n  {"dayNumber":2,"title":"Explore Ayodhya","description":"Visit local highlights.","activities":["Temple visit","Sarayu riverfront"]},\n  {"dayNumber":3,"title":"Departure","description":"Check out and depart.","activities":["Breakfast","Station drop-off"]}\n]' }

function toAdminForm(item) {
  return { ...item, destinationId: item.destinationId, durationDays: String(item.durationDays), durationNights: String(item.durationNights), pricePerPerson: String(item.pricePerPerson), includedServices: item.includedServices.join('\n'), excludedServices: item.excludedServices.join('\n'), itineraryText: JSON.stringify(item.itinerary, null, 2) }
}

export function AdminPackagesPage() {
  const navigate = useNavigate()
  const [packages, setPackages] = useState([])
  const [destinations, setDestinations] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const formId = useMemo(() => editingId ? `Edit ${form.title || 'package'}` : 'Create a travel package', [editingId, form.title])

  async function load() {
    try {
      const [packageResponse, destinationResponse] = await Promise.all([packagesApi.get('/admin/packages'), packagesApi.get('/destinations')])
      setPackages(packageResponse.data.packages)
      setDestinations(destinationResponse.data.destinations)
      setError('')
    } catch (requestError) {
      if (requestError.response?.status === 401 || requestError.response?.status === 403) navigate('/admin', { replace: true })
      else setError('Could not load package management data.')
    }
  }

  useEffect(() => { load() }, [])

  function change(field, value) { setForm((current) => ({ ...current, [field]: value })); setFieldErrors((current) => ({ ...current, [field]: undefined })); setError(''); setSuccess('') }
  function edit(item) { setEditingId(item.id); setForm(toAdminForm(item)); setSuccess(''); document.getElementById('package-admin-form')?.scrollIntoView({ behavior: 'smooth' }) }
  function resetForm() { setEditingId(''); setForm(emptyForm); setFieldErrors({}); setError(''); setSuccess('') }

  async function submit(event) {
    event.preventDefault()
    setBusy(true); setError(''); setSuccess(''); setFieldErrors({})
    let itinerary
    try { itinerary = JSON.parse(form.itineraryText) } catch { setBusy(false); setFieldErrors({ itinerary: 'Enter valid JSON for the day-by-day itinerary.' }); return }
    const data = {
      destinationId: form.destinationId, slug: form.slug.trim(), title: form.title.trim(), summary: form.summary.trim(), description: form.description.trim(),
      durationDays: Number(form.durationDays), durationNights: Number(form.durationNights), pricePerPerson: Number(form.pricePerPerson), currency: 'INR',
      imageUrl: form.imageUrl.trim(), imageAlt: form.imageAlt.trim(), includedServices: form.includedServices.split('\n').map((value) => value.trim()).filter(Boolean),
      excludedServices: form.excludedServices.split('\n').map((value) => value.trim()).filter(Boolean), isActive: form.isActive, itinerary,
    }
    try {
      if (editingId) await packagesApi.put(`/admin/packages/${editingId}`, data)
      else await packagesApi.post('/admin/packages', data)
      resetForm(); setSuccess(editingId ? 'Package updated.' : 'Package created.'); await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Package could not be saved.')
      setFieldErrors(requestError.response?.data?.fields || {})
    } finally { setBusy(false) }
  }

  async function remove(item) {
    if (!window.confirm(`Permanently delete “${item.title}”?`)) return
    setBusy(true); setError(''); setSuccess('')
    try { await packagesApi.delete(`/admin/packages/${item.id}`); setPackages((current) => current.filter((entry) => entry.id !== item.id)); if (editingId === item.id) resetForm(); setSuccess('Package deleted.') }
    catch (requestError) { setError(requestError.response?.data?.error || 'Package could not be deleted.') }
    finally { setBusy(false) }
  }

  const textInput = (field, label, type = 'text') => <label>{label}{fieldErrors[field] && <small className="admin-field-error">{fieldErrors[field]}</small>}<input type={type} value={form[field]} onChange={(event) => change(field, event.target.value)} required /></label>

  return <main className="admin-package-page"><header className="admin-package-header"><Link to="/admin" className="package-back-link">← Admin dashboard</Link><p className="eyebrow">CATALOG MANAGEMENT</p><h1>Travel packages</h1><p>Create, edit and publish packages for travellers.</p></header>
    <div className="admin-package-layout"><section className="admin-package-list"><div className="package-results-heading"><h2>All packages</h2><span>{packages.length}</span></div>{error && <ErrorMessage>{error}</ErrorMessage>}{success && <p className="admin-success" role="status">{success}</p>}
      {packages.map((item) => <article className="admin-package-row" key={item.id}><img src={item.imageUrl} alt="" /><div><strong>{item.title}</strong><span>{item.destination.name} · {formatPrice(item.pricePerPerson)} · {item.isActive ? 'Published' : 'Draft'}</span></div><button type="button" onClick={() => edit(item)}>Edit</button><button type="button" className="admin-delete-button" onClick={() => remove(item)} disabled={busy}>Delete</button></article>)}
    </section>
    <section className="admin-form-panel" id="package-admin-form"><h2>{formId}</h2><form onSubmit={submit}>
      <label>Destination<select value={form.destinationId} onChange={(event) => change('destinationId', event.target.value)} required><option value="">Choose a destination</option>{destinations.map((destination) => <option value={destination.id} key={destination.id}>{destination.name}</option>)}</select></label>
      <div className="admin-form-pair">{textInput('title', 'Package title')}{textInput('slug', 'URL slug')}</div>
      <label>Summary{fieldErrors.summary && <small className="admin-field-error">{fieldErrors.summary}</small>}<textarea rows="2" value={form.summary} onChange={(event) => change('summary', event.target.value)} required /></label>
      <label>Description{fieldErrors.description && <small className="admin-field-error">{fieldErrors.description}</small>}<textarea rows="4" value={form.description} onChange={(event) => change('description', event.target.value)} required /></label>
      <div className="admin-form-triple">{textInput('durationDays', 'Days', 'number')}{textInput('durationNights', 'Nights', 'number')}{textInput('pricePerPerson', 'Price / person (₹)', 'number')}</div>
      <div className="admin-form-pair">{textInput('imageUrl', 'Image URL or local path')}{textInput('imageAlt', 'Image description')}</div>
      <div className="admin-form-pair"><label>Included services (one per line)<textarea rows="5" value={form.includedServices} onChange={(event) => change('includedServices', event.target.value)} required /></label><label>Excluded services (one per line)<textarea rows="5" value={form.excludedServices} onChange={(event) => change('excludedServices', event.target.value)} required /></label></div>
      <label>Day-by-day itinerary JSON{fieldErrors.itinerary && <small className="admin-field-error">{fieldErrors.itinerary}</small>}<textarea className="admin-itinerary-input" rows="13" value={form.itineraryText} onChange={(event) => change('itineraryText', event.target.value)} required /></label>
      <label className="admin-published-toggle"><input type="checkbox" checked={form.isActive} onChange={(event) => change('isActive', event.target.checked)} />Visible to customers</label>
      {error && <ErrorMessage>{error}</ErrorMessage>}<div className="admin-form-actions"><button className="button-primary" type="submit" disabled={busy}>{busy ? 'Saving…' : editingId ? 'Save changes' : 'Create package'}</button>{editingId && <button className="package-clear-button" type="button" onClick={resetForm}>Cancel edit</button>}</div>
    </form></section></div>
  </main>
}
