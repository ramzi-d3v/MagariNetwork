"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"

export default function Act() {
  return (
    <section aria-labelledby="journey-heading" className="bg-white px-6 py-12 md:px-10 md:py-16 lg:px-16">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-8 md:flex-row">
        <div className="flex flex-1 flex-col items-start">
          <h2 id="journey-heading" className="mb-6 text-2xl font-bold text-gray-900 sm:text-3xl lg:text-4xl">
            Ready to Start Your Journey?
          </h2>
          <Link
            href="/Explore"
            className="inline-flex items-center gap-2 rounded-full bg-[#76945e] px-8 py-4 text-lg font-semibold text-white transition-colors hover:bg-[#87A96B]"
          >
            Get Started <ArrowRight size={20} />
          </Link>
        </div>

        <div className="flex min-h-[220px] flex-1 items-center rounded-3xl bg-[#f8faf7] p-8 sm:p-10">
          <div className="text-base font-medium text-gray-800">
            <p className="font-bold">Not sure where to start?</p>
            <p className="mt-4 leading-relaxed text-gray-600">
              Tell us what you’re looking for and we’ll narrow down the best options based on your lifestyle and budget.
            </p>
            <p className="mt-6 inline-block border-b-2 border-[#87A96B] pb-1 font-semibold text-gray-800">
              Time to get excited
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
