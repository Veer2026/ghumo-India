const packageFilterKeys = new Set(['destination', 'minPrice', 'maxPrice', 'minDuration', 'maxDuration'])

export function tripSearchParams({ date, travellers }) {
  const params = new URLSearchParams()
  params.set('destination', 'ayodhya-dham')
  if (date) params.set('travelDate', date)
  const count = Number(travellers)
  if (Number.isInteger(count) && count >= 1 && count <= 20) params.set('travellers', String(count))
  return params
}

export function packageApiFilters(params) {
  return Object.fromEntries([...params.entries()].filter(([key]) => packageFilterKeys.has(key)))
}

export function bookingPrefill(params) {
  const date = params.get('travelDate') || ''
  const calendarDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    && Number.isFinite(new Date(`${date}T00:00:00.000Z`).getTime())
    && new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) === date
  const parsedCount = Number(params.get('travellers'))
  return {
    travelDate: calendarDate ? date : '',
    travellerCount: Number.isInteger(parsedCount) ? Math.max(1, Math.min(20, parsedCount)) : 1,
  }
}
