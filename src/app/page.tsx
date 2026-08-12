"use client"

import Link from "next/link"
import Image from "next/image"
import { useEffect, useRef } from "react"
import gsap from "gsap"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ArrowRight, Star, Palette, Zap, Shield, Users } from "lucide-react"
import heroImage from "@/assets/herosection.png"

export default function Home() {
  const heroRef = useRef<HTMLElement>(null)
  const labelRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const textRef = useRef<HTMLParagraphElement>(null)
  const buttonsRef = useRef<HTMLDivElement>(null)
  const imageContainerRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLDivElement>(null)
  const floatCardRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } })

      // Set initial states
      gsap.set([labelRef.current, headingRef.current, textRef.current, buttonsRef.current], { 
        y: 30, 
        opacity: 0 
      })
      gsap.set(imageContainerRef.current, { 
        opacity: 0 
      })
      gsap.set(imageRef.current, {
        scale: 1
      })
      gsap.set(floatCardRef.current, {
        y: 20,
        opacity: 0
      })

      // Image slow scale loop
      gsap.to(imageRef.current, {
        scale: 1.08,
        duration: 25,
        ease: "none",
        repeat: -1,
        yoyo: true
      })

      // Entry Animations
      tl.to(imageContainerRef.current, { opacity: 1, duration: 1.2 })
        .to(labelRef.current, { y: 0, opacity: 1, duration: 0.8 }, "-=0.6")
        .to(headingRef.current, { y: 0, opacity: 1, duration: 0.8 }, "-=0.6")
        .to(textRef.current, { y: 0, opacity: 1, duration: 0.8 }, "-=0.6")
        .to(buttonsRef.current, { y: 0, opacity: 1, duration: 0.8 }, "-=0.6")
        .to(floatCardRef.current, { y: 0, opacity: 1, duration: 0.8 }, "-=0.4")

      // Floating card loop
      gsap.to(floatCardRef.current, {
        y: -10,
        duration: 2.5,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
        delay: 1.5
      })
    }, heroRef)

    return () => ctx.revert()
  }, [])

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section ref={heroRef} className="relative w-full h-[90vh] min-h-[600px] flex items-center overflow-hidden border-b bg-[#0F0F0F]">
        {/* Full-width Background Image */}
        <div ref={imageContainerRef} className="absolute inset-0 w-full h-full z-0 overflow-hidden bg-black">
          <div ref={imageRef} className="absolute inset-0 w-full h-full">
            <Image
              src={heroImage}
              alt="Premium Creative Workspace"
              fill
              className="object-cover object-center"
              priority
              sizes="100vw"
            />
          </div>
          {/* Gradient Overlays for readability (left to right, dark) */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F0F0F]/95 via-[#0F0F0F]/70 to-transparent z-10" />
          <div className="absolute inset-0 bg-black/30 z-10 md:hidden" /> {/* Extra dark on mobile */}
        </div>

        <div className="container px-4 md:px-8 mx-auto relative z-20 flex flex-col lg:flex-row items-center justify-between">
          
          {/* Left Text Overlay */}
          <div className="max-w-2xl text-left w-full pt-16 lg:pt-0 relative">
            {/* Depth effect: glow layer behind text instead of backdrop-blur to prevent artifacts */}
            <div className="absolute -inset-20 bg-black/60 blur-[80px] rounded-full -z-10 hidden md:block" />

            <div ref={labelRef} className="mb-6 inline-block">
              <span className="text-xs font-bold tracking-[0.2em] text-white/80 uppercase">
                The Premium Creative Platform
              </span>
            </div>
            
            <h1 ref={headingRef} className="text-5xl md:text-6xl lg:text-7xl font-black tracking-tighter text-white leading-[1.05] mb-6 drop-shadow-2xl">
              Crafting Digital Masterpieces
            </h1>
            
            <p ref={textRef} className="text-lg md:text-xl text-white/80 max-w-[500px] leading-relaxed mb-10 font-medium">
              BrandLore connects visionary companies with the world's most talented freelance designers.
            </p>
            
            <div ref={buttonsRef} className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
              <Link href="/login?tab=signup&role=business" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto rounded-full px-8 h-14 text-base font-semibold bg-white text-black hover:bg-gray-200 border-none">
                  Scale Your Design
                </Button>
              </Link>
              <Link href="/login?tab=signup&role=freelancer" className="w-full sm:w-auto">
                <Button size="lg" variant="outline" className="w-full sm:w-auto rounded-full px-8 h-14 text-base font-semibold border-2 border-white/30 text-white hover:bg-white/10 bg-transparent">
                  Join as a Creative
                </Button>
              </Link>
            </div>
          </div>

          {/* Right Floating Element */}
          <div className="hidden lg:flex flex-1 justify-end items-center relative h-full mt-12 lg:mt-0">
             <div ref={floatCardRef} className="bg-black/80 p-6 rounded-2xl shadow-[0_0_40px_-10px_rgba(0,0,0,0.6)] border border-white/10 w-72 max-w-sm mr-4 xl:mr-12 relative overflow-hidden">
                {/* Subtle inner glow to replace glassmorphism */}
                <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
                <div className="relative z-10">
                  <div className="flex items-center gap-4 mb-4">
                    <div className="bg-white/10 p-3 rounded-xl text-white">
                      <Star className="h-6 w-6 fill-white" />
                    </div>
                    <div>
                      <span className="block text-base font-black text-white uppercase tracking-wide">Top Rated</span>
                      <span className="block text-sm text-white/70">Premium Talent</span>
                    </div>
                  </div>
                  <p className="text-sm text-white/80 italic leading-snug">
                    "The most exclusive network of designers we've ever worked with."
                  </p>
                </div>
             </div>
          </div>

        </div>
      </section>

      {/* Features Section */}
      <section className="py-24 bg-muted/30">
        <div className="container px-4 md:px-8 mx-auto">
          <div className="text-center max-w-[800px] mx-auto mb-16 space-y-4">
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight">Built for Excellence</h2>
            <p className="text-lg text-muted-foreground italic">
              Simple, powerful, and curated for high-quality outcomes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { icon: Palette, title: "Vetted Talent", desc: "Every designer is hand-reviewed for quality and professionalism." },
              { icon: Zap, title: "Rapid Execution", desc: "Go from concept to final delivery faster than ever before." },
              { icon: Shield, title: "Direct Collaboration", desc: "Seamless communication and project tracking for peace of mind." },
              { icon: Users, title: "Managed Flow", desc: "Tools designed specifically for creative collaboration." }
            ].map((feature, idx) => (
              <Card key={idx} className="bg-background border-none shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="pt-8 pb-6 px-6 space-y-4">
                  <div className="bg-primary/10 w-12 h-12 rounded-lg flex items-center justify-center text-primary mb-2">
                    <feature.icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-xl font-bold">{feature.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">{feature.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-16 border-t border-b">
        <div className="container px-4 md:px-8 mx-auto">
          <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground mb-8">
            Trusted by Forward-Thinking Brands
          </p>
          <div className="flex flex-wrap justify-center items-center gap-12 md:gap-20 opacity-50 grayscale hover:grayscale-0 transition-all duration-500">
            {["VOX", "ZENTRA", "LORE", "AETHER", "OAK"].map((brand) => (
              <span key={brand} className="text-2xl font-black italic tracking-tighter">{brand}</span>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 relative overflow-hidden">
        <div className="container px-4 md:px-8 mx-auto relative z-10">
          <div className="bg-primary rounded-3xl p-8 md:p-16 text-center text-primary-foreground space-y-8 shadow-2xl">
            <h2 className="text-4xl md:text-6xl font-black tracking-tighter">Ready to Build the Future?</h2>
            <p className="text-xl text-primary-foreground/80 max-w-[600px] mx-auto">
              Join the 1,000+ brands and creators already redefining the digital landscape on BrandLore.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
              <Link href="/discover">
                <Button size="lg" variant="secondary" className="rounded-full px-12 text-lg font-bold h-16">
                  Discover Talent
                </Button>
              </Link>
              <Button size="lg" variant="outline" className="rounded-full px-12 text-lg font-bold h-16 border-2 border-primary-foreground bg-transparent hover:bg-white/10">
                View Portfolio
              </Button>
            </div>
          </div>
        </div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-[500px] bg-primary/5 -skew-y-6 pointer-events-none" />
      </section>
    </div>
  )
}