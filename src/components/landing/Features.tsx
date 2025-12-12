'use client'

import { motion, useInView } from 'framer-motion'
import { useRef } from 'react'
import { 
  Brain, 
  Shield, 
  Zap, 
  Users, 
  BarChart3, 
  Sparkles,
  Lock,
  Clock,
  Globe
} from 'lucide-react'

export default function Features() {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.2 })

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
      },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 30, scale: 0.9 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: 0.5,
        ease: 'easeOut',
      },
    },
  }

  const features = [
    {
      icon: Brain,
      title: 'AI-Powered Intelligence',
      description: 'Auto-generate task descriptions, suggest optimal subtasks, and recommend the best team members for each task.',
      gradient: 'from-purple-500 to-pink-500',
    },
    {
      icon: Shield,
      title: 'Enterprise Security',
      description: 'End-to-end encryption, CSRF protection, rate limiting, and secure token management for your peace of mind.',
      gradient: 'from-blue-500 to-cyan-500',
    },
    {
      icon: Zap,
      title: 'Real-time Updates',
      description: 'Instant notifications and live collaboration with Socket.io-powered real-time synchronization.',
      gradient: 'from-pink-500 to-purple-500',
    },
    {
      icon: Users,
      title: 'Team Collaboration',
      description: 'Hierarchical team structure with CEO, Manager, and Employee roles for seamless workflow.',
      gradient: 'from-purple-500 to-blue-500',
    },
    {
      icon: BarChart3,
      title: 'Advanced Analytics',
      description: 'Track productivity, monitor task completion rates, and gain insights into team performance.',
      gradient: 'from-cyan-500 to-blue-500',
    },
    {
      icon: Sparkles,
      title: 'Smart Automation',
      description: 'Automated task assignment, deadline reminders, and intelligent priority suggestions.',
      gradient: 'from-pink-500 to-rose-500',
    },
    {
      icon: Lock,
      title: 'Workspace Isolation',
      description: 'Multi-tenant architecture ensures complete data isolation between different organizations.',
      gradient: 'from-indigo-500 to-purple-500',
    },
    {
      icon: Clock,
      title: 'Time Management',
      description: 'Deadline tracking, overdue alerts, and time-based task prioritization.',
      gradient: 'from-blue-500 to-indigo-500',
    },
    {
      icon: Globe,
      title: 'Scalable Infrastructure',
      description: 'Built on PostgreSQL with Redis caching, designed to scale with your growing team.',
      gradient: 'from-purple-500 to-pink-500',
    },
  ]

  return (
    <section
      ref={ref}
      className="relative py-20 sm:py-32 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-cosmic-dark via-purple-950/20 to-cosmic-dark w-full flex items-center justify-center"
      style={{ textAlign: 'center' }}
    >
      <div 
        className="w-full max-w-7xl mx-auto flex flex-col items-center" 
        style={{ 
          textAlign: 'center',
          marginLeft: 'auto',
          marginRight: 'auto'
        }}
      >
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate={isInView ? 'visible' : 'hidden'}
          className="w-full flex flex-col items-center"
          style={{ textAlign: 'center' }}
        >
          <motion.div 
            variants={itemVariants} 
            className="mb-12 sm:mb-20 w-full flex flex-col items-center"
            style={{ 
              textAlign: 'center'
            }}
          >
            <h2 
              className="text-4xl sm:text-5xl md:text-6xl font-bold mb-4 sm:mb-6 text-gradient" 
              style={{ 
                textAlign: 'center', 
                marginLeft: 'auto', 
                marginRight: 'auto',
                display: 'block',
                width: '100%'
              }}
            >
              Powerful Features
            </h2>
            <p 
              className="text-lg sm:text-xl text-gray-400 max-w-2xl px-4" 
              style={{ 
                textAlign: 'center', 
                marginLeft: 'auto', 
                marginRight: 'auto',
                display: 'block'
              }}
            >
              Everything you need to manage tasks like never before
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 w-full">
            {features.map((feature, index) => {
              const Icon = feature.icon
              return (
                <motion.div
                  key={index}
                  variants={itemVariants}
                  whileHover={{ y: -10, scale: 1.02 }}
                  className="relative group"
                >
                  <div className="glass-card rounded-2xl p-6 sm:p-8 border border-purple-500/20 hover:border-purple-500/40 transition-all duration-300 h-full text-left">
                    <motion.div
                      className={`w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-4 sm:mb-6 glow-purple`}
                      whileHover={{ rotate: 5, scale: 1.1 }}
                    >
                      <Icon className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
                    </motion.div>

                    <h3 className="text-xl sm:text-2xl font-bold text-white mb-3 sm:mb-4">
                      {feature.title}
                    </h3>

                    <p className="text-sm sm:text-base text-gray-400 leading-relaxed">
                      {feature.description}
                    </p>

                    {/* Hover glow effect */}
                    <div
                      className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} opacity-0 group-hover:opacity-10 rounded-2xl transition-opacity duration-300 pointer-events-none`}
                    />
                  </div>
                </motion.div>
              )
            })}
          </div>
        </motion.div>
      </div>

      {/* Background decorations */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 right-20 w-72 h-72 bg-purple-500/5 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-20 left-20 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl animate-float" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 w-64 h-64 bg-pink-500/5 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
      </div>
    </section>
  )
}
