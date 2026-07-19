import { motion } from 'motion/react'

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: string
}

export default function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors ${
        checked ? 'border-accent/50 bg-accent/80' : 'border-line bg-surface-2'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className={`absolute top-0.5 h-[22px] w-[22px] rounded-full shadow-md ${
          checked ? 'right-0.5 bg-white' : 'left-0.5 bg-muted'
        }`}
      />
    </button>
  )
}
