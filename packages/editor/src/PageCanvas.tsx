// Dependencies required — not yet installed:
//   packages/editor  devDependencies: react@^18, @types/react@^18
//   apps/desktop     devDependencies: react@^18, react-dom@^18, @types/react@^18,
//                                     @types/react-dom@^18, tailwindcss@^4,
//                                     @tailwindcss/vite@^4, @testwerk/editor@*

import { useState, useEffect, useRef, type ReactNode } from 'react'

// A4 at 96 DPI
const PAGE_W = 794
const PAGE_H = 1123
const MARGIN = 75.59           // 20mm × (96 / 25.4)
const BUFFER = 16
const AVAILABLE_H = PAGE_H - MARGIN * 2 - BUFFER  // ≈ 955.82 px
const CONTENT_W = PAGE_W - MARGIN * 2              // ≈ 642.82 px
const GAP = 24

interface PageBlock {
  child: ReactNode
  index: number
  isTooTall: boolean
}

function paginate(children: ReactNode[], heights: number[]): PageBlock[][] {
  if (children.length === 0) return [[]]

  const pages: PageBlock[][] = [[]]
  let y = 0

  for (let i = 0; i < children.length; i++) {
    const h = heights[i] ?? 0
    const isTooTall = h > AVAILABLE_H

    // Block doesn't fit on current page — push to next (unless page is empty)
    if (y > 0 && y + h > AVAILABLE_H) {
      pages.push([])
      y = 0
    }

    pages[pages.length - 1].push({ child: children[i], index: i, isTooTall })
    y += h
  }

  return pages
}

export interface PageCanvasProps {
  children: ReactNode[]
  zoom?: number
}

export function PageCanvas({ children, zoom = 1.0 }: PageCanvasProps) {
  const [heights, setHeights] = useState<number[]>(() =>
    new Array(children.length).fill(0)
  )
  const measureRefs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    measureRefs.current = measureRefs.current.slice(0, children.length)
    setHeights(new Array(children.length).fill(0))

    const observers: ResizeObserver[] = []

    for (let i = 0; i < children.length; i++) {
      const el = measureRefs.current[i]
      if (!el) continue

      const idx = i
      const observer = new ResizeObserver(([entry]) => {
        const h = entry.contentRect.height
        setHeights(prev => {
          if (prev[idx] === h) return prev
          const next = [...prev]
          next[idx] = h
          return next
        })
      })
      observer.observe(el)
      observers.push(observer)
    }

    return () => {
      observers.forEach(o => o.disconnect())
    }
  }, [children.length])

  const pages = paginate(children, heights)

  return (
    <div className="flex flex-col items-center overflow-auto bg-[#e8e8e8] min-h-screen py-8">
      {/* Off-screen measurement layer — same width as page content area */}
      <div
        aria-hidden
        style={{
          position: 'fixed',
          top: 0,
          left: -9999,
          width: CONTENT_W,
          opacity: 0,
          pointerEvents: 'none',
        }}
      >
        {children.map((child, i) => (
          <div key={i} ref={el => { measureRefs.current[i] = el }}>
            {child}
          </div>
        ))}
      </div>

      {/* Zoomed page column — pages always render at true A4 dimensions */}
      <div style={{ transform: `scale(${zoom})`, transformOrigin: 'top center' }}>
        {pages.map((blocks, pi) => (
          <div
            key={pi}
            className="bg-white shadow-md"
            style={{
              width: PAGE_W,
              height: PAGE_H,
              padding: MARGIN,
              marginBottom: pi < pages.length - 1 ? GAP : 0,
              overflow: 'hidden',
              boxSizing: 'border-box',
            }}
          >
            {blocks.map(({ child, index, isTooTall }) => (
              <div key={index}>
                {isTooTall && (
                  <div className="mb-1 rounded border border-amber-300 bg-amber-100 px-2 py-1 text-xs text-amber-800">
                    ⚠ This block is too tall — consider splitting it.
                  </div>
                )}
                {child}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
