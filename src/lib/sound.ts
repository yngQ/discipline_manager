let ctx: AudioContext | null = null

function audioCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext()
  return ctx
}

function tone(freq: number, startAt: number, duration: number, volume = 0.12) {
  const ac = audioCtx()
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0, ac.currentTime + startAt)
  gain.gain.linearRampToValueAtTime(volume, ac.currentTime + startAt + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + startAt + duration)
  osc.connect(gain).connect(ac.destination)
  osc.start(ac.currentTime + startAt)
  osc.stop(ac.currentTime + startAt + duration + 0.05)
}

export function playCheck() {
  tone(660, 0, 0.12)
  tone(990, 0.07, 0.16)
}

export function playUncheck() {
  tone(440, 0, 0.1, 0.08)
}

export function playReward() {
  tone(523, 0, 0.15)
  tone(659, 0.1, 0.15)
  tone(784, 0.2, 0.2)
  tone(1047, 0.32, 0.35, 0.15)
}

export function vibrate(pattern: number | number[]) {
  if ('vibrate' in navigator) navigator.vibrate(pattern)
}
