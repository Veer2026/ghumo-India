import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { faqs, sampleDestinations, sampleTestimonials } from '../data/sampleHomeData.js'
import packagesApi from '../lib/packagesApi.js'

const contactEmail = 'hello@ghumoindia.com'

function Icon({ name, size = 20, className = '' }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', className, 'aria-hidden': true }
  const paths = {
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    headset: <><path d="M3 14v-3a9 9 0 0 1 18 0v3"/><path d="M5 14h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2ZM17 14h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Z"/></>,
    compass: <><circle cx="12" cy="12" r="10"/><path d="m16.2 7.8-2.1 6.3-6.3 2.1 2.1-6.3 6.3-2.1Z"/></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16"/></>,
    close: <><path d="m18 6-12 12M6 6l12 12"/></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></>,
    clock: <><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>,
  }
  return <svg {...common}>{paths[name]}</svg>
}

const navItems = [
  { label: 'Packages', href: '#packages' },
  { label: 'Destinations', href: '#destinations' },
  { label: 'Our story', href: '#about' },
  { label: 'FAQs', href: '#faqs' },
]

function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  return <header className="sticky top-0 z-50 border-b border-navy/5 bg-white/95 backdrop-blur-md">
    <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
      <a href="#home" className="flex items-center gap-2.5" aria-label="Ghumo India home">
        <span className="brand-mark"><Icon name="compass" size={22} /></span>
        <span className="text-[19px] font-extrabold tracking-[-0.05em] text-navy">ghumo<span className="text-saffron">india</span><span className="text-saffron">.</span></span>
      </a>
      <nav aria-label="Main navigation" className="hidden items-center gap-8 md:flex">
        {navItems.map((item) => <a className="nav-link" href={item.href} key={item.label}>{item.label}</a>)}
        <Link className="nav-link" to="/login">Sign in</Link>
      </nav>
      <Link to="/register" className="hidden rounded-full bg-navy px-5 py-3 text-sm font-semibold text-white transition hover:bg-saffron focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron md:inline-flex">Create account <Icon name="arrow" size={16} className="ml-2" /></Link>
      <button className="rounded-lg p-2 text-navy hover:bg-canvas md:hidden" type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'} size={23} /></button>
    </div>
    {menuOpen && <nav id="mobile-navigation" aria-label="Mobile navigation" className="border-t border-navy/10 bg-white px-5 py-4 md:hidden">
      {navItems.map((item) => <a className="block rounded-lg px-3 py-3 font-medium text-navy hover:bg-canvas" href={item.href} key={item.label} onClick={() => setMenuOpen(false)}>{item.label}</a>)}
      <Link className="block rounded-lg px-3 py-3 font-medium text-navy hover:bg-canvas" to="/login" onClick={() => setMenuOpen(false)}>Sign in</Link>
      <Link className="mt-2 block rounded-lg bg-navy px-3 py-3 text-center font-semibold text-white" to="/register" onClick={() => setMenuOpen(false)}>Create account</Link>
    </nav>}
  </header>
}

