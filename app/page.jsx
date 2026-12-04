"use client";

import { motion } from "framer-motion";
import Brand from "@/components/Brand";
import Exprole from "@/components/Exprole";
import { AboutSection } from "@/components/AboutSection";

import FeaturedCars from "@/components/FeaturedCars";
import Hero from "@/components/Hero";
import ListYourCarSection from "@/components/ListYourCarSection";
import Testimonials from "@/components/Testimonials";

export default function Home() {
  return (
    <>
     {/* Hero Section */}
      <Hero />
      {/* Brand Section */}
      <div className="mt-10 flex flex-col items-center justify-center">
        <Brand />
      </div>

      <main className="bg-white px-4 py-6 font-[Arial,Helvetica,sans-serif] text-[#111310] antialiased sm:px-8 sm:py-8">
        <div className="mx-auto w-full bg-white px-5 pb-4 pt-4 sm:px-[26px]">
          <AboutSection />
        </div>
      </main>

      {/* Exprole Section */}
      <div className="">
        <Exprole />
      </div>

      {/* Featured Cars Section */}
      <FeaturedCars />

      {/* List Your Car Section */}
      <ListYourCarSection />

      {/* Brand Marquee */}
      <div className="mt-10 flex flex-col items-center justify-center">
        <Brand />
      </div>

      {/* Testimonials Section */}
      <Testimonials />

    </>
  );
}
