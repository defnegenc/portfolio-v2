import { useEffect, useState } from 'react'

const words = ['rain', 'blood', 'shine']
export const prompt = 'Try typing rain, blood or shine.'

// Type on the empty paper without ever writing into the visitor's document.
export function useExamples(enabled: boolean) {
  const [example, setExample] = useState('')
  useEffect(() => {
    if (!enabled) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    let timer: ReturnType<typeof setTimeout>, index = 0, length = 0
    function type() {
      const word = words[index]
      setExample(word.slice(0, ++length))
      if (length < word.length) timer = setTimeout(type, 150)
      else {
        length = 0
        index = (index + 1) % words.length
        timer = setTimeout(() => {
          setExample('')
          timer = setTimeout(type, index ? 2000 : 5000)
        }, 3500)
      }
    }
    function restart() {
      clearTimeout(timer)
      setExample('')
      index = length = 0
      if (!reduce.matches && !document.hidden) timer = setTimeout(type, 4500)
    }
    restart()
    reduce.addEventListener('change', restart)
    document.addEventListener('visibilitychange', restart)
    return () => {
      clearTimeout(timer)
      reduce.removeEventListener('change', restart)
      document.removeEventListener('visibilitychange', restart)
    }
  }, [enabled])
  return enabled ? example : ''
}
