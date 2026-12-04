import 'dotenv/config'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient } from '@prisma/client'

const connection = new URL(process.env.DATABASE_URL)
const adapter = new PrismaMariaDb({
  host: connection.hostname,
  port: Number(connection.port || 3306),
  user: decodeURIComponent(connection.username),
  password: decodeURIComponent(connection.password),
  database: decodeURIComponent(connection.pathname.slice(1)),
  ...(process.env.DATABASE_SSL === 'true' ? { ssl: true } : {}),
  connectionLimit: 3,
})
const prisma = new PrismaClient({ adapter })

const destination = await prisma.destination.upsert({
  where: { slug: 'ayodhya-dham' },
  update: {},
  create: { name: 'Ayodhya Dham', slug: 'ayodhya-dham', summary: 'Temple heritage, sacred riverfronts and the warmth of Awadh.' },
})

const packages = [
  {
    slug: 'ayodhya-essentials', title: 'Ayodhya Essentials', summary: 'A gentle introduction to Ayodhya, with time for darshan and the riverfront.',
    description: 'A thoughtfully paced visit to Ayodhya with comfortable accommodation, local transfers and time to explore the city at your own pace.',
    durationDays: 3, durationNights: 2, pricePerPerson: 12999, imageUrl: '/images/ayodhya-ram-mandir.png', imageAlt: 'Ram Mandir illuminated at dusk in Ayodhya',
    includedServices: ['2 nights hotel accommodation', 'Daily breakfast', 'Railway station pickup and drop', 'Local sightseeing transfers', 'Trip assistance'],
    excludedServices: ['Travel to and from Ayodhya', 'Lunch and dinner', 'Personal expenses and donations'],
    itinerary: [
      { dayNumber: 1, title: 'Arrive in Ayodhya', description: 'Meet your local driver and settle into your hotel before a relaxed introduction to the city.', activities: ['Station pickup', 'Hotel check-in', 'Evening at leisure'] },
      { dayNumber: 2, title: 'Temple heritage and the Sarayu', description: 'Spend the day exploring Ayodhya with time for darshan and the riverfront.', activities: ['Breakfast at hotel', 'Ram Mandir visit', 'Hanuman Garhi', 'Sarayu riverfront at sunset'] },
      { dayNumber: 3, title: 'A calm farewell', description: 'Enjoy breakfast and a final unhurried morning before your transfer.', activities: ['Breakfast at hotel', 'Hotel checkout', 'Station drop-off'] },
    ],
  },
  {
    slug: 'sarju-sunrise-retreat', title: 'Sarayu Sunrise Retreat', summary: 'Slow mornings, heritage walks and an unhurried evening by the Sarayu.',
    description: 'A longer stay for travellers who want time for guided heritage, peaceful mornings and Ayodhya’s evening river rituals.',
    durationDays: 4, durationNights: 3, pricePerPerson: 18499, imageUrl: '/images/sarayu-aarti-ghat.png', imageAlt: 'Evening aarti on the Sarayu riverfront in Ayodhya',
    includedServices: ['3 nights boutique hotel', 'Daily breakfast and one dinner', 'Station pickup and drop', 'Guided heritage walk', 'Local sightseeing transfers'],
    excludedServices: ['Travel to and from Ayodhya', 'Two dinners and all lunches', 'Personal expenses'],
    itinerary: [
      { dayNumber: 1, title: 'Welcome to Ayodhya', description: 'Arrive, check in and settle into the slower rhythm of the city.', activities: ['Station pickup', 'Hotel check-in', 'Welcome dinner'] },
      { dayNumber: 2, title: 'Stories of the old city', description: 'Walk through key temples and historic neighbourhoods with a local guide.', activities: ['Breakfast', 'Guided heritage walk', 'Hanuman Garhi', 'Free evening'] },
      { dayNumber: 3, title: 'The Sarayu at sunrise', description: 'Enjoy an early riverfront visit followed by a relaxed day and evening aarti.', activities: ['Sunrise riverfront visit', 'Breakfast', 'Afternoon at leisure', 'Evening aarti'] },
      { dayNumber: 4, title: 'Until next time', description: 'Have breakfast before your comfortable transfer to the station.', activities: ['Breakfast', 'Hotel checkout', 'Station drop-off'] },
    ],
  },
  {
    slug: 'ayodhya-together', title: 'Ayodhya, Together', summary: 'A comfortable family journey with thoughtful pacing and a dedicated trip host.',
    description: 'A family-friendly Ayodhya visit with private local transport, included meals and a trip host to help the days run smoothly.',
    durationDays: 4, durationNights: 3, pricePerPerson: 22999, imageUrl: '/images/sarayu-aarti-close.png', imageAlt: 'Devotees gathered for the evening aarti in Ayodhya',
    includedServices: ['3 nights premium hotel', 'All meals', 'Private station transfers', 'Private sightseeing vehicle', 'Dedicated trip host'],
    excludedServices: ['Travel to and from Ayodhya', 'Personal shopping and expenses', 'Additional room upgrades'],
    itinerary: [
      { dayNumber: 1, title: 'Family arrival', description: 'Your trip host welcomes you and helps everyone settle into the hotel.', activities: ['Private station pickup', 'Hotel check-in', 'Dinner at hotel'] },
      { dayNumber: 2, title: 'Ayodhya at an easy pace', description: 'Visit the city’s key temples with breaks and flexible timing for your group.', activities: ['Breakfast', 'Ram Mandir visit', 'Lunch at hotel', 'Hanuman Garhi'] },
      { dayNumber: 3, title: 'A day by the river', description: 'Enjoy an easy morning, a local lunch and the riverfront aarti together.', activities: ['Breakfast', 'Morning at leisure', 'Local lunch', 'Sarayu aarti'] },
      { dayNumber: 4, title: 'A comfortable departure', description: 'Your host coordinates checkout and the group transfer to the station.', activities: ['Breakfast', 'Hotel checkout', 'Private station drop-off'] },
    ],
  },
]

for (const item of packages) {
  const { itinerary, ...packageFields } = item
  await prisma.package.upsert({
    where: { slug: item.slug },
    update: { ...packageFields, itinerary: { deleteMany: {}, create: itinerary } },
    create: { ...packageFields, destinationId: destination.id, itinerary: { create: itinerary } },
  })
}

await prisma.$disconnect()
console.log(`Seeded ${packages.length} Ayodhya packages.`)
