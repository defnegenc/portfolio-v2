import { secretWords } from '@/components/secretWords'

/* What each word brings to mind. This is the list to edit: add a word between
   the bars and it works everywhere. A trailing s is matched too. A color after
   the canvas tints it, so fire is the sunset, in orange. */
export type Canvas = 'Sum' | 'Difference' | 'Product' | 'Quotient' | 'Balance' | 'Creativity' | 'Imagination' | 'Rain' | 'Dewy' | 'Juicy' | 'Love' | 'Warmth' | 'Fluffy' | 'Dopamine' | 'Dream' | 'Idea' | 'Infinity' | 'Fog' | 'Bugs' | 'Glitch' | 'Explosion' | 'Chess' | 'Lamps' | 'Originality' | 'Displace' | 'Human' | 'Blood' | 'Puddle' | 'Foil' | 'Aurora' | 'Mirror' | 'Matrix' | 'LavaLamp' | 'Trippy' | 'Kaleidoscope' | 'Dizzy' | 'Drunk' | 'Metal' | 'Storm' | 'Snow' | 'Cloud' | 'Sunset' | 'Night' | 'Tiles' | 'Brush' | 'Threads' | 'Petals' | 'Code' | 'Pulse' | 'Cipher' | 'Letters' | 'Texts' | 'Typing' | 'Writer' | 'Mosaic' | 'Feed' | 'Doomscroll' | 'Broken' | 'Club' | 'Overload' | 'Insanity' | 'Sanity' | 'Confetti' | 'Glisten' | 'Sheen' | 'Rays' | 'GodRays' | 'Stardust' | 'Wishes' | 'Space' | 'Feather' | 'Time' | 'TimeBack' | 'Day' | 'Moon' | 'Disco' | 'Sound' | 'Music' | 'Voice' | 'Beach' | 'Waves' | 'Air' | 'Updraft' | 'Breath' | 'Slices' | 'pixels' | 'site'

