import { useState } from 'react'
import { Link } from 'react-router-dom'
import packagesApi from '../lib/packagesApi.js'

const emptyForm = { name: '', email: '', phone: '', subject: '', message: '' }

export default function ContactPage() {
  const [values, setValues] = useState(emptyForm)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  function update(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }))
    setErrors((current) => ({ ...current, [event.target.name]: undefined }))
    setFormError('')
    setSuccess(false)
  }

  async function submit(event) {
    event.preventDefault()
    if (submitting) return
    setSubmitting(true)
    setErrors({})
    setFormError('')
    try {
      await packagesApi.post('/enquiries', { ...values, phone: values.phone.trim() || null })
      setValues(emptyForm)
      setSuccess(true)
    } catch (error) {
      setErrors(error.response?.data?.fields || {})
      setFormError(error.response?.data?.error || 'Your message could not be sent. Please retry or email our team.')
    } finally { setSubmitting(false) }
  }

  return <main className="contact-page">
    <header className="package-page-header"><Link to="/" className="package-back-link">← Ghumo India</Link><p className="eyebrow">WE’RE HERE TO HELP</p><h1>Let’s plan your <em>journey.</em></h1><p>Share what you have in mind. Our travel team will follow up with you.</p></header>
    <div className="contact-layout"><section className="contact-intro"><p className="eyebrow">A REAL PERSON, A THOUGHTFUL REPLY</p><h2>Tell us what would make this trip yours.</h2><p>Ask about Ayodhya packages, travel dates, hotel preferences or anything else you need to plan with confidence.</p><a href="mailto:hello@ghumoindia.com?subject=Plan%20my%20Ayodhya%20journey">hello@ghumoindia.com</a></section>
      <section className="booking-panel contact-form-panel"><h2>Send us a message</h2><p>Fields marked required help us get back to you.</p>{success && <p className="contact-success" role="status">Thanks for getting in touch. Your enquiry has been sent to our team.</p>}{formError && <p className="booking-error" role="alert">{formError}</p>}
        <form className="contact-form" onSubmit={submit} noValidate>
          <div className="contact-field-pair">{[['name', 'Your name', 'text'], ['email', 'Email address', 'email']].map(([name, label, type]) => <Field key={name} name={name} label={label} type={type} value={values[name]} error={errors[name]} onChange={update} required />)}</div>
          <Field name="phone" label="Mobile number (optional)" type="tel" value={values.phone} error={errors.phone} onChange={update} autoComplete="tel" />
          <Field name="subject" label="What can we help with?" value={values.subject} error={errors.subject} onChange={update} required />
          <label className="contact-field"><span>Your message</span><textarea name="message" value={values.message} onChange={update} rows={5} minLength={10} maxLength={5000} required aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'contact-message-error' : undefined} />{errors.message && <small id="contact-message-error">{errors.message}</small>}</label>
          <button className="booking-primary-button contact-submit" disabled={submitting}>{submitting ? 'Sending…' : 'Send enquiry'}</button>
        </form>
      </section>
    </div>
  </main>
}

function Field({ name, label, type = 'text', value, error, onChange, required = false, ...props }) {
  const errorId = `contact-${name}-error`
  const maxLength = name === 'email' ? 254 : name === 'name' ? 100 : name === 'phone' ? 24 : 160
  return <label className="contact-field"><span>{label}</span><input name={name} type={type} value={value} onChange={onChange} required={required} maxLength={maxLength} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} {...props} />{error && <small id={errorId}>{error}</small>}</label>
}
