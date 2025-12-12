'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { ArrowRight, Sparkles } from 'lucide-react'

export default function CTA() {
  return (
    <section 
      className="relative py-20 sm:py-32 px-4 sm:px-6 lg:px-8 overflow-hidden w-full" 
      style={{ textAlign: 'center' }}
    >
      <div 
        className="w-full max-w-4xl mx-auto" 
        style={{ textAlign: 'center', marginLeft: 'auto', marginRight: 'auto' }}
      >
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="text-center"
          style={{ textAlign: 'center', width: '100%' }}
        >
          <motion.div
            className="inline-block mb-6"
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
            style={{ display: 'block', marginLeft: 'auto', marginRight: 'auto' }}
          >
            <Sparkles className="w-12 h-12 sm:w-16 sm:h-16 text-purple-400 mx-auto" />
          </motion.div>

          <h2 
            className="text-4xl sm:text-5xl md:text-6xl font-bold mb-4 sm:mb-6 text-gradient px-4" 
            style={{ 
              textAlign: 'center', 
              marginLeft: 'auto', 
              marginRight: 'auto',
              display: 'block',
              width: '100%'
            }}
          >
            Ready to Transform Your Workflow?
          </h2>

          <p 
            className="text-lg sm:text-xl text-gray-400 mb-8 sm:mb-12 max-w-2xl mx-auto px-4" 
            style={{ 
              textAlign: 'center', 
              marginLeft: 'auto', 
              marginRight: 'auto',
              display: 'block'
            }}
          >
            Join teams that are reaching for the stars. Start your cosmic journey 
            with NanoTask today.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center px-4">
            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-8 sm:px-10 py-4 sm:py-5 bg-gradient-to-r from-purple-600 to-blue-600 rounded-full text-white font-semibold text-base sm:text-lg glow-purple hover:glow-blue transition-all duration-300"
              >
                Start Free Trial
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
              </Link>
            </motion.div>

            <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
              <Link
                href="/login"
                className="inline-block px-8 sm:px-10 py-4 sm:py-5 glass-card rounded-full text-white font-semibold text-base sm:text-lg border border-purple-500/30 hover:border-purple-500/50 transition-all duration-300"
              >
                Sign In
              </Link>
            </motion.div>
          </div>
        </motion.div>
      </div>

      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          className="absolute top-1/4 left-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl"
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.3, 0.5, 0.3],
          }}
          transition={{
            duration: 8,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
        <motion.div
          className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl"
          animate={{
            scale: [1.2, 1, 1.2],
            opacity: [0.5, 0.3, 0.5],
          }}
          transition={{
            duration: 10,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      </div>
    </section>
  )
}