export const associations: [Canvas, string | null, string][] = [
  ['Threads', '#4f9e3a', 'leaf|leaves|foliage|tea|matcha|basil|plant|vine|ivy|garden|gardener|flower|root|jungle|forest|tree|branch|branches|seed|sprout|grow|grows|growing|grew|bloom|blooming|blossom|weed|moss|fern|meadow|orchard|wilderness|nature|botanical|greenhouse|spring|springtime|picnic'],
  ['Petals', '#e05a8a', 'bouquet|tulip|peony|peonies|cherry blossom|valentine'],
  ['Threads', '#d9702b', 'autumn|october|november|maple|harvest'],
  ['Brush', '#f26a4b', 'bird|seagull|gull|flock|fly|flies|flying|flew|flight|wing|nest|migrate|migration|sparrow|swallows|geese|goose|pigeon|crow|robin|airplane|plane|freedom|escape|kite|poem|poetry|poet'],

  ['Rain', null, 'rain|rains|rained|rainy|raining|rainfall|raindrop|drizzle|shower|trickle|downpour|tears|cry|cries|crying|cried|weep|weeping|sad|sadness|sorrow|grief|melancholy|heartbreak|heartbroken|goodbye|umbrella|faucet|leak|waterfall|river|stream|monday'],
  // hidden ones, the same words as in the terminal. They keep the color the canvas already has
  ['Dewy', null, 'dewy'],
  ['Juicy', null, 'juicy|viscosity|viscous'],
  ['Fluffy', null, 'fluffy'],
  ['Dream', null, 'dream|dreamed'],
  ['Dopamine', null, 'dopamine'],
  ['Warmth', null, 'love|heart'],
  ['Love', null, 'heartbeat|kiss|kisses|loved|lover|loving|in love|fall in love|falls in love|falling in love|hug|soulmate|marriage|wedding|valentine|adore|adored|affection'],
  ['Sheen', '#981534', 'erotic'],
  ['Human', null, 'human|humanity'],
  ['Puddle', null, secretWords.puddle + '|fish|fishes|goldfish|fishing|fishbowl|aquarium|trout|minnow'],
  ['Foil', null, secretWords.foil + '|glossy|gleaming|polished|brilliant|brilliance|dazzle|dazzled|dazzling|lustre|luster|burnished|sleek|flint|stone|quartz|mica|marble|granite|mineral|ore|geode|coin|sword|blade'],
  ['Mirror', null, 'cursor|mirror|mirrored|mirroring|reflect|reflected|reflecting|reflective|reflection|looking glass|glass|glassy|frosted glass|mirror image|magnifying mirror|funhouse mirror|rearview mirror|🪞'],
  // everything at once
  ['Explosion', null, 'explosion'],
  ['Glitch', null, 'glitch'],
  ['Insanity', null, 'insanity'],
  ['Sanity', null, 'sanity'],
  ['Overload', null, 'overstimulating|overstimulated|overstimulate|overstimulation|overstimulates|sensory overload|information overload|overload|overloaded|overloading|brainrot|brain rot'],
  // glass that snaps into shining pieces. The long ones win over screen, glass and mirror by themselves
  ['Broken', null, 'imperfect|broken|crack|cracked|cracking|shatter|shattered|shattering|smash|smashed|smashing|fracture|fractured|' +
    ['broken', 'cracked', 'shattered', 'smashed'].flatMap(how => ['screen', 'glass', 'mirror', 'window', 'phone', 'phone screen'].map(what => how + ' ' + what)).join('|')],
  // colored lights from the ceiling, whatever the words around it do
  ['Club', null, 'club|nightclub|clubbing|club light|strobe|strobe light'],
  ['Matrix', null, 'matrix|matrices'],
  ['LavaLamp', null, 'lava lamp'],
  ['Trippy', null, 'trippy|trippier|trippiest|trippin|trippin\'|trippin’|tripping|tripped|hallucinate|hallucinating|hallucination|mind bending|mind-bending'],
  ['Kaleidoscope', null, 'kaleidoscope|kaleidoscopic'],
  ['Dizzy', null, 'dizzy|dizziness|dizzying|vertigo|head spinning|room spinning|😵‍💫'],
  ['Drunk', null, 'drunk|high|drunken|intoxicated|intoxication|intoxicating|intoxicate|tipsy|woozy|double vision|seeing double|🥴'],
  ['Metal', '#f8b445', 'gold|golden|gilded|gold leaf'],
  ['Metal', '#b76e79', 'rose gold'],
  ['Metal', '#c0c0c0', 'silver|silvery|sterling silver|silvered'],
  ['Metal', '#d8d8d4', 'platinum|white gold'],
  ['Metal', '#b87333', 'copper|coppery'],
  ['Metal', '#a97142', 'bronze|bronzed'],
  ['Metal', '#c4a03c', 'brass|brassy'],
  ['Metal', null, 'steel|stainless steel|iron|tin|titanium|nickel|chrome|chromium|polished metal|aluminium|aluminum'],
  ['Aurora', null, secretWords.aurora],
  // light on the tiles. These come after the hidden ones, so ethereal and heavenly are the aurora only in the terminal
  ['Glisten', null, 'glisten|glistened|glistening|sparkle|sparkled|sparkling|sparkly|twinkle|twinkled|twinkling|glimmer|glimmering|glint|glittery|glittering'],
  ['Glisten', '#F08AA8', 'shimmer|shimmered|shimmering|shimmery|glitter'],
  ['Sheen', '#df396f', 'woman|women'],
  ['Sheen', null, 'shine|shined|shining|shone|shiny|shinier|shiniest|sheen|silk|silky|satin|velvet|pearly|opal|lustrous|ambient|ambience|godly|serene|serenity|tranquil|tranquility|placid|bliss|blissful|luminous|aspire|aspiring|aspiration|aspirational|hope|hopeful|inspire|inspired|inspiring|inspiration|optimistic|optimism'],
  // saying yes to something shines too. All right is one phrase, so it never moves the page to the right
  ['Sheen', null, 'all right|alright|alrighty|all good|sounds good|it\'s all right|it’s all right|it\'s alright|it’s alright'],
  ['GodRays', '#ffe4a6', 'god'],
  ['Rays', '#f5b83d', 'ray|noon|midday|afternoon|daytime|daylight|sun|sunny|sunshine|sunlight|sunray|sunbeam|outside|outside world|outdoors|ray of light|sun ray|smile|smiled|smiling|smiley|grin|grinned|grinning'],
  ['Rays', '#9a9fff', 'heaven|heavens|heavenly|angel|angelic|divine|holy|sacred|blessed|blessing|cathedral|church|prayer'],
  ['Time', null, 'time|time passing'],
  ['Feather', '#e0a35c', 'crumb'],
  ['Feather', null, 'feather|feathers|lightweight|light as a feather|dust'],
  // Foil also knows disco and prism. Include their plurals so they switch scenes together.
  ['Disco', null, 'disc|disco|discos|disco ball|disco balls|discoball|mirror ball|mirrorball|🪩|' +
    'refract|refracted|refracting|refraction|refractive|diffract|diffracted|diffracting|diffraction|diffractive|' +
    'prism|prisms|prismatic|faceted|multifaceted|shard|shard of light|shards of light|light shard|' +
    'split light|splitting light|refracted light|scattered light|splintered light|prismatic light|disco light'],
  ['Wishes', null, 'wishes'],
  ['Space', null, 'space'],
  ['Stardust', null, 'ethereal|stardust|fairy|fairies|fairy dust|pixie|pixie dust|firefly|fireflies|wish|wishing|dreamy|enchanted|enchanting|starry|starlight'],
  ['Sound', null, 'sound|sounding|audio|acoustic|echo|echoes|echoing|echoed|resonate|resonance|reverb|vibration|vibrate|vibrating|frequency|frequencies|sonic|sonar|reverberate|listen|listening|hear|hearing|headphones|speaker|' +
    'heard|listened|audible|earphone|earbud|headset|loudspeaker|stereo|surround sound|sound effect|soundscape|soundcheck|sound system|radio|decibel|hertz|resonant|resonating|resonated|reverberation|reverberating|echo chamber|vibrated|ringing|tuning fork|🎧|🔊'],
  ['Music', null, 'music|musical|musician|melody|melodies|melodic|harmony|harmonies|chord|rhythm|beat|tune|symphony|orchestra|concert|playlist|soundtrack|piano|harp|guitar|violin|jazz|blues|lullaby|remix|dj|turntable|drum|chime|music box|sheet music|' +
    'instrument|instrumental|band|orchestral|symphonies|philharmonic|composer|concerto|sonata|overture|arpeggio|cadence|rhythmic|tempo|metronome|bass|treble|' +
    'percussion|drummer|drumming|drumbeat|bass drum|snare drum|cymbal|tambourine|marimba|xylophone|wind chime|bell|' +
    'cello|viola|fiddle|banjo|ukulele|mandolin|bass guitar|electric guitar|acoustic guitar|guitarist|strumming|pianist|grand piano|synth|synthesizer|synthesiser|flute|clarinet|saxophone|trumpet|trombone|accordion|' +
    'classical music|hip hop|hip-hop|pop music|rock music|reggae|techno|vinyl|record player|jukebox|🎹|🎸|🎻|🎷|🥁'],
  ['Voice', null, 'voice|voiced|vocal|vocalist|speech|speak|speaking|spoken|song|hum|humming|sing|singer|singing|sang|sung|microphone|mic|podcast|waveform|' +
    'hummed|singsong|songwriter|songwriting|songbird|lyric|lyrical|soloist|serenade|croon|crooning|whistle|whistling|whistled|spoke|speeches|narrate|narration|narrator|voiceover|voice over|voice-over|voice note|voice memo|voice message|voicemail|vocal cords|karaoke|🎤'],
  ['Beach', null, 'beach|beaches'],
  ['Waves', null, 'wave|wavy|waving|soundwave|sound wave|swell|swelling|undulate|undulating|wavelength|sine wave|sea swell|seaswell|' +
    'sinewave|seismic wave|wavefront|oscillation|oscillating|undulation'],
  ['Waves', '#2fa3c7', 'sea|tide|' +
    'tidal|tidal wave|ocean wave|sea wave|high tide|low tide|surf|surfing|surfer|whitecap|crashing waves|rolling waves|🌊'],
  ['Voice', null, 'chorus|choruses|choir|choral|refrain|' +
    'chorale|choirboy|chorister|duet|trio|quartet|quintet|ensemble|a cappella|acapella|sing along|sing-along|singalong|sing together|singing together|backing vocals|backing singer|harmonize|harmonise|harmonizing|harmonising|unison|chant|chanting'],
  ['Brush', null, 'dance|dancing|dancer|danced|boogie|groove|groovy|dance floor|dancefloor|choreography|choreograph|ballet|ballroom|waltz|tango|salsa|bop|jive|' +
    'grooving|grooved|boogieing|bopping|choreographer|choreographed|ballerina|pirouette|twirl|twirling|twirled|waltzing|foxtrot|jitterbug|flamenco|samba|rumba|bachata|cha cha|cha-cha|' +
    'tap dance|tap dancing|tap dancer|breakdance|breakdancing|breakdancer|moonwalk|moonwalking|two-step|swing dance|swing dancing|line dance|line dancing|disco dancing|disco dance|dance off|dance-off|dance move|dance routine|mosh pit|bust a move|💃|🕺'],
  ['Air', null, 'air|fresh air|open air|cool air|airflow|air flow|oxygen'],
  ['Updraft', null, 'hot air|warm air|updraft|updraught|rising air|spark'],
  ['Breath', null, 'breath|breathe|breathing|breathed|inhale|inhaling|inhaled|inhalation|exhale|exhaling|exhaled|exhalation|sigh|sighing|sighed|breathless|' +
    'breathwork|breathe in|breathe out|deep breath|deep breathing|breather|breathy|out of breath|catch my breath|catch your breath|gasp|gasping|gasped|panting|yawn|yawning|yawned'],
  // the tiles in bands that slide past each other
  ['Slices', null, 'slice|sliced|slicing|slide|sliding|slid|drift|drifted|drifting|shift|shifted|shifting|glitchy|layer|layered|stripe|striped|stripy|strip|blinds|shutters|collage|torn|shredded|vhs|rewind|' +
    // cut
    'cut|cutting|slash|slashed|chop|chopped|chopping|split|splitting|rip|ripped|ripping|scissors|knife|knives|razor|fragment|fragmented|dissect|' +
    // moving sideways
    'glide|gliding|slip|slipped|slippery|skate|skating|skateboard|ski|skiing|sway|swaying|swipe|escalator|elevator|train|railway|highway|earthquake|' +
    // in stripes and layers
    'ribbon|zebra|tiger|barcode|plaid|ladder|stairs|staircase|bookshelf|stack|stacked|strata|canyon|sediment|horizon|' +
    // pictures that jump
    'film|movie|cinema|television|tv|tape|cassette|video|channel|signal|lag|laggy'],

  ['Blood', '#d0213a', 'blood|bleed|bleeding|wound|vampire'],
  ['Idea', null, 'idea'],
  ['Storm', null, 'storm|stormed|stormy|thunder|lightning|thunderstorm|bolt|electric|electricity|electrical|energy|shock|shocked|zap|flash|power|powerful|eureka|genius|adrenaline|caffeine|panic|panicked|headache|migraine|pain|painful|hurt|hurting|hurtful|ache|aching|agony|agonizing|anguish|anguished|turmoil|torment|tormented|torture|tortured|suffer|suffering|suffered|despair|distress|distressed|misery|miserable|trauma|traumatic|crisis|upheaval|unrest|conflict|struggle|struggling|violence|violent|terror|horror|nightmare|stress|stressed|stressful|tension|frustrated|frustration|overwhelmed|overwhelming|restless|tumult|turbulent|turbulence|chaos|chaotic|crazy|crazier|craziest|insane|erratic|erratically|unpredictable|volatile|unstable|frenzy|frenzied|manic|jitter|jittery|twitchy|anxiety|anxious'],
  ['Storm', '#f2341d', 'anger|angry|rage|fury|furious|scream|screaming|danger|dangerous|alarm|war'],
  ['Snow', null, 'snow|snowed|snowy|snowing|snowfall|snowflake|blizzard|flurries|winter|december|january|cold|ice|icy|frost|frozen|freeze|freezing|glacier|igloo|penguin|ash|ashes'],
  ['Snow', '#e03a3a', 'christmas|santa|holiday'],
  ['Cloud', null, 'cloud|cloudy|overcast|mist|misty|haze|hazy|smoke|steam|cotton|marshmallow|pillow|blanket|daydream|bubble|foam|champagne|fizz'],
  ['Sunset', null, 'sunset|dusk|twilight|evening|golden hour|summer|july|august|heat|warmth|desert|mars|romance|romantic'],
  ['Sunset', '#f2541d', 'fire|fierce|fiercely|ferocious|flame|burn|burning|burnt|ember|lava|volcano|campfire|candle|bonfire|hell'],
  ['Night', null, 'nightfall|tonight|midnight|good night|goodnight|moonlight|star|dreaming|insomnia|lonely|loneliness'],
  ['Moon', null, 'night|nighttime|moon|shadow|house'],
  ['Night', '#8a6cf0', 'outer space|galaxy|galaxies|universe|cosmos|cosmic|planet|astronaut'],
  ['Night', '#2fa3c7', 'ocean|oceanic|seaside|seascape|seashore|coastline|swim|swimming|underwater|whale|dolphin|mermaid|lake|bosphorus|bosporus'],

  ['Night', '#f5b83d', 'an entire city|entire city|city|cities|skyline|building|skyscraper|downtown|street|traffic|subway|taxi|apartment|rooftop|architecture|new york|manhattan|brooklyn|san francisco|istanbul|london|paris|tokyo|chicago|office|metropolis'],

  ['Tiles', null, 'tile|square|grid|blocks|peace|tender|good morning|morning|dawn|daybreak|sunrise|daytime|daylight|mosaic|quilt|checkerboard|chess|bathroom|lego|minecraft|tetris|meditate|meditation|yoga'],
  ['Brush', null, 'brush|brushes|paint|painting|painter|painted|stroke|bristle|art|artist|draw|drawing|drew|sketch|sketching|ink|calligraphy|handwriting|mess|messy|doodle|graffiti|mascara|makeup|grass|hair'],
  ['Threads', null, 'thread|web|geometric|lines|string|wind|windy|breeze|spider|spiderweb|cobweb|network|connect|connected|connection|constellation|knot|sew|sewing|knit|knitting|crochet|weave|weaving|yarn|fabric|textile|friend|friendship|together|community|family|families|relationship|memory|memories|nostalgia|brain|mind|neuron|thought|map|tangled'],
  ['Code', null, 'code|coding|coded|binary|ones and zeros|ones and zeroes|zeros and ones|zero|zeroes|bit|byte|digit|computer|laptop|software|program|programmer|programming|algorithm|hacker|hacking|machine|data|database|digital|internet|technology|developer|engineer|engineering|terminal|command line|keyboard|screen|bug|debug|ai|artificial intelligence|math|calculator|number|numbers|statistics|spreadsheet|homework|money|taxes'],
  ['Cipher', null, 'cipher|scramble|scrambled|decrypt|encrypt|symbol|punctuation|fog|foggy|secret|mystery|mysteries|mysterious|riddle|puzzle|puzzled|password|spy|spies|hidden|unknown|confused|confusing|confusion|noise|static|buzz|buzzed|buzzing|buzzy|clamor|clamoring|clamorous|clamour|clamouring|commotion|racket|ruckus|hubbub|cacophony|chatter|chattering|bustle|bustling|hectic|swarm|swarming|bee|beehive|hive|gibberish|nonsense|alien|language|translate|translation|foreign|overthinking|lost'],

  ['Letters', null, 'word|letters|alphabet|writing|spelling|email|mail|postcard|telegram|talk|talking|talked|' +
    'conversation|conversing|dialogue|dialog|pen pal'],
  // bubbles going back and forth, and the things people say in them
  ['Texts', null, 'text|texting|texted|text message|text back|text speak|sms|imessage|message|messaged|messaging|dm|dming|chat|chatting|chatted|group chat|groupchat|group text|reply|replies|replied|replying|notification|unread|left on read|💬|📱|' +
    'omg|brb|ttyl|wyd|hbu|wbu|idk|ily|tysm|ngl|lmk|omw|gtg|g2g|nvm|smh|tbh|ikr'],
  ['Writer', null, 'writer'],
  ['Typing', null, 'type|typing|typed|typing away|keep typing|start typing|is typing|typist'],
  ['Mosaic', null, 'pixel|pixelated|pixelate|pixelating|pixelation|pixel art|8-bit|8 bit|16-bit|low res|low-res|low resolution|high res|high-res|high resolution|bitmap|blocky'],
  // browser windows popping up and scrolling by
  ['Feed', null, 'scroll|scrolling|scrolled|feed|newsfeed|news feed|browser|browse|browsing|website|webpage|web page|pop-up|popup|social media|instagram|tiktok|twitter|fyp|for you page|screen time'],

  ['Doomscroll', null, 'doom scroll|doom scrolling|doom scrolled|doomscroll|doomscrolling|doomscrolled|doom-scroll|doom-scrolling|doom-scrolled'],

  ['Confetti', null, 'confetti|fun|dance party|dance parties|explode|exploded|exploding|kaboom|firework|yay|yayy|yayyy|yaay|yaaay|hooray|hurray|hurrah|hip hip hooray|woohoo|woo hoo|woo|yippee|congrats|congratulations|congratulate|congratulated|congratulating|celebrate|celebrated|celebrating|celebration|celebratory|birthday|happy birthday|anniversary|cheers|bravo|tada|ta-da|graduate|graduated|graduating|graduation|winner|champion|victory|victorious|triumph|triumphant|we did it|you did it|i did it|new year|proud|sprinkles|piñata|festive|carnival'],

  ['pixels', null, 'shuffle|random|surprise|surprise me|anything|magic|magical|wild'],
  ['site', null, 'my website'],
]

