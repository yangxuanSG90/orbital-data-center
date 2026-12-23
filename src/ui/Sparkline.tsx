import { useEffect, useRef } from 'react'
import {
  readBuffer,
  useSparklineBuffer,
  useSparklineHead,
  useSparklineVersion,
} from '../store'

type Props = {
  bufferKey: string
  width?: number
  height?: number
  stroke?: string
  fill?: boolean
}

// Canvas-rendered rolling sparkline. Redraws on each 1 Hz sample tick.
// Self-scales to visible min/max with small headroom.
export function Sparkline({
  bufferKey,
  width = 140,
  height = 28,
  stroke = '#cbd5e1',
  fill = false,
}: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const buffer = useSparklineBuffer(bufferKey)
  const head = useSparklineHead(bufferKey)
  const version = useSparklineVersion()

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !buffer) return
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.floor(width * dpr)
    canvas.height = Math.floor(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, width, height)

    const data = readBuffer(buffer, head)
    let firstNonZero = 0
    while (firstNonZero < data.length && data[firstNonZero] === 0) firstNonZero++
    if (firstNonZero === data.length) return
    const slice = data.subarray(firstNonZero)

    let min = Infinity
    let max = -Infinity
    for (const v of slice) {
      if (v < min) min = v
      if (v > max) max = v
    }
    if (!isFinite(min) || !isFinite(max)) return
    if (max - min < 1e-6) {
      min -= 1
      max += 1
    }
    const range = max - min
    const pad = range * 0.15
    min -= pad
    max += pad

    // Faint baseline midline.
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 0.5
    ctx.beginPath()
    ctx.moveTo(0, height / 2)
    ctx.lineTo(width, height / 2)
    ctx.stroke()

    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.25
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.beginPath()
    const stepX = width / Math.max(1, data.length - 1)
    for (let i = 0; i < data.length; i++) {
      const v = data[i]
      const y = height - ((v - min) / (max - min)) * height
      const x = i * stepX
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()

    if (fill) {
      ctx.lineTo(width, height)
      ctx.lineTo(0, height)
      ctx.closePath()
      ctx.fillStyle = 'rgba(203, 213, 225, 0.06)'
      ctx.fill()
    }
  }, [version, buffer, head, width, height, stroke, fill])

  return <canvas ref={ref} className="block" />
}
