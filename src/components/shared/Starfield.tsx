'use client'

import { useEffect, useRef } from 'react'

interface Star {
  x: number
  y: number
  radius: number
  opacity: number
  speed: number
  twinkleSpeed: number
}

export default function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const starsRef = useRef<Star[]>([])
  const animationFrameRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resizeCanvas = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }

    resizeCanvas()
    window.addEventListener('resize', resizeCanvas)

    // Create stars with varying properties
    const starCount = 150
    starsRef.current = Array.from({ length: starCount }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      radius: Math.random() * 1.5 + 0.5,
      opacity: Math.random() * 0.5 + 0.3,
      speed: Math.random() * 0.5 + 0.2,
      twinkleSpeed: Math.random() * 0.002 + 0.001,
    }))

    let time = 0

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      time += 0.01

      starsRef.current.forEach((star, index) => {
        // Update star position (slow drift)
        star.y += star.speed * 0.1
        if (star.y > canvas.height) {
          star.y = 0
          star.x = Math.random() * canvas.width
        }

        // Twinkle effect with varying speeds
        const twinkle = Math.sin(time * 100 + index * 0.1) * 0.3 + 0.7
        star.opacity = Math.max(0.2, Math.min(0.9, twinkle))

        // Draw star with glow
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        
        // Purple/pink glow for some stars
        const glowColor = index % 3 === 0 
          ? `rgba(139, 92, 246, ${star.opacity * 0.6})` // Purple
          : index % 3 === 1
          ? `rgba(236, 72, 153, ${star.opacity * 0.6})` // Pink
          : `rgba(255, 255, 255, ${star.opacity})` // White

        ctx.fillStyle = glowColor
        ctx.shadowBlur = star.radius * 3
        ctx.shadowColor = glowColor
        ctx.fill()
        ctx.shadowBlur = 0
      })

      animationFrameRef.current = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      window.removeEventListener('resize', resizeCanvas)
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0"
      style={{ background: 'transparent' }}
    />
  )
}