function SearchPanel({ onSearch }) {
  const [destination, setDestination] = useState('Ayodhya Dham')
  const [date, setDate] = useState('')
  const [travellers, setTravellers] = useState('2')
  const today = new Date()
  const minDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`

  function submitSearch(event) {
    event.preventDefault()
    onSearch({ destination, date, travellers: Number(travellers) })
  }

  return <form className="search-panel" onSubmit={submitSearch} aria-label="Search for a travel package">
    <label className="search-field" htmlFor="trip-destination"><span className="search-icon"><Icon name="pin" /></span><span className="min-w-0 flex-1"><span className="field-label">Destination</span><select id="trip-destination" value={destination} onChange={(event) => setDestination(event.target.value)}><option>Ayodhya Dham</option></select></span></label>
    <label className="search-field" htmlFor="trip-date"><span className="search-icon"><Icon name="calendar" /></span><span className="min-w-0 flex-1"><span className="field-label">Travel date</span><input id="trip-date" type="date" min={minDate} value={date} onChange={(event) => setDate(event.target.value)} required /></span></label>
    <label className="search-field" htmlFor="trip-travellers"><span className="search-icon"><Icon name="users" /></span><span className="min-w-0 flex-1"><span className="field-label">Travellers</span><select id="trip-travellers" value={travellers} onChange={(event) => setTravellers(event.target.value)}>{[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count} {count === 1 ? 'traveller' : 'travellers'}</option>)}</select></span></label>
    <button type="submit" className="search-submit">Find my trip <Icon name="arrow" size={18} /></button>
  </form>
}

function Hero({ onSearch }) {
  return <section id="home" className="hero-wrap">
    <div className="hero-photo" role="img" aria-label="Sunrise over an Indian temple and riverfront" />
    <div className="hero-content section-container">
      <p className="hero-eyebrow"><span /> Thoughtfully planned journeys across India</p>
      <h1>Come for the <em>darshan.</em><br />Stay for the feeling.</h1>
      <p className="hero-copy">Discover Ayodhya with a local heart and every detail taken care of.</p>
      <a className="hero-cta" href="#packages">Explore Ayodhya journeys <Icon name="arrow" size={18} /></a>
      <div className="hero-note"><span className="note-stars" aria-label="Rated 4.9 out of 5">★★★★★</span><span>Loved by travellers who journey with us</span></div>
    </div>
    <div className="search-wrap section-container"><SearchPanel onSearch={onSearch} /></div>
    <div className="hero-bottom-label"><span className="hero-bottom-line" /> AYODHYA DHAM, UTTAR PRADESH</div>
  </section>
}

function SectionHeading({ eyebrow, title, description, centered = false }) {
  return <div className={`section-heading ${centered ? 'mx-auto text-center' : ''}`}>
    <p className="eyebrow">{eyebrow}</p>
    <h2>{title}</h2>
    {description && <p className="section-description">{description}</p>}
  </div>
}

function PackageCard({ item }) {
  return <article className="package-card">
    <Link className="package-image-wrap" to={`/packages/${item.slug}`}><img src={item.imageUrl} alt={item.imageAlt} loading="lazy" /><span className="package-duration"><Icon name="clock" size={14} /> {item.durationNights} nights · {item.durationDays} days</span></Link>
    <div className="package-body">
      <div className="flex items-start justify-between gap-3"><h3><Link to={`/packages/${item.slug}`}>{item.title}</Link></h3><span className="package-card-destination">{item.destination.name}</span></div>
      <p className="package-description">{item.summary}</p>
      <div className="package-inclusions">{item.includedServices.slice(0, 3).map((inclusion) => <span key={inclusion}><Icon name="check" size={14} /> {inclusion}</span>)}</div>
      <div className="package-card-bottom"><p><small>Starting from</small><strong>₹{Number(item.pricePerPerson).toLocaleString('en-IN')}</strong><small> / person</small></p><Link className="package-link" to={`/packages/${item.slug}`}>Details <Icon name="arrow" size={16} /></Link></div>
    </div>
  </article>
}

function PackagesSection({ search }) {
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    setLoading(true)
    const params = search?.destination ? { destination: 'ayodhya-dham' } : {}
    packagesApi.get('/packages', { params }).then(({ data }) => { if (active) setPackages(data.packages) }).catch(() => { if (active) setError('Our packages could not be loaded right now.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [search])
  return <section id="packages" className="section-pad bg-white">
    <div className="section-container">
      <div className="mb-9 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <SectionHeading eyebrow="A GOOD PLACE TO BEGIN" title={<>Journeys made for <em>Ayodhya.</em></>} description="Thoughtful stays, easy local travel and space to experience the city at your own pace." />
        <a href="#contact" className="section-text-link">Need a custom trip? Talk to us <Icon name="arrow" size={16} /></a>
      </div>
        {search && <p className="search-result-note" role="status">Here are Ayodhya journeys for planning with {search.travellers} {search.travellers === 1 ? 'traveller' : 'travellers'}. Select a package to review its itinerary and per-person price.</p>}
        {error && <p className="package-alert" role="alert">{error}</p>}
        {loading ? <p role="status" className="package-empty-state">Loading available journeys…</p> : packages.length > 0 ? <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">{packages.map((item) => <PackageCard item={item} key={item.id} />)}</div> : !error && <p className="package-empty-state">No packages are currently available. Please check back soon.</p>}
        <div className="mt-7 text-center"><Link className="section-text-link mx-auto" to="/packages">Browse all packages and filters <Icon name="arrow" size={16} /></Link></div>
        <p className="sample-note">Prices shown are per person. Package details and availability are maintained by our travel team.</p>
    </div>
  </section>
}

function DestinationsSection() {
  return <section id="destinations" className="section-pad destinations-section">
    <div className="section-container">
      <div className="mb-9 flex flex-col justify-between gap-4 md:flex-row md:items-end"><SectionHeading eyebrow="PLACES WITH A STORY" title={<>India has a way of <em>staying with you.</em></>} description="Begin in Ayodhya. More of India is on our horizon." /><span className="coming-legend"><span /> Now welcoming travellers</span></div>
      <div className="destination-grid">{sampleDestinations.map((place) => <article className={`destination-card ${place.live ? 'destination-live' : 'destination-coming'}`} key={place.name}>
        <img src={place.image} alt={place.imageAlt} loading="lazy" />
        <div className="destination-overlay" />
        <div className="destination-copy"><span className="destination-status">{place.live ? 'Explore now' : 'Coming soon'}</span><h3>{place.name}</h3><p>{place.detail}</p>{place.live && <a href="#packages" aria-label="Explore Ayodhya packages"><Icon name="arrow" size={19} /></a>}</div>
      </article>)}</div>
    </div>
  </section>
}

function WhyUsSection() {
  const points = [
    { icon: 'heart', title: 'Made around you', text: 'Trips shaped around your pace, your people and the moments you came for.' },
    { icon: 'pin', title: 'Rooted in local care', text: 'Local knowledge and thoughtful coordination, from arrival to the journey home.' },
    { icon: 'shield', title: 'Clear from the start', text: 'Straightforward inclusions and friendly guidance before you confirm.' },
    { icon: 'headset', title: 'A real person to help', text: 'A helpful trip companion when you need a hand along the way.' },
  ]
  return <section id="about" className="section-pad bg-navy text-white">
    <div className="section-container why-layout">
      <div><p className="eyebrow eyebrow-light">THE GHUMO INDIA FEELING</p><h2 className="why-title">Travel should feel like <em>being welcomed.</em></h2><p className="why-intro">We bring the practical details together so you can be present for the people, places and little moments that make a journey yours.</p><a className="why-link" href="#how-it-works">Get to know our approach <Icon name="arrow" size={16} /></a></div>
      <div className="why-grid">{points.map((point, index) => <article className="why-point" key={point.title}><span className="why-number">0{index + 1}</span><span className="why-icon"><Icon name={point.icon} size={22} /></span><h3>{point.title}</h3><p>{point.text}</p></article>)}</div>
    </div>
  </section>
}

function HowItWorksSection() {
  const steps = [
    { number: '01', title: 'Tell us what matters', text: 'Choose your dates and group size, then share what you would love from the trip.' },
    { number: '02', title: 'Make it yours', text: 'Our team helps you choose a package, stay and local experiences that fit.' },
    { number: '03', title: 'Arrive. We’ll take it from here.', text: 'Once details are confirmed, your trip host helps everything feel easy on the ground.' },
  ]
  return <section id="how-it-works" className="section-pad bg-canvas">
    <div className="section-container"><SectionHeading eyebrow="EASY AS IT SHOULD BE" title={<>From first hello to <em>happy memories.</em></>} description="A little help at each step, with the important details made clear." centered />
      <div className="steps-grid">{steps.map((step, index) => <article className="step-card" key={step.number}><span className="step-number">{step.number}</span>{index < steps.length - 1 && <span className="step-connector" aria-hidden="true" />}<h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
      <div className="steps-cta"><a href="#contact" className="button-primary">Start planning with us <Icon name="arrow" size={17} /></a></div>
    </div>
  </section>
}

function TestimonialsSection() {
  return <section className="section-pad bg-white">
    <div className="section-container"><div className="testimonial-heading"><SectionHeading eyebrow="KIND WORDS, SHARED" title={<>The best part is <em>how it feels.</em></>} description="A few notes from travellers who have explored Ayodhya with us." /><div className="testimonial-rating"><span>★★★★★</span><strong>4.9 / 5</strong><small>Traveller experience rating</small></div></div>
      <div className="grid gap-5 md:grid-cols-3">{sampleTestimonials.map((review) => <figure className="testimonial-card" key={review.name}><div className="testimonial-stars" aria-label="5 out of 5 stars">★★★★★</div><blockquote>“{review.quote}”</blockquote><figcaption><span className="avatar">{review.initials}</span><span><strong>{review.name}</strong><small>{review.detail}</small></span></figcaption></figure>)}</div>
      <p className="sample-note">Illustrative sample testimonials. Customer reviews will appear here when connected to verified review data.</p>
    </div>
  </section>
}

function FAQSection() {
  return <section id="faqs" className="section-pad bg-canvas"><div className="section-container faq-layout">
    <div><SectionHeading eyebrow="GOOD TO KNOW" title={<>A few things you <em>might be wondering.</em></>} description="Still have a question? Our team is happy to help you plan." /><a className="section-text-link mt-6" href={`mailto:${contactEmail}?subject=${encodeURIComponent('Question about an Ayodhya trip')}`}>Ask us anything <Icon name="arrow" size={16} /></a></div>
    <div className="faq-list">{faqs.map((item, index) => <details className="faq-item" key={item.question} open={index === 0}><summary>{item.question}<span className="faq-toggle" aria-hidden="true" /></summary><p>{item.answer}</p></details>)}</div>
  </div></section>
}

function Footer() {
  return <footer id="contact" className="site-footer">
    <div className="section-container">
      <div className="footer-cta"><div><p className="eyebrow eyebrow-light">YOUR AYODHYA STORY STARTS HERE</p><h2>Let’s plan a journey <em>you’ll remember.</em></h2><p>Tell us what you have in mind. We’ll help with the next step.</p></div><a href={`mailto:${contactEmail}?subject=${encodeURIComponent('Plan my Ayodhya journey')}`} className="footer-cta-button">Talk to our travel team <Icon name="arrow" size={18} /></a></div>
      <div className="footer-main"><div className="footer-brand"><a href="#home" className="footer-logo"><span className="brand-mark brand-mark-light"><Icon name="compass" size={21} /></span> ghumo<span>india.</span></a><p>Closer to the places that move you.<br />Thoughtful journeys across India.</p></div>
        <div className="footer-column"><h3>Explore</h3><a href="#packages">Ayodhya packages</a><a href="#destinations">Destinations</a><a href="#how-it-works">How it works</a></div>
        <div className="footer-column"><h3>Get in touch</h3><a href={`mailto:${contactEmail}`}><Icon name="mail" size={16} /> {contactEmail}</a><a href="#faqs">Travel questions</a><a href="#about">Our approach</a></div>
        <div className="footer-note"><span>✦</span><p>Travel thoughtfully.<br />Carry the feeling with you.</p></div>
      </div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} Ghumo India. Made with care in India.</span><a href="#home">Back to top ↑</a></div>
    </div>
  </footer>
}

export default function HomePage() {
  const [search, setSearch] = useState(null)
  function handleSearch(criteria) {
    setSearch(criteria)
    window.setTimeout(() => document.getElementById('packages')?.scrollIntoView({ behavior: 'smooth' }), 0)
  }
  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <Header />
    <main id="main-content">
      <Hero onSearch={handleSearch} />
      <PackagesSection search={search} />
      <DestinationsSection />
      <WhyUsSection />
      <HowItWorksSection />
      <TestimonialsSection />
      <FAQSection />
    </main>
    <Footer />
  </>
}
