import { useMemo } from 'react'
import { motion, useReducedMotion } from 'motion/react'

const COLORS = ['#ff7a1a', '#ffc53d', '#10b981', '#22d3ee', '#8b5cf6', '#ec4899']

interface Particle {
  x: number
  y: number
  rotate: number
  color: string
  size: number
  shape: 'rect' | 'circle'
}

/**
 * Разовый взрыв конфетти. Рендерится по key: чтобы повторить —
 * смените key у компонента.
 */
export default function ConfettiBurst({ count = 26 }: { count?: number }) {
  const reduceMotion = useReducedMotion()
  const particles = useMemo<Particle[]>(
    () =>
      Array.from({ length: count }, () => {
        const angle = Math.random() * Math.PI * 2
        const dist = 50 + Math.random() * 90
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist - 40,
          rotate: (Math.random() - 0.5) * 540,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          size: 5 + Math.random() * 6,
          shape: Math.random() > 0.5 ? 'rect' : 'circle',
        }
      }),
    [count],
  )

  if (reduceMotion) return null

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-visible">
      {particles.map((p, i) => (
        <motion.span
          key={i}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }}
          animate={{ x: p.x, y: p.y + 60, opacity: 0, rotate: p.rotate, scale: 0.6 }}
          transition={{ duration: 0.9 + Math.random() * 0.4, ease: 'easeOut' }}
          className="absolute"
          style={{
            width: p.size,
            height: p.shape === 'rect' ? p.size * 0.55 : p.size,
            borderRadius: p.shape === 'circle' ? '50%' : 2,
            background: p.color,
          }}
        />
      ))}
    </div>
  )
}
