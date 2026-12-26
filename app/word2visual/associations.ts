import { secretWords } from '@/components/secretWords'

/* What each word brings to mind. This is the list to edit: add a word between
   the bars and it works everywhere. A trailing s is matched too. A color after
   the canvas tints it, so blood is the rain, in red. */
export type Canvas = 'Rain' | 'Puddle' | 'Foil' | 'Aurora' | 'Love' | 'Storm' | 'Snow' | 'Cloud' | 'Sunset' | 'Night' | 'Tiles' | 'Brush' | 'Threads' | 'Code' | 'Cipher' | 'Letters' | 'Confetti' | 'pixels' | 'site'

export const associations: [Canvas, string | null, string][] = [
  ['Threads', '#4f9e3a', 'leaf|leaves|foliage|tea|matcha|salad|basil|plant|vine|ivy|garden|gardener|flower|root|jungle|forest|tree|branch|branches|seed|sprout|grow|grows|growing|grew|bloom|blooming|blossom|weed|moss|fern|meadow|orchard|wilderness|nature|botanical|greenhouse|spring|springtime|picnic'],
  ['Threads', '#e05a8a', 'bouquet|tulip|peony|peonies|cherry blossom|valentine'],
  ['Threads', '#d9702b', 'autumn|october|november|maple|harvest'],
  ['Brush', '#f26a4b', 'bird|seagull|gull|flock|fly|flies|flying|flew|flight|wing|feather|nest|migrate|migration|sparrow|swallows|geese|goose|pigeon|crow|robin|airplane|plane|freedom|escape|kite|poem|poetry|poet'],

  ['Rain', null, 'rain|rains|rained|rainy|raining|rainfall|raindrop|drizzle|shower|trickle|downpour|tears|cry|cries|crying|cried|weep|weeping|sad|sadness|sorrow|grief|melancholy|heartbreak|heartbroken|goodbye|umbrella|faucet|leak|waterfall|river|stream|monday'],
  // hidden ones, the same words as in the terminal. They keep the color the canvas already has
  ['Puddle', null, secretWords.puddle],
  ['Foil', null, secretWords.foil + '|shiny|shinier|shiniest|glossy|glistening|gleaming|polished|sparkly'],
  ['Aurora', null, secretWords.aurora],

  ['Rain', '#d0213a', 'blood|bleed|bleeding|wound|vampire'],
  ['Storm', null, 'storm|stormed|stormy|thunder|lightning|thunderstorm|bolt|electric|electricity|electrical|energy|spark|shock|shocked|zap|flash|power|powerful|idea|eureka|genius|adrenaline|caffeine|panic|panicked|headache|migraine|pain|painful|hurt|hurting|hurtful|ache|aching|agony|agonizing|anguish|anguished|turmoil|torment|tormented|torture|tortured|suffer|suffering|suffered|despair|distress|distressed|misery|miserable|trauma|traumatic|crisis|upheaval|unrest|conflict|struggle|struggling|violence|violent|terror|horror|nightmare|stress|stressed|stressful|tension|frustrated|frustration|overwhelmed|overwhelming|restless|tumult|turbulent|turbulence|chaos|chaotic|anxiety|anxious'],
  ['Storm', '#f2341d', 'anger|angry|rage|fury|furious|scream|screaming|danger|dangerous|alarm|war'],
  ['Snow', null, 'snow|snowed|snowy|snowing|snowfall|snowflake|blizzard|flurries|winter|december|january|cold|ice|icy|frost|frozen|freeze|freezing|glacier|igloo|penguin|dust|ash|ashes|dandruff'],
  ['Snow', '#e03a3a', 'christmas|santa|holiday'],
  ['Cloud', null, 'cloud|cloudy|overcast|mist|misty|haze|hazy|smoke|steam|breath|sigh|fluffy|cotton|marshmallow|pillow|blanket|daydream|bubble|foam|soda|champagne|boba|fizz|soup|latte|cappuccino'],
  ['Sunset', null, 'sunset|dusk|evening|golden hour|sun|sunny|sunshine|summer|july|august|heat|warmth|desert|mars|romance|romantic|tequila'],
  ['Sunset', '#f2541d', 'fire|flame|burn|burning|burnt|ember|lava|volcano|campfire|candle|bonfire|hell'],
  ['Night', null, 'night|nighttime|midnight|moon|moonlight|star|dream|dreaming|asleep|sleep|sleepy|sleeping|insomnia|lullaby|lonely|loneliness|shadow|jazz|blues'],
  ['Night', '#8a6cf0', 'space|outer space|galaxy|galaxies|universe|cosmos|cosmic|planet|astronaut'],
  ['Night', '#2fa3c7', 'ocean|sea|wave|tide|beach|swim|swimming|underwater|whale|dolphin|mermaid|lake|bosphorus|bosporus'],

  ['Night', '#f5b83d', 'an entire city|entire city|city|cities|skyline|building|skyscraper|downtown|street|traffic|subway|taxi|apartment|rooftop|architecture|new york|manhattan|brooklyn|san francisco|istanbul|london|paris|tokyo|chicago|office|metropolis'],

  ['Tiles', null, 'tile|square|grid|blocks|breathe|breathing|peace|tender|morning|dawn|sunrise|mosaic|quilt|checkerboard|chess|bathroom|lego|minecraft|tetris|meditate|meditation|yoga'],
  ['Brush', null, 'brush|brushes|paint|painting|painter|painted|stroke|bristle|art|artist|draw|drawing|drew|sketch|sketching|ink|calligraphy|handwriting|mess|messy|doodle|graffiti|mascara|makeup|grass|hair|dance|dancing|dancer|music|song|melody|rainbow|colorful'],
  ['Threads', null, 'thread|web|geometric|lines|string|wind|windy|breeze|spider|spiderweb|cobweb|network|connect|connected|connection|constellation|knot|sew|sewing|knit|knitting|crochet|weave|weaving|yarn|fabric|textile|friend|friendship|together|community|family|families|relationship|memory|memories|nostalgia|brain|mind|neuron|thought|map|tangled'],
  ['Love', null, 'love|loved|lover|loving|heart|crush|kiss|kisses|hug|soulmate|marriage|wedding'],
  ['Code', null, 'code|coding|coded|binary|ones and zeros|ones and zeroes|zeros and ones|zero|zeroes|bit|byte|digit|matrix|computer|laptop|software|program|programmer|programming|algorithm|hacker|hacking|robot|machine|data|database|digital|internet|technology|developer|engineer|engineering|terminal|command line|keyboard|screen|bug|debug|ai|artificial intelligence|math|calculator|number|numbers|statistics|spreadsheet|homework|money|taxes'],
  ['Cipher', null, 'cipher|scramble|scrambled|decrypt|encrypt|symbol|punctuation|fog|foggy|secret|mystery|mysteries|mysterious|riddle|puzzle|puzzled|password|spy|spies|hidden|unknown|confused|confusing|confusion|noise|static|gibberish|nonsense|alien|language|translate|translation|foreign|overthinking|lost'],

  ['Letters', null, 'word|letters|alphabet|writing|typing|spelling'],

  ['Confetti', null, 'confetti|explode|exploded|exploding|explosion|kaboom|firework|yay|yayy|yayyy|yaay|yaaay|hooray|hurray|hurrah|hip hip hooray|woohoo|woo hoo|woo|yippee|congrats|congratulations|congratulate|congratulated|congratulating|celebrate|celebrated|celebrating|celebration|celebratory|party|parties|birthday|happy birthday|anniversary|cheers|bravo|tada|ta-da|graduate|graduated|graduating|graduation|winner|champion|victory|victorious|triumph|triumphant|we did it|you did it|i did it|new year|proud|glitter|sprinkles|piñata|festive|carnival'],

  ['pixels', null, 'shuffle|random|surprise|surprise me|anything|magic|magical|wild|kaleidoscope'],
  ['site', null, 'my website'],
]