/* Words that change the letter itself (weight, size, typeface) or how fast things move behind it */
export const shapes = {
  bold: 'bold|heavy|strong|thick|brave|muscle',
  italic: 'italic|slanted|tilt|tilted|lean|leaning|slouch',
  big: 'big|huge|giant|enormous|massive|gigantic|elephant|mountain|dinosaur',
  reverse: 'reverse', invert: 'invert',
  // what is on the canvas falls, whatever it is. Falling in love and falling asleep are phrases of their own
  fall: 'fall|falling',
  mixed: 'mixed color|mixed colour',
  hard: 'go hard|goes hard|party|parties|rave|lit',
  calm: 'calm down|calms down',
  // the whole canvas in every color, until another color or a reset. Nothing on the site mentions it
  rainbow: 'rainbow|rainbow mode|gay|queer|homoerotic|lgbt|colorful|colourful|multicolor|multicolored|technicolor|psychedelic|iridescence|unicorn|every color|every colour|all the colors|all the colours',
  small: 'tiny|mini|miniature|shy|ant|atom|microscopic',
  bigger: 'bigger|biggest|taller|larger|enlarge|enlarged|zoomed in|magnify|expand|maximize|maximise|scale up|zoom|zoom in', smaller: 'smaller|smallest|shrunk|shrank|shrinking|zoomed out|zoom out|shorter|shrink|minimize|minimise|reduce|compress|scale down',
  // how far apart the pixels are
  tighter: 'tight|tighter|tightest|tightly|dense|denser|densest|densely|compact|packed|packed in|closer together|squeeze|squeezed|crowded', sparser: 'sparse|sparser|sparsest|sparsely|loose|looser|loosest|loosely|airy|airier|roomy|spacious|spread out|spaced out|scatter|scattered|farther apart|further apart',
  georgia: 'georgia', arial: 'arial|helvetica|sans serif', courier: 'courier|typewriter', comic: 'comic sans',
  // sounds and moods are speeds: loud and eager are fast, quiet and tired are slow, silent and stubborn stop
  stop: 'stubborn|stubbornly|obstinate|defiant|refuse|refused|refusing|won’t budge|won\'t budge|stuck|immovable|paralyzed|procrastinate|procrastinating|procrastination|silence|silent|silently|mute|muted|stop|stopped|stopping|pause|paused|pausing|halt|hold still|stand still', go: 'go|action|start|continue|continuing|resume|unpause|carry on|keep going|play|a tempo|tempo primo',
  slow: 'reluctant|reluctantly|hesitant|hesitate|hesitating|hesitation|patient|patiently|patience|tired|weary|exhausted|lethargic|drowsy|bored|boredom|cautious|cautiously|groggy|quiet|quieter|quietest|quietly|quiet down|calm|calmer|calmest|calmly|calming|gentle|gentler|gently|peaceful|peacefully|hush|hushed|whisper|whispered|whispering|mellow|soothing|relax|relaxed|relaxing|murmur|slow|slower|slowest|slowly|slowed|slowing|slow down|slower down|slowed down|slowing down|slow it down|slow motion|sluggish|lazy|leisurely|crawl|crawling|linger|lingering|unhurried|turtle|tortoise|snail|sloth|molasses|adagio|' +
    'largo|lento|larghetto|pianissimo|pianississimo|mezzo piano|mezzo-piano|decrescendo|diminuendo|ritardando|rallentando|andante|adagietto|sotto voce|morendo|smorzando|pp|ppp|mp',
  fast: 'eager|eagerly|eagerness|excited|excitedly|excitement|enthusiastic|enthusiasm|impatient|impatiently|impatience|keen|hyper|giddy|frantic|frantically|urgent|urgently|energetic|ambitious|zoomies|loud|louder|loudest|loudly|noisy|noisier|blaring|booming|deafening|roar|roaring|rowdy|shout|shouted|shouting|yell|yelling|fast|faster|fastest|sped up|speeding|speeding up|speed it up|quick|quicker|quickly|rapid|rapidly|swift|swiftly|speed|speedy|speed up|hurry|rush|accelerate|sprint|race|racing|turbo|rabbit|cheetah|presto|allegro|' +
    'vivace|prestissimo|forte|fortissimo|fortississimo|mezzo forte|mezzo-forte|crescendo|accelerando|allegretto|vivacissimo|con brio|sforzando|ff|fff|mf|sfz',
}

