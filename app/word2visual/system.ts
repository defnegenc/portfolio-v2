import { useSyncExternalStore } from 'react'

const dark = () => matchMedia('(prefers-color-scheme: dark)')
const follow = (change: () => void) => {
  const query = dark()
  query.addEventListener('change', change)
  return () => query.removeEventListener('change', change)
}
/** Whether the visitor's device is in light mode, also when that changes later. */
export const useSystemLight = () => useSyncExternalStore(follow, () => !dark().matches, () => true)