/* Words that change the letter itself (weight, size, typeface) or how fast things move behind it */
export const shapes = {
  bold: 'bold|heavy|strong|thick|brave|muscle',
  italic: 'italic|slanted|tilt|tilted|lean|leaning|slouch|dizzy|tipsy',
  big: 'big|huge|giant|enormous|massive|gigantic|elephant|mountain|dinosaur',
  small: 'tiny|mini|miniature|shy|ant|crumb|atom|microscopic',
  bigger: 'bigger|biggest|taller|larger|enlarge|enlarged|zoomed in|magnify|expand|maximize|maximise|scale up|zoom|zoom in', smaller: 'smaller|smallest|shrunk|shrank|shrinking|zoomed out|zoom out|shorter|shrink|minimize|minimise|reduce|compress|scale down',
  // how far apart the pixels are
  tighter: 'tight|tighter|tightest|tightly|dense|denser|densest|densely|compact|packed|packed in|closer together|squeeze|squeezed|crowded', sparser: 'sparse|sparser|sparsest|sparsely|loose|looser|loosest|loosely|airy|airier|roomy|spacious|spread out|spaced out|scatter|scattered|farther apart|further apart',
  georgia: 'georgia', arial: 'arial|helvetica|sans serif', courier: 'courier|typewriter', comic: 'comic sans',
  // sounds and moods are speeds: loud and eager are fast, quiet and tired are slow, silent and stubborn stop
  stop: 'stubborn|stubbornly|obstinate|defiant|refuse|refused|refusing|won’t budge|won\'t budge|stuck|immovable|paralyzed|procrastinate|procrastinating|procrastination|silence|silent|silently|mute|muted|stop|stopped|stopping|pause|paused|halt|hold still|stand still|red light', go: 'go|continue|continuing|resume|unpause|carry on|keep going|play|green light',
  slow: 'reluctant|reluctantly|hesitant|hesitate|hesitating|hesitation|patient|patiently|patience|tired|weary|exhausted|lethargic|drowsy|bored|boredom|cautious|cautiously|groggy|quiet|quieter|quietest|quietly|quiet down|calm|calmer|calmest|calmly|calm down|calming|gentle|gentler|gently|peaceful|peacefully|hush|hushed|whisper|whispered|whispering|mellow|soothing|relax|relaxed|relaxing|murmur|slow|slower|slowest|slowly|slowed|slowing|slow down|slower down|slowed down|slowing down|slow it down|slow motion|sluggish|lazy|leisurely|crawl|crawling|linger|lingering|unhurried|turtle|tortoise|snail|sloth|molasses|adagio',
  fast: 'eager|eagerly|eagerness|excited|excitedly|excitement|enthusiastic|enthusiasm|impatient|impatiently|impatience|keen|hyper|giddy|frantic|frantically|urgent|urgently|energetic|ambitious|zoomies|loud|louder|loudest|loudly|noisy|noisier|blaring|booming|deafening|roar|roaring|rowdy|shout|shouted|shouting|yell|yelling|fast|faster|fastest|sped up|speeding|speeding up|speed it up|quick|quicker|quickly|rapid|rapidly|swift|swiftly|speed|speedy|speed up|hurry|rush|accelerate|sprint|race|racing|turbo|rabbit|cheetah|presto|allegro',
}

