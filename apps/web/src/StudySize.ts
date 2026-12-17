import { useLayoutEffect, useRef, useState } from 'react'

/** Make text and hit areas follow the chart panel, including dialog resizes. */
export function useStudySize() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 900, height: 350 })
  useLayoutEffect(() => {
    const element = ref.current!
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = element
      if (width && height)
        setSize((old) => (old.width === width && old.height === height ? old : { width, height }))
    }
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return { ref, ...size }
}
