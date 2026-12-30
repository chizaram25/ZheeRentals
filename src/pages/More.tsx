import { FREE_CANCEL_HOURS, TURNAROUND_HOURS } from '../../shared/booking.ts'
import { lagosToday, longDate } from '../../shared/dates.ts'
import { durations, offers, serviceFee } from '../../shared/catalog.ts'
import { naira } from '../../shared/pricing.ts'
import { cities, findOccasion } from '../data'
import { Button } from '../Button'
import { Icon } from '../ui'

export function OfferCards() {
  const live = offers.filter((o) => lagosToday() <= o.until)
  if (!live.length) return <p>There are no offers right now.</p>
  return (
    <div className="offers">
      {live.map((o) => {
        const occasion = findOccasion(o.occasion)!
        return (
          <a key={o.occasion} href={`#cars-${o.occasion}`}>
            <img src={occasion.image} alt="" />
            <div>
              <h3>{occasion.name} packages</h3>
              <b>{o.percent}% off</b>
              <p>Book by {longDate(o.until).replace(/^\w+, /, '')}</p>
              <span>See cars<Icon name="next" /></span>
            </div>
          </a>
        )
      })}
    </div>
  )
}

export const Offers = () => (
  <div className="wrap">
    <h1>Offers</h1>
    <p className="lead">There is no code to enter. The discount comes off the car and package when you book.</p>
    <OfferCards />
  </div>
)

/** Written when shown, because the prices and areas come from the database. */
const questions = () => [
  ['Who provides the cars?', 'Car rental companies in each city. ZheeRentals shows you who they are, what they have and what is free, and takes the booking for them.'],
  ['Can I book a Lagos car in Abuja?', 'No. Every car belongs to one rental company and can only be booked in that company\'s city. Once it is booked, nobody else can book it for that time.'],
  ['Does every car come with a driver?', 'Yes. The driver is included in the price, and we do not offer self-drive hire.'],
  ['Can I cancel?', `Yes. Cancelling is free up to ${FREE_CANCEL_HOURS} hours before pickup. Open the booking under My bookings and choose Cancel booking.`],
  ['Can I change a booking?', 'Not directly. Cancel it and book again with the new details, as long as pickup is more than 48 hours away.'],
  ['How is the price worked out?', `It starts from the car's day rate. ${durations.filter((d) => d.share < 1).map((d) => `${d.name} cost ${Math.round(d.share * 100)}% of it`).join(', ')}. We then add your package and extras, take off any offer, and add a ${naira(serviceFee)} service fee. You see every line before you confirm.`],
  ['Why is a car unavailable when its booking has finished?', `The company keeps each car back for ${TURNAROUND_HOURS} hours after a hire to clean it and drive it back.`],
  ['Where do you pick up?', `${cities.map((c) => `In ${c.name}: ${c.areas.join(', ')}.`).join(' ')} Choose your area when you book.`],
  ['How can my rental company join?', 'Sign out, then choose Are you a car rental company on the start page. You get a dashboard to add your cars and see your bookings. We check each new company before customers can see it.'],
  ['How do I know a company is real?', 'Companies marked Checked have been looked up in the CAC register, called, and seen in person or on video. We match each car to its number plate too. Your booking shows the plate, so check it before you get in. If anything looks wrong, do not pay, and do not get in.'],
  ['How do I pay?', 'You can choose card, bank transfer or cash to the driver. Payment is a demo in this project, so no money is ever taken.'],
]

export const Faq = ({ count }: { count?: number }) => (
  <div className="faq">
    {questions().slice(0, count).map(([q, a]) => <details key={q}><summary>{q}<Icon name="next" /></summary><p>{a}</p></details>)}
  </div>
)

export const Help = () => (
  <div className="narrow wide">
    <h1>How can we help?</h1>
    <Faq />
    <div className="panel">
      <h2>Contact</h2>
      <p>ZheeRentals is a made-up company for a portfolio project, so there is no phone line or inbox behind it.</p>
      <Button line href="#bookings">Go to my bookings</Button>
    </div>
  </div>
)
