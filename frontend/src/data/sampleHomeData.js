// Demonstration content for the homepage. Replace these exports with API data
// when the destinations and packages endpoints are available.
export const samplePackages = [
  {
    id: 'ayodhya-essentials',
    title: 'Ayodhya Essentials',
    duration: '2 nights · 3 days',
    description: 'A gentle introduction to the sacred city, with time for darshan and the riverfront.',
    price: 12999,
    rating: '4.9',
    reviews: 128,
    badge: 'Most loved',
    image: 'https://images.unsplash.com/photo-1606293926075-69a00dbfde81?auto=format&fit=crop&w=1000&q=85',
    imageAlt: 'Illuminated Indian temple at dusk',
    inclusions: ['Stay near the temple', 'Breakfast', 'Local transfers'],
  },
  {
    id: 'ayodhya-sarju',
    title: 'Sarju Sunrise Retreat',
    duration: '3 nights · 4 days',
    description: 'Slow mornings, a guided heritage walk and an unhurried evening by the Sarayu.',
    price: 18499,
    rating: '4.8',
    reviews: 86,
    badge: 'Slow travel',
    image: 'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=1000&q=85',
    imageAlt: 'Historic Indian monument reflected in a pool',
    inclusions: ['Boutique hotel', 'Breakfast & dinner', 'Guided city tour'],
  },
  {
    id: 'ayodhya-family',
    title: 'Ayodhya, Together',
    duration: '3 nights · 4 days',
    description: 'A comfortable family journey with thoughtful pacing and a dedicated trip host.',
    price: 22999,
    rating: '5.0',
    reviews: 54,
    badge: 'Family pick',
    image: 'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=1000&q=85',
    imageAlt: 'Ornate Indian architecture under a clear sky',
    inclusions: ['Premium stay', 'All meals', 'Private vehicle & host'],
  },
]

export const sampleDestinations = [
  { name: 'Ayodhya Dham', detail: 'Faith, heritage & the Sarayu', image: 'https://images.unsplash.com/photo-1606293926075-69a00dbfde81?auto=format&fit=crop&w=900&q=85', imageAlt: 'Temple architecture in warm evening light', live: true },
  { name: 'Varanasi', detail: 'Ancient lanes & Ganga aarti', image: 'https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=900&q=85', imageAlt: 'Historic Indian architecture beside water', live: false },
  { name: 'Jaipur', detail: 'Royal stories in the Pink City', image: 'https://images.unsplash.com/photo-1599661046827-dacff0c0f09a?auto=format&fit=crop&w=900&q=85', imageAlt: 'Pink sandstone palace in Jaipur', live: false },
  { name: 'Kerala', detail: 'Backwaters, green hills & slow days', image: 'https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=900&q=85', imageAlt: 'Traditional houseboat on Kerala backwaters', live: false },
]

export const sampleTestimonials = [
  { quote: 'Everything felt considered, from the station pickup to the quiet time we had at the ghats. We could simply be present.', name: 'Ananya & Rohan', detail: 'Ayodhya · March 2025', initials: 'AR' },
  { quote: 'Our parents were travelling with us, and the team made the whole trip feel calm and easy. We are already planning a return.', name: 'Meera Shah', detail: 'Family trip · January 2025', initials: 'MS' },
  { quote: 'The local guide brought the city to life without rushing us. It felt personal in all the right ways.', name: 'Kabir Malhotra', detail: 'Ayodhya · December 2024', initials: 'KM' },
]

export const faqs = [
  { question: 'What is included in an Ayodhya package?', answer: 'Each package clearly lists its inclusions. Depending on the option, that can include hotel accommodation, selected meals, local transfers, sightseeing and on-trip assistance. Travel to Ayodhya is arranged separately unless the package says otherwise.' },
  { question: 'Can you arrange pickup from the airport or railway station?', answer: 'Yes. Pickup and drop-off can be included in eligible packages. Share your arrival details when you enquire so the trip team can confirm the vehicle and timing.' },
  { question: 'Can I customise my travel dates or hotel?', answer: 'We can discuss date, room and hotel preferences before confirming a trip. Availability and any price difference depend on your requested dates.' },
  { question: 'Are other destinations available to book yet?', answer: 'Ayodhya Dham is our first destination. Varanasi, Jaipur and Kerala are shown as places we hope to add; they are not currently bookable through Ghumo India.' },
]
