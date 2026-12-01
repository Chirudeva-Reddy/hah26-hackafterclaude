import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { useEffect } from 'react'

// Lenis owns the landing page's scroll; inner app routes keep native scrolling.
export function useSmoothScroll(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    const lenis = new Lenis({ lerp: 0.085, duration: 1.15, smoothWheel: true, anchors: { offset: -72 } })
    let frame = requestAnimationFrame(function raf(time) {
      lenis.raf(time)
      frame = requestAnimationFrame(raf)
    })
    return () => {
      cancelAnimationFrame(frame)
      lenis.destroy()
    }
  }, [enabled])
}
