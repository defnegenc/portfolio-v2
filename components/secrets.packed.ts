import type { SecretMotion } from './fieldMotions'
import { secretWords } from './secretWords'
import { pack } from './wordHash'

export default pack(new Map(Object.entries(secretWords).flatMap(([motion, words]) =>
  words.split('|').flatMap(word => [word, word + 's'].map(form => [form, motion as SecretMotion] as const)))))
