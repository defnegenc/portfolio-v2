import type { SecretMotion } from './fieldMotions'

/* Words that open a hidden canvas. Add a word between the bars and it works
   everywhere. A trailing s is matched too. Nothing on the site mentions them. */
export const secretWords: Record<SecretMotion, string> = {
  puddle: 'water|puddle|droplet|drops|drip|dripping|plop|splash|splashes|splashing|ripple|rippling|pond|pool|pebble|skipping stone|spill|bath|bathtub|sprinkler|dew|koi|lily pad|sonar|echo|echoes|reverberate|radiate|radiating|concentric|outward|outwards',
  foil: 'foil|tin foil|tinfoil|aluminum|aluminium|metal|metallic|chrome|crumple|crumpled|crinkle|crinkled|crinkly|crease|creased|wrinkle|wrinkled|wrapper|wrapping paper|gift wrap|origami|facet|prism|crystal|gem|gemstone|diamond|jewel|jewelry|stained glass|tinsel|sequin|disco|disco ball|iridescent|holographic|hologram|armor|burrito',
  aurora: 'aurora|aurora borealis|borealis|northern lights|southern lights|polar lights|sky|skies|arctic|antarctica|iceland|norway|finland|lapland|alaska|solar wind|solar flare|magnetic|curtain|ethereal|celestial|heaven|heavens|heavenly',
}
