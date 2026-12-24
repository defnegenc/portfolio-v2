export type WeatherReading = { text: string; place: string }

export default function WeatherLine({ reading }: { reading: WeatherReading }) {
  const place = /^New York(, New York)?$/.test(reading.place) ? 'New York City' : reading.place
  const condition = reading.text === 'partly cloudy' ? 'cloudy and clear' : reading.text
  const lead = /showers|thunderstorms|snow grains/.test(condition) ? 'There are'
    : /drizzle|rain$|snow$|freezing fog/.test(condition) ? 'There is' : 'It is'
  return (
    <>{lead} <span className="weather-condition" style={{ color: 'var(--award)' }}>{condition}</span> in {place || 'your area'}.</>
  )
}