/* Words that move the page around. Only where it can move, since left and right are ordinary words */
export const layouts = {
  up: 'up|upwards|above|top', down: 'down|downwards|below|bottom', left: 'left|leftwards', right: 'right|rightwards',
}

/* Words the canvas answers, in its own words. These don't match a trailing s, since his isn't a greeting */
export const replies: [string, string, string][] = [
  ['<3', '#ed3030', 'girly|❤|❤️|<3|babe|babes|crush|crushes'],
  [':3', '#e680a5', 'cute|cuter|cutest|cutie|cuties|adorable|:3'],
  ['o', '#77a7c6', 'loop|loops|looping|looped|circle|circles|circular|circling|circled|ring|rings|hoop|hoops|oval|ovals|round|round and round|orbit|orbits'],
  ['♪♫', '#a393d0', 'note|notes|musical note|musical notes|quarter note|quarter notes|eighth note|eighth notes|half note|half notes|whole note|whole notes|sixteenth note|sixteenth notes|quaver|quavers|crotchet|crotchets|treble clef|bass clef|music notation|musical notation|🎵|🎶|🎼'],
  ['ha', '#f26a4b', 'stupid|funny|funnier|funniest|humor|humour|humorous|humourous|hilarious|hysterical|comical|laugh|laughs|laughed|laughing|laughter|giggle|giggles|giggling|chuckle|chuckles|chuckling|ha|haha|hahaha|hahahaha|hehe|lol|lmao|jk'],
  ['wut dee', '#f26eae', 'wut dee'],
  ['who’s there', '#f26a4b', 'knock knock|knock, knock|knock-knock'],
  ['beep boop', '#6fd7e8', 'robot|robots|robotic|beep boop|beep|boop'],
  ['boo', '#a393d0', 'ghost|ghosts|ghostly|spooky|haunted|boo'],
  ['meow', '#f2b26b', 'cat|cats|kitten|kittens|kitty|kitties|meow|meows'],
  ['woof', '#c69565', 'dog|dogs|doggy|puppy|puppies|woof|woofs'],
  ['zzz', '#697cff', 'snore|snores|snored|snoring|zzz|zzzz'],
  ['tick tock', '#8cafc6', 'clock|clocks|alarm clock|tick tock|tick|tock'],
  ['nom', '#f5b83d', 'hungry|hungrier|hunger|nom|nom nom|nom nom nom'],
  ['ok', '#f08aa8', 'ok|okay|okayy|okayyy|okok|okokok|o k|o k a y|okey dokey|okie dokie'],
  ['uh oh', '#f26a4b', 'oops|oopsie|whoops|uh oh|uh-oh'],
  ['wowowowow', '#f08aa8', 'wow|woww|wowww|wowow|wowowow|wowowowow'],
  ['hi', '#f2b26b', 'hello|hello there|hi|hii|hiii|hi there|hey|heyy|hey there|hiya|howdy|hola|merhaba|greetings'],
]

