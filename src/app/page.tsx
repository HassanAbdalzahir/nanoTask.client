'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import Hero from '@/components/landing/Hero'
import Features from '@/components/landing/Features'
import CTA from '@/components/landing/CTA'

export default function LandingPage() {
  const { isAuthenticated } = useAuthStore()
  const router = useRouter()

  // Only redirect if authenticated, otherwise show landing page
  useEffect(() => {
    if (isAuthenticated) {
      router.push('/dashboard')
    }
  }, [isAuthenticated, router])

  // Show landing page if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="relative w-full min-h-screen overflow-x-hidden">
        <Hero />
        <div className="h-0 sm:h-8 lg:h-16" /> {/* Spacing between Hero and Features */}
        <Features />
        <div className="h-0 sm:h-8 lg:h-16" /> {/* Spacing between Features and CTA */}
        <CTA />
      </div>
    )
  }

  // Loading state while checking auth
  return (
    <div className="flex items-center justify-center min-h-screen cosmic-gradient w-full">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-purple-500"></div>
    </div>
  )
}
