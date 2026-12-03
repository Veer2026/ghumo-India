import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { destinationFor } from './ProtectedRoute.jsx'
import { useAuth } from './AuthContext.jsx'

const authImage = '/images/ayodhya-ram-mandir.png'

function AuthBrand() {
  return <Link to="/" className="auth-brand" aria-label="Ghumo India home"><span className="auth-brand-icon" aria-hidden="true">✦</span><span>ghumo<span>india</span>.</span></Link>
}

function Field({ id, label, type = 'text', autoComplete, value, onChange, error, ...props }) {
  return <div className="auth-field">
    <label htmlFor={id}>{label}</label>
    <input id={id} name={id} type={type} autoComplete={autoComplete} value={value} onChange={onChange} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...props} />
    {error && <p className="auth-field-error" id={`${id}-error`}>{error}</p>}
  </div>
}

export function AuthPage({ mode }) {
  const isRegister = mode === 'register'
  const { login, register } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [values, setValues] = useState({ name: '', email: '', mobile: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function change(field) {
    return (event) => {
      setValues((current) => ({ ...current, [field]: event.target.value }))
      setErrors((current) => ({ ...current, [field]: undefined }))
      setFormError('')
    }
  }

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setErrors({})
    setFormError('')
    try {
      const user = isRegister
        ? await register({ name: values.name, email: values.email, mobile: values.mobile, password: values.password })
        : await login({ email: values.email, password: values.password })
      const requestedPath = location.state?.from
      navigate(requestedPath && user.role === 'CUSTOMER' && requestedPath === '/account' ? requestedPath : destinationFor(user), { replace: true })
    } catch (error) {
      const response = error.response?.data
      setErrors(response?.fields ?? {})
      setFormError(response?.error ?? 'We could not connect. Please check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return <main className="auth-page">
    <section className="auth-visual" style={{ '--auth-image': `url("${authImage}")` }} aria-label="Ghumo India welcome">
      <AuthBrand />
      <div className="auth-visual-copy"><p className="auth-eyebrow">A JOURNEY THAT FEELS LIKE YOURS</p><h1>{isRegister ? <>The first step to<br /><em>somewhere special.</em></> : <>Come back to<br /><em>what moves you.</em></>}</h1><p>Thoughtfully planned journeys. Warm local care. More room to be present.</p></div>
      <span className="auth-image-caption">AYODHYA DHAM · UTTAR PRADESH</span>
    </section>
    <section className="auth-form-side">
      <div className="auth-form-top"><AuthBrand /><Link to="/" className="auth-back-link">Back to home <span aria-hidden="true">↗</span></Link></div>
      <div className="auth-form-wrap">
        <p className="auth-form-eyebrow">{isRegister ? 'YOUR NEXT CHAPTER' : 'WELCOME BACK'}</p>
        <h2>{isRegister ? 'Create your account' : 'Sign in to Ghumo India'}</h2>
        <p className="auth-form-intro">{isRegister ? 'A few details and we’ll be ready to help plan your journey.' : 'Sign in to view your Ghumo India account.'}</p>
        <form className="auth-form" onSubmit={submit} noValidate>
          {isRegister && <Field id="name" label="Full name" autoComplete="name" value={values.name} onChange={change('name')} error={errors.name} maxLength={80} required />}
          <Field id="email" label="Email address" type="email" autoComplete="email" value={values.email} onChange={change('email')} error={errors.email} maxLength={254} required />
          {isRegister && <Field id="mobile" label="Mobile number" type="tel" autoComplete="tel" value={values.mobile} onChange={change('mobile')} error={errors.mobile} inputMode="tel" placeholder="+91 98765 43210" maxLength={18} required />}
          <Field id="password" label="Password" type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} value={values.password} onChange={change('password')} error={errors.password} minLength={isRegister ? 12 : undefined} maxLength={72} required />
          {isRegister && <p className="password-hint">Use at least 12 characters. A phrase with a few words is easier to remember.</p>}
          {formError && <p className="auth-form-error" role="alert">{formError}</p>}
          <button className="auth-submit" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'} <span aria-hidden="true">→</span></button>
        </form>
        <p className="auth-switch">{isRegister ? 'Already have an account?' : 'New to Ghumo India?'} <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link></p>
        <p className="auth-role-note">{isRegister ? 'Public sign-up creates a Customer account. Admin and Staff access is assigned separately.' : 'Your sign-in is protected with a secure, private session.'}</p>
      </div>
      <p className="auth-form-footer">© {new Date().getFullYear()} Ghumo India · Thoughtful journeys across India</p>
    </section>
  </main>
}

export function AccountPage({ role }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const roleContent = {
    CUSTOMER: { title: `Welcome, ${user.name}`, message: 'Explore available journeys or review your existing bookings.', action: 'Explore Ayodhya packages' },
    ADMIN: { title: 'Admin access confirmed', message: 'Manage the travel packages available to Ghumo India customers.', action: 'Manage travel packages' },
    STAFF: { title: 'Staff access confirmed', message: 'You are signed in with a staff account. Assigned trip tools will be added here.', action: 'Return to Ghumo India' },
  }[role]

  async function signOut() {
    setError('')
    try {
      await logout()
      navigate('/', { replace: true })
    } catch {
      setError('We could not reach the server to end your session. Please try again.')
    }
  }

  return <main className="account-page">
    <header className="account-header"><AuthBrand /><button className="account-signout" type="button" onClick={signOut}>Sign out</button></header>
    <section className="account-card"><span className="account-avatar" aria-hidden="true">{user.name.trim().charAt(0).toUpperCase()}</span><p className="auth-form-eyebrow">{role} ACCOUNT</p><h1>{roleContent.title}</h1><p>{roleContent.message}</p><dl><div><dt>Email</dt><dd>{user.email}</dd></div>{user.mobile && <div><dt>Mobile</dt><dd>{user.mobile}</dd></div>}</dl>{error && <p role="alert" className="auth-form-error">{error}</p>}<Link className="account-home-link" to={role === 'CUSTOMER' ? '/#packages' : role === 'ADMIN' ? '/admin/packages' : '/'}>{roleContent.action} <span aria-hidden="true">→</span></Link>{role === 'CUSTOMER' && <Link className="account-bookings-link" to="/account/bookings">View booking history <span aria-hidden="true">→</span></Link>}{role === 'ADMIN' && <Link className="account-bookings-link" to="/admin/bookings">Review and update bookings <span aria-hidden="true">→</span></Link>}</section>
  </main>
}