/* Words that switch off everything before them. Clicking one again brings it back */
export const resets = 'reset|start over|back to normal|clean slate'

/* Words that empty the page. The long ones do it as soon as they are written. Clear by itself waits for a click, since the sky can be clear too */
export const clears = 'clear|clear it|clear all|clear everything|clear the page|clear the paper|clear the canvas|clear the text|clear my poem|start fresh'

/* Words that turn the page's lights off and on, and leave the canvas and its color alone */
export const lights = { dark: 'dark|darkness|darker|darkest|darken|darkened|pitch black|pitch dark|blackout|dim|dimmer|dimmed|dimly|shadowy|shade|shady|faint|fade|faded|fading|gloom|gloomy|murky|dull|dark mode|go dark|lights off|lights out|turn off the lights|asleep|sleep|slept|sleepy|sleeping|fall asleep|falls asleep|falling asleep|fell asleep|nap|napping|bedtime', light: 'light|bright|brighter|brighten|brightness|glow|glowing|glowy|radiant|gleam|vivid|illuminate|illuminated|light mode|go light|lights on|turn on the lights|awake|awaken|awakened|wake|waking|woke|woken|wake up|wakes up|waking up|woke up|wide awake' }

/* Times of day. They keep their canvas from the list above, and turn the page's lights off or on with it */
export const hours = { dark: 'sunset|dusk|twilight|evening|nightfall|shadow|night|nighttime|tonight|midnight|good night|goodnight|moon|moonlight', light: 'dawn|daybreak|sunrise|good morning|morning|noon|midday|afternoon|daytime|daylight' }

