'use client'

import { useState } from 'react'
import type { Mode } from './Canvas'
import Paper from './Paper'

/* The same paper, for writing something that is sent to me. */
export default function Submit(mode: Mode) {
  const [n, setN] = useState(0)
  return <Paper key={n} {...mode} submit={{ another: () => setN(n + 1) }} />
}