/* Words that move the page around. Only where it can move, since left and right are ordinary words */
export const layouts = {
  up: 'up|upwards|above|top', down: 'down|downwards|below|bottom', left: 'left|leftwards', right: 'right|rightwards',
}

/* Words the canvas answers, in its own words. These don't match a trailing s, since his isn't a greeting */
export const replies: [string, string, string][] = [
  ['hi', '#f2b26b', 'hello|hello there|hi|hii|hiii|hi there|hey|heyy|hey there|hiya|howdy|hola|merhaba|greetings'],
]

/* Words that switch off everything before them. Clicking one again brings it back */
export const resets = 'reset|start over|back to normal|clean slate'

/* Words that empty the page. The long ones do it as soon as they are written. Clear by itself waits for a click, since the sky can be clear too */
export const clears = 'clear|clear it|clear all|clear everything|clear the page|clear the paper|clear the canvas|clear the text|clear my poem|start fresh'

/* Words that turn the page's lights off and on */
export const lights = { dark: 'dark|dim|dimmer|dimmed|dimly|shadow|shadowy|shade|shady|faint|fade|faded|fading|gloom|gloomy|murky|dull|dark mode|go dark|lights off|lights out|turn off the lights', light: 'light|bright|brighter|brighten|brightness|shine|shining|glow|glowing|glowy|radiant|gleam|vivid|illuminate|illuminated|light mode|go light|lights on|turn on the lights' }

const taste = (words: string, color: string) => Object.fromEntries(words.split('|').map(word => [word, color]))

/* Colors people say that CSS doesn't know. Every CSS name works as well, and so
   do light, dark, pale, deep, bright, neon, dusty and pastel in front of any. */