/* Fruit and drinks with a rich color, one or many: cherry, cherries. Only what looks beautiful: no vegetables, no meals */
const many = (word: string) => /[^aeiou]y$/.test(word) ? word.slice(0, -1) + 'ies' : /(?:ch|sh|s|x|to|go)$/.test(word) ? word + 'es' : word + 's'
const foods: Record<string, string> = Object.fromEntries(Object.entries({
  // berries
  blackberry: '#43275f', blueberry: '#4a5fc4', strawberry: '#f2415a', raspberry: '#d81e63', cranberry: '#a8173f', boysenberry: '#873260', elderberry: '#4c2f4f', mulberry: '#c54b8c', gooseberry: '#a9c25a', lingonberry: '#c2202f',
  acai: '#46244f', açaí: '#46244f', blackcurrant: '#3b2350', redcurrant: '#d11f2f', currant: '#7c1c2e', grape: '#6f2da8',
  // the rest of the fruit bowl
  cherry: '#d2143a', apple: '#d62f36', 'red apple': '#d62f36', 'green apple': '#8cc63f', 'granny smith': '#8cc63f', pear: '#d1e231', quince: '#e3c23c', plum: '#8e4585', peach: '#ffcba4', nectarine: '#f7814f', apricot: '#fbb079', persimmon: '#ec5800', pomegranate: '#b0203c', fig: '#5b3a4e',
  orange: '#ffa500', 'blood orange': '#ee4423', tangerine: '#f78a1d', clementine: '#f58220', mandarin: '#f37a22', satsuma: '#f5861f', kumquat: '#f79a1e', grapefruit: '#fb6f5f', lemon: '#ffeb40', lime: '#8fd12f', yuzu: '#f2d43a', pomelo: '#e6de7a', citrus: '#f9b52a',
  watermelon: '#fb5a72', melon: '#ffad66', cantaloupe: '#ffa75e', honeydew: '#bfe08a', mango: '#fdb02f', papaya: '#ff8f52', pineapple: '#f7cf3a', banana: '#ffe14f', kiwi: '#8fbf3f', guava: '#f7697d', lychee: '#e8526f', rambutan: '#dc2f45', mangosteen: '#5a1f47',
  'passion fruit': '#6a2a6e', passionfruit: '#6a2a6e', 'dragon fruit': '#d6337c', dragonfruit: '#d6337c', starfruit: '#e6d53a', coconut: '#efe6d6', avocado: '#789a3a', olive: '#808000',
  // glasses
  hibiscus: '#b81f4e', aperol: '#ff5a1f', campari: '#d8192b', rosé: '#f49aa5',
}).flatMap(([word, color]) => [[word, color], [many(word), color]]))

