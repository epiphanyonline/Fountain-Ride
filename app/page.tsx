
import Link from 'next/link'
import MarketplaceNav from './components/MarketplaceNav'

const steps = [
  {
    number: '01',
    title: 'Choose your service',
    description: 'Hire a driver for your car or hire a car with a driver.',
  },
  {
    number: '02',
    title: 'Tell us what you need',
    description: 'Share your journey, schedule and booking requirements.',
  },
  {
    number: '03',
    title: 'Review your offer',
    description: 'Receive a quotation, discuss the details and agree on the price.',
  },
  {
    number: '04',
    title: 'Confirm your booking',
    description: 'Follow the available payment and confirmation steps.',
  },
]

export default function Home() {
  return (
    <>
      <MarketplaceNav />

      <main className="min-h-screen bg-[#F8F7FB] text-slate-950">
        <section
          id="services"
          className="mx-auto max-w-7xl scroll-mt-24 px-5 pt-6 pb-12 sm:px-8 sm:pt-8 lg:px-10 lg:pt-10 lg:pb-16"
        >
          <div className="grid gap-4 lg:grid-cols-[2fr_1fr] lg:items-start">
            <article className="rounded-[2rem] bg-[#10172A] p-7 text-white shadow-xl sm:p-10 lg:p-12">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-purple-300">Vehicle + driver included</p>
              <h1 className="mt-4 text-5xl font-black tracking-tight sm:text-6xl">Hire a Car</h1>
              <p className="mt-4 max-w-lg text-base leading-7 text-slate-300 sm:text-lg">
                Find a car for airport transfers, family outings, business travel or longer journeys. Every hire comes with a driver.
              </p>
              <Link href="/cars" className="mt-7 inline-flex w-full items-center justify-center gap-3 rounded-2xl bg-purple-600 px-6 py-4 font-black transition hover:bg-purple-500 sm:w-auto">
                Explore Available Cars <span aria-hidden="true">→</span>
              </Link>
            </article>
            <article className="rounded-[1.5rem] border border-purple-100 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-2xl font-black tracking-tight">Hire a Driver</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">Already have a car? Book a professional driver for your own vehicle.</p>
              <Link href="/hire-driver" className="mt-5 inline-flex items-center gap-2 rounded-xl border border-purple-200 px-5 py-3 text-sm font-bold text-purple-800 transition hover:bg-purple-50">
                Hire a Driver <span aria-hidden="true">→</span>
              </Link>
            </article>
          </div>
        </section>

        {/* How it works */}
        <section className="bg-white py-20 lg:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
            <p className="text-xs font-black uppercase tracking-[0.22em] text-purple-700">
              Simple by design
            </p>

            <h2 className="mt-4 max-w-3xl text-4xl font-black tracking-[-0.04em] sm:text-5xl">
              From request to agreement.
            </h2>

            <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step) => (
                <div
                  key={step.number}
                  className="rounded-3xl border border-slate-100 bg-[#F8F7FB] p-7"
                >
                  <span className="text-3xl font-black text-purple-700">
                    {step.number}
                  </span>

                  <h3 className="mt-7 text-xl font-black">
                    {step.title}
                  </h3>

                  <p className="mt-3 leading-7 text-slate-600">
                    {step.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Opportunities for drivers and owners */}
        <section className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-10">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-[2rem] bg-purple-700 p-8 text-white sm:p-10">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-purple-200">
                For Fountain Ride customers
              </p>

              <h2 className="mt-5 text-3xl font-black sm:text-4xl">
                Your bookings, all in one place.
              </h2>

              <p className="mt-5 leading-8 text-purple-100">
                Access your saved booking details and keep track of the
                rides and drivers you request.
              </p>

              <Link
                href="/rider"
                className="mt-8 inline-flex rounded-2xl bg-white px-6 py-4 font-bold text-purple-800"
              >
                My Bookings
              </Link>
            </div>

            <div className="rounded-[2rem] bg-[#10172A] p-8 text-white sm:p-10">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-purple-300">
                For vehicle owners
              </p>

              <h2 className="mt-5 text-3xl font-black sm:text-4xl">
                Put your vehicle to work.
              </h2>

              <p className="mt-5 leading-8 text-slate-300">
                List your eligible vehicle and connect with customers seeking
                chauffeur-driven car hire.
              </p>

              <Link
                href="/list-your-car"
                className="mt-8 inline-flex rounded-2xl bg-purple-600 px-6 py-4 font-bold text-white"
              >
                Vehicle Owner Portal
              </Link>
            </div>
          </div>
        </section>

        {/* Final call to action */}
        <section className="bg-[#080D1C] px-5 py-20 text-center text-white sm:px-8 lg:py-28">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-purple-300">
            Fountain Ride Mobile Garage™
          </p>

          <h2 className="mx-auto mt-5 max-w-4xl text-4xl font-black tracking-[-0.045em] sm:text-6xl">
            Your journey.
            <span className="block text-purple-400">
              Your choice.
            </span>
          </h2>

          <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-slate-300">
            Beginning in Ibadan, with a vision to make professional transport
            services more accessible across Nigeria.
          </p>

          <Link
            href="#services"
            className="mt-9 inline-flex rounded-2xl bg-purple-600 px-8 py-4 font-bold text-white transition hover:bg-purple-500"
          >
            Find Your Way to Move
          </Link>
        </section>

        {/* Footer */}
        <footer className="border-t border-slate-200 bg-white px-5 py-8 sm:px-8">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-4 text-sm text-slate-500 sm:flex-row">
            <span>
              © {new Date().getFullYear()} Fountain Ride. Mobile Garage™.
            </span>

            <div className="flex flex-wrap gap-5">
              <Link
                href="/hire-driver"
                className="hover:text-purple-700"
              >
                Hire a Driver
              </Link>

              <Link
                href="/cars"
                className="hover:text-purple-700"
              >
                Hire a Car
              </Link>

              <Link
                href="/driver/login"
                className="hover:text-purple-700"
              >
                Driver Portal
              </Link>
            </div>
          </div>
        </footer>
      </main>
    </>
  )
}