export const colorNames: Record<string, string> = {
  // tastes
  ...taste('sweet|sweeter|sweetest|sugar|sugary|syrupy|candy|dessert', '#ee9db0'), ...taste('sour|sourer|sourest|tart|tangy|zesty|citrusy|acidic|puckery', '#dcc433'),
  ...taste('bitter|bitterer|bitterest|burnt coffee|dark chocolate|medicinal', '#8f5f42'), ...taste('salty|saltier|saltiest|salt|salted|briny', '#9db8c9'),
  ...taste('spicy|spicier|spiciest|spice|peppery|hot sauce', '#d8401f'), ...taste('savory|savoury|umami|smoky|meaty', '#a85f38'), ...taste('bland|tasteless|flavorless', '#a5a198'),
  pink: '#ff78ac', rose: '#ff78ac', blue: '#697cff', green: '#3fae49', gold: '#f8b445', plum: '#b889ff',
  mint: '#50dfae', lilac: '#be9cff', peach: '#ffac7e', ruby: '#e52656', lavender: '#ae98ff', emerald: '#31c776',
  amber: '#ffb000', lemon: '#ffeb40', mauve: '#c087c1', sky: '#68baff', sage: '#89b78a', scarlet: '#ff3a20',
  blush: '#ff9cae', periwinkle: '#9a9fff', burgundy: '#982449', rust: '#bb501b', mustard: '#d6a617', cream: '#faebbe',
  'baby blue': '#9fd0ff', 'baby pink': '#ffc0d4', 'hot pink': '#ff3f9a', 'sky blue': '#68baff', 'ice blue': '#9bdfff',
  'navy blue': '#1f2f7a', 'royal blue': '#4169e1', 'electric blue': '#2f6bff', 'midnight blue': '#2a2f86', 'steel blue': '#4682b4',
  'powder blue': '#a9d6e5', 'cornflower blue': '#6495ed', 'cornflower': '#6495ed', 'slate blue': '#6a5acd', 'forest green': '#228b22', 'sea green': '#2e9b67',
  'mint green': '#50dfae', 'lime green': '#6fd02c', 'olive green': '#7d8b2c', 'spring green': '#3fe07f', 'golden yellow': '#ffcf38',
  'rose gold': '#ec9595', 'burnt orange': '#cc5a1e', 'blood orange': '#ee4423', 'brick red': '#b23a30', 'cherry red': '#d2143a', 'cobalt blue': '#2350c8',
  cherry: '#d2143a', strawberry: '#f2415a', strawberries: '#f2415a', raspberry: '#d81e63', cranberry: '#a8173f', watermelon: '#fb5a72', apricot: '#fbb079', tangerine: '#f78a1d',
  clementine: '#f58220', mandarin: '#f37a22', pumpkin: '#ee7a1a', carrot: '#ee7f2a', mango: '#fdb02f', papaya: '#ff8f52', pineapple: '#f7cf3a', banana: '#ffe14f', honey: '#eca61f',
  butter: '#fbe48a', vanilla: '#f5e4b0', custard: '#f7dd7c', caramel: '#c67f3a', cinnamon: '#b1632d', ginger: '#c06a2c', saffron: '#f4b41f', turmeric: '#e0a010', paprika: '#c23a1c',
  coffee: '#7a4e32', espresso: '#533526', mocha: '#8a6248', cocoa: '#7b4a30', brownie: '#5f3a26', toffee: '#a8692f', chestnut: '#954535', mahogany: '#a03c1f', walnut: '#74543a',
  sand: '#d9bf8a', taupe: '#97867a', clay: '#c0714c', terracotta: '#d56c4a', brick: '#b23a30', copper: '#c4703a', bronze: '#b8803a', brass: '#c4a03c',
  pistachio: '#a4c97a', avocado: '#789a3a', pickle: '#86963a', lettuce: '#8fce5a', kiwi: '#8fbf3f', pine: '#2a6b4a', jade: '#1fa978', seafoam: '#8fe3bd', chlorophyll: '#4aa83a', spinach: '#3c7a34', grinch: '#7ab82f',
  cerulean: '#2a91c8', cobalt: '#2350c8', sapphire: '#1e58c8', ultramarine: '#3a34c9', denim: '#4a6fa8', blueberry: '#4a5fc4', blueberries: '#4a5fc4', smurf: '#4aa0e8',
  amethyst: '#9966cc', grape: '#7a3fb0', eggplant: '#5e2f62', aubergine: '#5e2f62', lilacs: '#be9cff', ube: '#8a63c8', orchid: '#da70d6', heliotrope: '#c873f0',
  bubblegum: '#ff83c0', flamingo: '#fc7f98', barbie: '#ea2f92', rouge: '#d63a5e', wine: '#7a1f3d', merlot: '#73213d', lipstick: '#d0184a', garnet: '#9a2740', cardinal: '#c41e3a', vermilion: '#e84a2c', ketchup: '#c8261c',
  ochre: '#cc8a22', marigold: '#f4a51c', sunflower: '#ffc822', canary: '#ffec4a', buttercup: '#f9d43c', nude: '#e0b79a', beige: '#d8c8a4',
  pearl: '#e8e2d4', platinum: '#d8d8d4', charcoal: '#4a4d52', graphite: '#5a5c60', onyx: '#26262a', obsidian: '#1f1b26', jet: '#1c1c1e',
}
