import { useEffect, useState, type RefObject } from 'react'

export type ContinuityProgressState = {
  activeIndex: number
  reducedMotion: boolean
  revealedIds: ReadonlySet<string>
}

export function useContinuityProgress(
  shellRef: RefObject<HTMLElement | null>,
  pathRef: RefObject<SVGPathElement | null>,
  sectionIds: readonly string[],
): ContinuityProgressState {
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [activeIndex, setActiveIndex] = useState(0)
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() =>
    new Set(sectionIds.length ? [sectionIds[0]] : []),
  )

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMedia = () => setReducedMotion(media.matches)
    syncMedia()
    media.addEventListener('change', syncMedia)
    return () => media.removeEventListener('change', syncMedia)
  }, [])

  useEffect(() => {
    const shell = shellRef.current
    const path = pathRef.current

    if (reducedMotion) {
      if (path) path.style.strokeDashoffset = '0'
      if (shell) shell.style.setProperty('--thread-progress', '1')
      setRevealedIds(new Set(sectionIds))
    }

    let rafId = 0

    const measure = () => {
      rafId = 0
      const elements = sectionIds
        .map(id => document.getElementById(id))
        .filter((el): el is HTMLElement => el !== null)
      if (!elements.length) return

      const viewportFocal = window.innerHeight * 0.38
      let nextActive = 0
      elements.forEach((el, index) => {
        const rect = el.getBoundingClientRect()
        if (rect.top <= viewportFocal) nextActive = index
      })
      setActiveIndex(prev => (prev === nextActive ? prev : nextActive))

      if (reducedMotion) {
        if (path) path.style.strokeDashoffset = '0'
        if (shell) shell.style.setProperty('--thread-progress', '1')
        return
      }

      const firstRect = elements[0].getBoundingClientRect()
      const lastRect = elements[elements.length - 1].getBoundingClientRect()
      const startTop = window.scrollY + firstRect.top
      const endBottom = window.scrollY + lastRect.bottom
      const span = Math.max(1, endBottom - startTop - window.innerHeight * 0.45)
      const current = window.scrollY + window.innerHeight * 0.35 - startTop
      const progress = Math.min(1, Math.max(0.04, current / span))

      if (path) path.style.strokeDashoffset = String(1 - progress)
      if (shell) shell.style.setProperty('--thread-progress', progress.toFixed(4))
    }

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(measure)
    }

    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule, { passive: true })

    let observer: IntersectionObserver | null = null
    if (!reducedMotion && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        entries => {
          const newlyVisible: string[] = []
          for (const entry of entries) {
            if (entry.isIntersecting && entry.target.id) {
              newlyVisible.push(entry.target.id)
              observer?.unobserve(entry.target)
            }
          }
          if (newlyVisible.length) {
            setRevealedIds(prev => {
              const next = new Set(prev)
              let changed = false
              for (const id of newlyVisible) {
                if (!next.has(id)) {
                  next.add(id)
                  changed = true
                }
              }
              return changed ? next : prev
            })
          }
        },
        { threshold: 0.1, rootMargin: '0px 0px -6% 0px' },
      )

      for (const id of sectionIds.slice(1)) {
        const node = document.getElementById(id)
        if (node) observer.observe(node)
      }
    } else {
      setRevealedIds(new Set(sectionIds))
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      observer?.disconnect()
    }
  }, [shellRef, pathRef, sectionIds, reducedMotion])

  return {
    activeIndex,
    reducedMotion,
    revealedIds: reducedMotion ? new Set(sectionIds) : revealedIds,
  }
}
