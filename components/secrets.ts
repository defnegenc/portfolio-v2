import type { FieldProps } from './asciiField'
import type { SecretMotion } from './fieldMotions'
import packed from './secrets.packed'
import { unpack } from './wordHash'

const secrets = unpack(packed)
export const secretOf = (text: string) => secrets.get(text)
export const isSecret = (motion: string): motion is SecretMotion => packed.groups.some(([name]) => name === motion)

/** It keeps the color the canvas already has, and lights up in a rainbow. */
export const secretLook = (motion: SecretMotion) =>
  ({ motion, render: 'tiles', hover: 'rainbow', breathe: false, rain: true, rest: 0.18 }) satisfies FieldProps