const taste = (words: string, color: string) => Object.fromEntries(words.split('|').map(word => [word, color]))

/* Colors people say that CSS doesn't know. Every CSS name works as well, and so
   do light, dark, pale, deep, bright, neon, dusty and pastel in front of any. */
export const colorNames: Record<string, string> = {
  ...foods,
  ...taste('lip|lips|red lip|red lips|pout', '#d3182f'),
  // tastes
  ...taste('sweet|sweeter|sweetest|sugar|sugary|syrupy|candy', '#ee9db0'), ...taste('sour|sourer|sourest|tart|tangy|zesty|citrusy|acidic|puckery', '#dcc433'),
  ...taste('bitter|bitterer|bitterest|dark chocolate|medicinal', '#8f5f42'), ...taste('salty|saltier|saltiest|salt|salted|briny', '#9db8c9'),
  ...taste('spicy|spicier|spiciest|spice|peppery', '#d8401f'), ...taste('smoky', '#a85f38'),
  // CSS has both of these on magenta, which looks pink
  purple: '#7a3fd0', violet: '#9466ee',
  fuschia: '#ff00ff', fucsia: '#ff00ff', 'fuschia pink': '#ff55c8', 'fucsia pink': '#ff55c8',
  'blush pink': '#eeb4b9', 'sea foam': '#8fe3bd', 'seafoam green': '#8fe3bd', 'sea foam green': '#8fe3bd',
  pink: '#ff78ac', rose: '#ff78ac', blue: '#697cff', green: '#3fae49', gold: '#f8b445',
  mint: '#98dfc0', lilac: '#c8a2c8', ruby: '#c81345', lavender: '#b69ce0', emerald: '#2fa866',
  amber: '#ffbf00', mauve: '#b784a7', sky: '#87ceeb', sage: '#9caf88', scarlet: '#ff2400',
  blush: '#eeb4b9', periwinkle: '#b9b9f5', burgundy: '#800020', rust: '#b7410e', mustard: '#d9a514', cream: '#faefc8',
  'baby blue': '#9fd0ff', 'baby pink': '#ffc0d4', 'hot pink': '#ff3f9a', 'sky blue': '#87ceeb', 'ice blue': '#9bdfff',
  'navy blue': '#14205c', 'royal blue': '#4169e1', 'electric blue': '#2f6bff', 'midnight blue': '#191970', 'steel blue': '#4682b4',
  'powder blue': '#b0e0e6', 'cornflower blue': '#6495ed', 'cornflower': '#6495ed', 'slate blue': '#6a5acd', 'forest green': '#228b22', 'sea green': '#2e9b67',
  'mint green': '#98dfc0', 'lime green': '#6fd02c', 'olive green': '#6b7a2a', 'spring green': '#3fe07f', 'golden yellow': '#ffcf38',
  'rose gold': '#b76e79', 'burnt orange': '#cc5500', 'brick red': '#a8322d', 'cherry red': '#d2143a', 'cobalt blue': '#0047ab',
  honey: '#eca61f',
  butter: '#fbe48a', vanilla: '#f5e4b0', caramel: '#c67f3a', cinnamon: '#b1632d', ginger: '#c06a2c', saffron: '#f4b41f', turmeric: '#e0a010', paprika: '#c23a1c',
  coffee: '#7a4e32', espresso: '#533526', mocha: '#8a6248', cocoa: '#7b4a30', toffee: '#a8692f', chestnut: '#954535', mahogany: '#8a3324', walnut: '#74543a',
  sand: '#d9bf8a', taupe: '#8b7d70', clay: '#c0714c', terracotta: '#cf6a4c', brick: '#b23a30', copper: '#b87333', bronze: '#a97142', brass: '#c4a03c',
  pistachio: '#a4c97a', pine: '#2a6b4a', jade: '#00a86b', seafoam: '#8fe3bd', chlorophyll: '#4aa83a', grinch: '#7ab82f',
  cerulean: '#2a7fb8', cobalt: '#0047ab', sapphire: '#0f52ba', ultramarine: '#2b1fa3', denim: '#4a6fa8', smurf: '#4aa0e8',
  amethyst: '#9966cc', lilacs: '#c8a2c8', ube: '#8a63c8', orchid: '#da70d6', heliotrope: '#c873f0',
  bubblegum: '#ff83c0', flamingo: '#fc7f98', barbie: '#ea2f92', rouge: '#d63a5e', wine: '#722f37', merlot: '#6a1f33', lipstick: '#d0184a', garnet: '#7b1e2b', cardinal: '#c41e3a', vermilion: '#e34234',
  ochre: '#cc7722', marigold: '#f4a51c', sunflower: '#ffc822', canary: '#ffec4a', buttercup: '#f9d43c', nude: '#e0b79a', beige: '#d8c8a4',
  pearl: '#e8e2d4', platinum: '#d8d8d4', charcoal: '#4a4d52', graphite: '#5a5c60', onyx: '#26262a', obsidian: '#1f1b26', jet: '#1c1c1e',
  // the niche ones: purples, reds, pinks, yellows and browns, greens, blues, grays
  byzantine: '#bd33a4', byzantium: '#702963', 'tyrian purple': '#66023c', 'royal purple': '#7851a9', 'imperial purple': '#602f6b', eminence: '#6c3082', ultraviolet: '#645394', 'ultra violet': '#645394', 'very peri': '#6667ab', wisteria: '#c9a0dc', iris: '#5a4fcf', amaranth: '#e52b50', puce: '#a95c68', phlox: '#df73d0', heather: '#b299b8',
  cerise: '#de3163', carmine: '#960018', oxblood: '#5a0a12', claret: '#7f1734', bordeaux: '#6d071a', sangria: '#92000a', cochineal: '#a11f3a', rosewood: '#65000b', cordovan: '#893f45', auburn: '#922724', russet: '#80461b', 'burnt sienna': '#c8603c', umber: '#635147', 'burnt umber': '#8a3324', 'raw umber': '#826644', sepia: '#704214', henna: '#a0522d', 'viva magenta': '#bb2649', 'living coral': '#ff6f61', cinnabar: '#d9381e',
  'shocking pink': '#fc0fc0', 'salmon pink': '#ff91a4', 'millennial pink': '#f3cfc6', 'cotton candy': '#ffbcd9', carnation: '#ffa6c9', 'tea rose': '#f4c2c2', 'rose quartz': '#f7caca', 'dusty rose': '#c4868f', 'old rose': '#c08081', 'ballet pink': '#f3c9cf', 'bubblegum pink': '#ff83c0', 'fuchsia pink': '#ff55c8', 'magenta pink': '#cc338b',
  citrine: '#e4d00a', gamboge: '#e49b0f', maize: '#fbec5d', jasmine: '#f8de7e', flax: '#eedc82', straw: '#e4d96f', 'goldenrod yellow': '#daa520', camel: '#c19a6b', fawn: '#e5aa70', tawny: '#b5651d', cognac: '#9a463d', whiskey: '#b5702a', hazel: '#8e7618', ecru: '#c2b280', greige: '#b8ad9e', eggshell: '#f0ead6', alabaster: '#edeae0', bone: '#e3dac9', 'off white': '#f5f1e6', 'off-white': '#f5f1e6',
  celadon: '#ace1af', viridian: '#40826d', verdigris: '#43b3ae', malachite: '#0bba51', myrtle: '#317873', 'hunter green': '#355e3b', 'british racing green': '#004225', 'bottle green': '#0b5345', 'kelly green': '#4cbb17', shamrock: '#009e60', 'emerald green': '#2fa866', 'sage green': '#9caf88', 'moss green': '#8a9a5b', 'army green': '#4b5320', 'pea green': '#8eab12', eucalyptus: '#7fa99b', absinthe: '#b9cf4a', 'chartreuse green': '#7fff00', 'neon green': '#39ff14',
  petrol: '#005f6a', peacock: '#00677c', 'tiffany blue': '#0abab5', 'robin egg blue': '#7fdbd4', "robin's egg blue": '#7fdbd4', 'robin’s egg blue': '#7fdbd4', 'duck egg blue': '#c3ddd6', 'prussian blue': '#003153', prussian: '#003153', 'oxford blue': '#002147', 'cambridge blue': '#a3c1ad', 'klein blue': '#002fa7', 'yves klein blue': '#002fa7', 'egyptian blue': '#1034a6', 'persian blue': '#1c39bb', 'delft blue': '#1f305e', 'carolina blue': '#4b9cd3', 'cornflour blue': '#6495ed', 'periwinkle blue': '#a4a8f0', lapis: '#26619c', 'lapis lazuli': '#26619c', 'indigo blue': '#3f2a8c', 'azure blue': '#2f86e0', 'french blue': '#0072bb', glaucous: '#6082b6', 'cyan blue': '#00b4d8', 'aqua blue': '#35d0dc',
  slate: '#708090', gunmetal: '#2a3439', pewter: '#96a0a0', ebony: '#2b2724', 'battleship gray': '#848482', 'battleship grey': '#848482', "payne's gray": '#536878', 'payne’s gray': '#536878', 'paynes gray': '#536878', "payne's grey": '#536878', 'payne’s grey': '#536878',
}
