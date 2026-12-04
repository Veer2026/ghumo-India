import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import packagesApi from '../lib/packagesApi.js'
import { useAuth } from '../auth/AuthContext.jsx'

const nav = [
  ['overview', 'Overview', '⌂'], ['bookings', 'Bookings', '▣'], ['customers', 'Customers', '♙'], ['packages', 'Packages', '▧'],
  ['destinations', 'Destinations', '⌖'], ['hotels', 'Hotels', '⌂'], ['vehicles', 'Vehicles & drivers', '↗'],
  ['staff', 'Staff', '♧'], ['payments', 'Payments', '＄'], ['refunds', 'Refunds', '↶'], ['enquiries', 'Enquiries', '✉'],
]
const money = (value, currency = 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(Number(value || 0))
const date = (value) => value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const emptyPage = { page: 1, pageSize: 10, total: 0, totalPages: 1 }

function formFields(section, destinations) {
  if (section === 'destinations') return [{ name: 'name', label: 'Destination name' }, { name: 'slug', label: 'URL slug' }, { name: 'summary', label: 'Short description', type: 'textarea' }, { name: 'isActive', label: 'Available', type: 'checkbox' }]
  if (section === 'hotels') return [{ name: 'name', label: 'Hotel name' }, { name: 'destinationId', label: 'Destination', type: 'select', options: destinations.map((d) => [d.id, d.name]) }, { name: 'category', label: 'Category (e.g. Premium)' }, { name: 'address', label: 'Address', type: 'textarea' }, { name: 'contactPhone', label: 'Contact phone' }, { name: 'isActive', label: 'Active', type: 'checkbox' }]
  if (section === 'vehicles') return [{ name: 'name', label: 'Vehicle name' }, { name: 'registration', label: 'Registration number' }, { name: 'type', label: 'Vehicle type' }, { name: 'seats', label: 'Seats', type: 'number' }, { name: 'driverName', label: 'Driver name' }, { name: 'driverPhone', label: 'Driver phone' }, { name: 'isActive', label: 'Available', type: 'checkbox' }]
  if (section === 'staff') return [{ name: 'name', label: 'Full name' }, { name: 'email', label: 'Email', type: 'email' }, { name: 'phone', label: 'Mobile' }, { name: 'password', label: 'Temporary password (12+ characters)', type: 'password' }, { name: 'isActive', label: 'Active account', type: 'checkbox' }]
  return []
}

export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const [section, setSection] = useState('overview')
  const [overview, setOverview] = useState(null)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState(emptyPage)
  const [destinations, setDestinations] = useState([])
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState(null)
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const requestSequence = useRef(0)

  const loadOverview = useCallback(async () => {
    const { data } = await packagesApi.get('/admin/overview')
    return data.overview
  }, [])

  const loadRows = useCallback(async () => {
    if (section === 'overview') return
    const endpoint = section === 'bookings' ? '/admin/bookings' : `/admin/${section}`
    const params = { page, pageSize: 10, search, ...(statusFilter ? { status: statusFilter } : {}) }
    const { data } = await packagesApi.get(endpoint, { params })
    return data
  }, [section, page, search, statusFilter])

  const refresh = useCallback(async () => {
    const sequence = ++requestSequence.current
    setLoading(true); setError('')
    try {
      if (section === 'overview') {
        const result = await loadOverview()
        if (sequence === requestSequence.current) setOverview(result)
      } else {
        const data = await loadRows()
        if (sequence === requestSequence.current) {
          setRows(data[section] || data.bookings || [])
          setPagination(data.pagination || emptyPage)
        }
      }
      if (section === 'hotels' || section === 'overview') {
        const { data } = await packagesApi.get('/destinations')
        if (sequence === requestSequence.current) setDestinations(data.destinations)
      }
    } catch (requestError) { if (sequence === requestSequence.current) setError(requestError.response?.data?.error || 'Admin data could not be loaded. Please retry.') }
    finally { if (sequence === requestSequence.current) setLoading(false) }
  }, [section, loadOverview, loadRows])

  useEffect(() => { refresh() }, [refresh])
  useEffect(() => { setPage(1); setStatusFilter(''); setSearch('') }, [section])

  const title = nav.find(([key]) => key === section)?.[1] || 'Overview'
  const resourceLabel = section === 'staff' ? 'staff member' : section === 'vehicles' ? 'vehicle' : section === 'destinations' ? 'destination' : 'hotel'
  const fields = useMemo(() => formFields(section, destinations), [section, destinations])
  const filterOptions = ['customers', 'destinations', 'hotels', 'vehicles', 'staff'].includes(section) ? ['active', 'inactive'] : section === 'bookings' ? ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'] : section === 'payments' ? ['CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED'] : section === 'refunds' ? ['PENDING', 'PROCESSED', 'FAILED'] : section === 'enquiries' ? ['NEW', 'IN_PROGRESS', 'RESOLVED'] : []

  async function saveResource(event) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('')
    const form = new FormData(event.currentTarget)
    const payload = Object.fromEntries(form.entries())
    for (const field of fields) {
      if (field.type === 'checkbox') payload[field.name] = form.has(field.name)
      if (field.type === 'number') payload[field.name] = Number(payload[field.name])
    }
    try {
      const endpoint = `/admin/${section}${editor?.id ? `/${editor.id}` : ''}`
      if (editor?.id) await packagesApi.put(endpoint, payload)
      else await packagesApi.post(endpoint, payload)
      setEditor(null); setNotice(`${resourceLabel} saved.`); await refresh()
    } catch (requestError) { setError(requestError.response?.data?.error || 'Could not save these details.') }
    finally { setSaving(false) }
  }

  async function updateStatus(path, payload, done) {
    setError(''); setNotice('')
    try { await packagesApi.patch(path, payload); setNotice(done); await refresh() }
    catch (requestError) { setError(requestError.response?.data?.error || 'Could not update this record.') }
  }

  function rowColumns() {
    if (section === 'bookings') return [
      { label: 'Booking', value: (r) => <><strong>{r.reference}</strong><small>{r.packageTitle}</small></> },
      { label: 'Customer', value: (r) => <>{r.user?.name}<small>{r.user?.email}</small></> },
      { label: 'Trip date', value: (r) => date(r.travelDate) }, { label: 'Total', value: (r) => money(r.totalAmount, r.currency) },
      { label: 'Payment', value: (r) => <Status value={r.paymentStatus} /> },
      { label: 'Booking status', value: (r) => <select aria-label={`Status for booking ${r.reference}`} value={r.status} onChange={(e) => updateStatus(`/admin/bookings/${encodeURIComponent(r.reference)}/status`, { status: e.target.value }, 'Booking status updated.')}><option value={r.status}>{r.status}</option>{(r.status === 'PENDING' ? ['CONFIRMED', 'CANCELLED'] : r.status === 'CONFIRMED' ? ['CANCELLED', 'COMPLETED'] : []).map((s) => <option key={s}>{s}</option>)}</select> },
    ]
    if (section === 'customers') return [{ label: 'Customer', value: (r) => <><strong>{r.name}</strong><small>{r.email}</small></> }, { label: 'Mobile', value: (r) => r.phone || '—' }, { label: 'Bookings', value: (r) => r._count?.bookings ?? 0 }, { label: 'Joined', value: (r) => date(r.createdAt) }]
    if (section === 'destinations') return [{ label: 'Destination', value: (r) => <><strong>{r.name}</strong><small>/{r.slug}</small></> }, { label: 'Packages', value: (r) => r._count?.packages ?? 0 }, { label: 'Hotels', value: (r) => r._count?.hotels ?? 0 }, { label: 'Status', value: (r) => <Status value={r.isActive ? 'Active' : 'Inactive'} /> }]
    if (section === 'hotels') return [{ label: 'Hotel', value: (r) => <><strong>{r.name}</strong><small>{r.category}</small></> }, { label: 'Destination', value: (r) => r.destination?.name }, { label: 'Address', value: (r) => r.address }, { label: 'Status', value: (r) => <Status value={r.isActive ? 'Active' : 'Inactive'} /> }]
    if (section === 'vehicles') return [{ label: 'Vehicle', value: (r) => <><strong>{r.name}</strong><small>{r.registration}</small></> }, { label: 'Type / seats', value: (r) => `${r.type} · ${r.seats}` }, { label: 'Driver', value: (r) => <><strong>{r.driverName}</strong><small>{r.driverPhone}</small></> }, { label: 'Status', value: (r) => <Status value={r.isActive ? 'Available' : 'Inactive'} /> }]
    if (section === 'staff') return [{ label: 'Team member', value: (r) => <><strong>{r.name}</strong><small>{r.email}</small></> }, { label: 'Mobile', value: (r) => r.phone || '—' }, { label: 'Joined', value: (r) => date(r.createdAt) }, { label: 'Access', value: (r) => <><Status value={r.isActive ? 'Active' : 'Inactive'} /><button className="admin-table-action" onClick={() => updateStatus(`/admin/staff/${r.id}`, { isActive: !r.isActive }, 'Staff access updated.')}>{r.isActive ? 'Deactivate' : 'Reactivate'}</button></> }]
    if (section === 'payments') return [{ label: 'Transaction', value: (r) => <><strong>{r.providerPaymentId || 'Awaiting payment'}</strong><small>Order {r.providerOrderId || '—'}</small></> }, { label: 'Booking', value: (r) => <><strong>{r.booking?.reference}</strong><small>{r.booking?.user?.name}</small></> }, { label: 'Amount', value: (r) => money(r.amount, r.currency) }, { label: 'Status', value: (r) => <Status value={r.status} /> }, { label: 'Date', value: (r) => date(r.capturedAt || r.createdAt) }, { label: 'Refunds', value: (r) => r.refunds?.length ? r.refunds.map((x) => `${money(x.amount, x.currency)} · ${x.status}`).join(', ') : '—' }]
    if (section === 'refunds') return [{ label: 'Refund', value: (r) => <><strong>{r.providerRefundId || 'Pending provider ID'}</strong><small>{r.reason}</small></> }, { label: 'Booking', value: (r) => <><strong>{r.payment?.booking?.reference}</strong><small>{r.payment?.booking?.user?.name}</small></> }, { label: 'Payment ID', value: (r) => r.payment?.providerPaymentId || '—' }, { label: 'Amount', value: (r) => money(r.amount, r.currency) }, { label: 'Status', value: (r) => <Status value={r.status} /> }, { label: 'Date', value: (r) => date(r.createdAt) }]
    if (section === 'enquiries') return [{ label: 'Enquiry', value: (r) => <><strong>{r.subject}</strong><small>{r.name} · {r.email}</small></> }, { label: 'Phone', value: (r) => r.phone || '—' }, { label: 'Message', value: (r) => r.message }, { label: 'Received', value: (r) => date(r.createdAt) }, { label: 'Status', value: (r) => <select aria-label={`Status for enquiry from ${r.name}`} value={r.status} onChange={(e) => updateStatus(`/admin/enquiries/${r.id}`, { status: e.target.value }, 'Enquiry status updated.')}><option>NEW</option><option>IN_PROGRESS</option><option>RESOLVED</option></select> }]
    return []
  }

  const canCreate = ['destinations', 'hotels', 'vehicles', 'staff'].includes(section)
  const editable = ['destinations', 'hotels', 'vehicles', 'staff'].includes(section)
  return <div className="admin-shell">
    <aside className="admin-sidebar"><Link to="/" className="admin-logo"><span>✦</span> ghumo<span>india</span></Link><p className="admin-sidebar-label">WORKSPACE</p><nav aria-label="Admin dashboard">{nav.map(([key, label, icon]) => key === 'packages' ? <Link key={key} className="admin-nav-link" to="/admin/packages"><span aria-hidden="true">{icon}</span>{label}</Link> : <button key={key} className={section === key ? 'active' : ''} onClick={() => setSection(key)}><span aria-hidden="true">{icon}</span>{label}</button>)}</nav><div className="admin-sidebar-bottom"><div className="admin-user-chip"><span>{user?.name?.[0]?.toUpperCase()}</span><div><strong>{user?.name}</strong><small>Administrator</small></div></div><button onClick={async () => { try { await logout(); window.location.assign('/') } catch { setError('Could not sign you out. Please retry.') } }}>Sign out</button></div></aside>
    <main className="admin-main"><header className="admin-topbar"><div className="admin-mobile-brand"><Link to="/">✦ ghumo india</Link></div><div><p>GHUMO INDIA / ADMIN</p><h1>{title}</h1></div><span className="admin-topbar-date">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span></header>
      <section className="admin-content">
        {error && <div className="admin-alert" role="alert">{error}<button onClick={refresh}>Retry</button></div>}{notice && <div className="admin-success" role="status">{notice}</div>}
        {section === 'overview' ? <>
          <div className="admin-welcome"><div><p>ADMIN OVERVIEW</p><h2>Good day, {user?.name?.split(' ')[0]}.</h2><span>Here’s what is happening across your travel business.</span></div><Link to="/admin/packages">Manage packages <span aria-hidden="true">→</span></Link></div>
          <div className="admin-stat-grid">{[
            ['Total bookings', overview?.totalBookings, 'All time', '▣'], ['Customers', overview?.totalCustomers, 'Active accounts', '♙'], ['Verified revenue', money(overview?.verifiedRevenue), `${overview?.capturedTransactions || 0} captured payments`, '₹'], ['Pending bookings', overview?.pendingBookings, 'Need attention', '◷'],
          ].map(([label, value, note, icon]) => <article className="admin-stat-card" key={label}><span className="admin-stat-icon">{icon}</span><p>{label}</p><strong>{loading ? '—' : value}</strong><small>{note}</small></article>)}</div>
          <div className="admin-overview-grid"><section className="admin-panel"><header><div><p>RECENT ACTIVITY</p><h3>Latest bookings</h3></div><button onClick={() => setSection('bookings')}>View all →</button></header>{loading ? <Loading /> : <Table rows={overview?.recentBookings || []} columns={[{ label: 'Booking', value: (r) => <><strong>{r.reference}</strong><small>{r.packageTitle}</small></> }, { label: 'Customer', value: (r) => <>{r.user?.name}<small>{date(r.createdAt)}</small></> }, { label: 'Amount', value: (r) => money(r.totalAmount, r.currency) }, { label: 'Status', value: (r) => <Status value={r.paymentStatus} /> }]} />}</section><section className="admin-panel"><header><div><p>VERIFIED PAYMENTS</p><h3>Latest captured</h3></div><button onClick={() => setSection('payments')}>All payments →</button></header>{loading ? <Loading /> : <Table rows={overview?.recentPayments || []} columns={[{ label: 'Booking', value: (r) => <><strong>{r.booking?.reference}</strong><small>{r.booking?.user?.name}</small></> }, { label: 'Transaction', value: (r) => r.providerPaymentId || '—' }, { label: 'Amount', value: (r) => money(r.amount, r.currency) }]} />}</section></div>
        </> : <section className="admin-panel admin-resource-panel"><header className="admin-resource-header"><div><p>MANAGE GHUMO INDIA</p><h2>{title}</h2><span>{pagination.total} records</span></div>{canCreate && <button className="admin-primary-action" onClick={() => setEditor({})}>+ Add {section === 'vehicles' ? 'vehicle' : section.slice(0, -1)}</button>}</header>
          <div className="admin-toolbar"><label className="admin-search"><span aria-hidden="true">⌕</span><input aria-label={`Search ${title.toLowerCase()}`} value={search} onChange={(e) => { setPage(1); setSearch(e.target.value) }} placeholder={`Search ${title.toLowerCase()}...`} /></label>{filterOptions.length > 0 && <select aria-label="Filter by status" value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value) }}><option value="">All statuses</option>{filterOptions.map((s) => <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>)}</select>}</div>
          {loading ? <Loading /> : rows.length ? <Table rows={rows} columns={rowColumns()} onEdit={editable ? (row) => setEditor(row) : undefined} /> : <div className="admin-empty"><span>⌕</span><strong>No {title.toLowerCase()} found</strong><p>Try another search or filter, or add a new record.</p></div>}
          <footer className="admin-pagination"><span>Showing {pagination.total ? (page - 1) * 10 + 1 : 0}–{Math.min(page * 10, pagination.total)} of {pagination.total}</span><div><button disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>← Previous</button><span>Page {page} of {pagination.totalPages}</span><button disabled={page >= pagination.totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next →</button></div></footer>
        </section>}
      </section>
    </main>
    {editor && <div className="admin-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditor(null) }}><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title"><header><div><p>ADMINISTRATION</p><h2 id="admin-modal-title">{editor.id ? 'Edit' : 'Add'} {section === 'vehicles' ? 'vehicle and driver' : resourceLabel}</h2></div><button aria-label="Close" onClick={() => setEditor(null)}>×</button></header><form onSubmit={saveResource}>{fields.filter((field) => field.name !== 'password' || !editor.id).map((field) => <label className={field.type === 'checkbox' ? 'admin-form-check' : 'admin-form-field'} key={field.name}>{field.type !== 'checkbox' && <span>{field.label}</span>}{field.type === 'textarea' ? <textarea name={field.name} required defaultValue={editor[field.name] || ''} rows={3} /> : field.type === 'select' ? <select name={field.name} required defaultValue={editor[field.name] || ''}><option value="">Choose a destination</option>{field.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select> : field.type === 'checkbox' ? <><input type="checkbox" name={field.name} defaultChecked={editor[field.name] ?? true} /><span>{field.label}</span></> : <input name={field.name} type={field.type || 'text'} required={field.name !== 'phone' && field.name !== 'contactPhone'} min={field.type === 'number' ? 1 : undefined} minLength={field.name === 'password' ? 12 : undefined} defaultValue={editor[field.name] ?? ''} />}</label>)}{section === 'staff' && <p className="admin-modal-note">Staff passwords are hashed before being stored. Share temporary access details securely with the staff member.</p>}<footer><button type="button" onClick={() => setEditor(null)}>Cancel</button><button className="admin-primary-action" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></footer></form></section></div>}
  </div>
}

function Status({ value }) { return <span className={`admin-status admin-status-${String(value).toLowerCase().replace(/_/g, '-')}`}>{String(value).replace(/_/g, ' ')}</span> }
function Loading() { return <div className="admin-loading" role="status">Loading data…</div> }
function Table({ rows, columns, onEdit }) { return <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{columns.map((column) => <th key={column.label}>{column.label}</th>)}{onEdit && <th>Action</th>}</tr></thead><tbody>{rows.map((row, i) => <tr key={row.id || row.reference || i}>{columns.map((column) => <td key={column.label}>{column.value(row)}</td>)}{onEdit && <td><button className="admin-table-action" onClick={() => onEdit(row)}>Edit</button></td>}</tr>)}</tbody></table></div>}
