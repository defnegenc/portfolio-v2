/* Shapes a canvas can be cut into, as corners in a square from 0 to 1. */
const around = (n: number, at: (a: number) => [number, number]) => Array.from({ length: n }, (_, i) => at(i / n * Math.PI * 2 - Math.PI / 2))
const round = (size: number) => Array.from({ length: 49 }, (_, i): [number, number] => { const a = i / 24 * Math.PI; return [0.5 + Math.sin(a) * size / 2, 0.5 - Math.cos(a) * size / 2] })
export const cuts: Record<string, [number, number][]> = {
  circle: around(48, a => [0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2]),
  oval: around(48, a => [0.5 + Math.cos(a) * 0.35, 0.5 + Math.sin(a) / 2]),
  // around the outside, then back around the hole
  ring: [...round(1), ...round(0.56).reverse()],
  square: [[0, 0], [1, 0], [1, 1], [0, 1]],
  triangle: [[0.5, 0], [1, 1], [0, 1]],
  diamond: [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]],
  star: Array.from({ length: 10 }, (_, i) => {
    const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.25 : 0.52
    return [0.5 + Math.cos(a) * r, 0.53 + Math.sin(a) * r] as [number, number]
  }),
  heart: around(60, a => {
    const x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)
    return [0.5 + x / 32, (11.97 - y) / 28.97]
  }),
}
