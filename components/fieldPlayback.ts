// Some motions erase their own state (popping bubbles, typed letters, splashes).
// Keep recent cell values for these only. Repainting the cells lets colors change
// during playback, without storing full-size pictures or running damping backward.
type Frame = { at: number; cells: Float32Array[]; flash: number }

export function fieldPlayback(small: boolean, once: boolean) {
  const frames: Frame[] = []
  let now = 0, position = 0, interval = 0, limit = 0
  return {
    read(seconds: number, reverse: boolean) {
      if (frames.length < 2 || (!reverse && position >= now)) return
      position += reverse ? -seconds : seconds
      if (position >= now) { position = now; return }
      const start = frames[0].at
      if (position < start) position = once ? start : now - (start - position) % (now - start)
      return frames.findLast(frame => frame.at <= position) ?? frames[0]
    },
    save(seconds: number, cells: Float32Array[], flash = 0) {
      if (!frames.length) {
        const bytes = cells.reduce((n, cell) => n + cell.byteLength, 0)
        limit = Math.max(2, Math.min(240, Math.floor((small ? 512 : 16384) * 1024 / bytes)))
        interval = Math.max(1 / 30, (once ? 10 : 3) / limit)
      }
      now += seconds
      position = now
      if (frames.length && now - frames[frames.length - 1].at < interval) return
      const old = frames.length >= limit ? frames.shift() : undefined
      const copy = old?.cells ?? cells.map(cell => new Float32Array(cell.length))
      cells.forEach((cell, i) => copy[i].set(cell))
      frames.push({ at: now, cells: copy, flash })
    },
  }
}
