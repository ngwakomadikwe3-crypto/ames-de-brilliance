// Know your stones: the Gemstones page quiz (Dec 2026). Each answer explains itself, so a wrong guess still teaches.
// Over a thousand questions (owner, 21 Dec 2026: "at least 1000, random, five a day"): written ones on the four Cs,
// cuts, metals and the house's stones, and the rest built from the checked stone facts the app already shows
// (gemstone-facts.ts: Mohs hardness, family, leading sources, care; house-week.ts: the birthstones), so every
// answer is one the Gemstones page itself states. Each day brings five, the same for everyone that day, drawn from a
// fixed shuffle of the whole bank so none repeats until all have been asked, and no two of a day's five alike.
import { GEMSTONE_FACTS } from './gemstone-facts';
import { BIRTHSTONES } from './house-week';

export type QuizKind = 'written' | 'harder' | 'scratch' | 'mohs' | 'family' | 'source' | 'birthstone' | 'care' | 'which';
export interface QuizQuestion { question: string; choices: string[]; answer: number; why: string; kind?: QuizKind }

// ---------------------------------------------------------------------------------------------------------------
// Written questions
const WRITTEN: QuizQuestion[] = [
  { question: 'Which is harder?', choices: ['Diamond', 'Moissanite', 'They are the same'], answer: 0,
    why: 'Diamond is 10 on the Mohs scale, the hardest natural material; moissanite is about 9.25, still hard enough for everyday wear.' },
  { question: 'What does a carat measure?', choices: ['How wide a stone is', 'How much a stone weighs', 'How pure a stone is'], answer: 1,
    why: 'A carat is a weight: one fifth of a gram. Two stones of the same carat can look different in size, depending on the cut.' },
  { question: 'Which shows more rainbow flashes (fire)?', choices: ['Diamond', 'Moissanite'], answer: 1,
    why: 'Moissanite splits light into colours more than twice as strongly as diamond, so it flashes more rainbow; diamond shows more white sparkle.' },
  { question: 'Where is tanzanite found?', choices: ['Botswana', 'Only in Tanzania', 'All over the world'], answer: 1,
    why: 'Tanzanite comes from one small area in the world: the Merelani Hills, near Mount Kilimanjaro in Tanzania.' },
  { question: 'Which of the four Cs is about the stone\'s shape and facets?', choices: ['Colour', 'Clarity', 'Cut', 'Carat'], answer: 2,
    why: 'Cut is how well the stone is shaped and faceted. It decides how much the stone sparkles.' },
  { question: 'Botswana is one of the world\'s largest producers of…', choices: ['Gold', 'Diamonds', 'Emeralds'], answer: 1,
    why: 'Botswana is among the world\'s largest diamond producers by value, from mines such as Jwaneng and Orapa.' },
  { question: 'How many grams is one carat?', choices: ['0.2 g', '1 g', '2 g', '0.02 g'], answer: 0,
    why: 'One carat is exactly 0.2 grams (200 milligrams), the metric carat agreed in 1907.' },
  { question: 'How many points make one carat?', choices: ['10', '100', '1,000'], answer: 1,
    why: 'A carat is divided into 100 points, so a 50-point diamond weighs half a carat.' },
  { question: 'What are the four Cs of a diamond?', choices: ['Cut, colour, clarity, carat', 'Cut, colour, clarity, cost', 'Carat, crown, culet, clarity'], answer: 0,
    why: 'Cut, colour, clarity and carat weight are the four Cs used to grade a diamond.' },
  { question: 'Which of the four Cs describes inclusions and blemishes?', choices: ['Clarity', 'Colour', 'Cut'], answer: 0,
    why: 'Clarity grades how free a stone is of inclusions inside it and blemishes on its surface.' },
  { question: 'On the GIA scale, which colour grade is the most colourless?', choices: ['D', 'A', 'Z', 'K'], answer: 0,
    why: 'The GIA colour scale for white diamonds runs from D (colourless) to Z (light yellow or brown).' },
  { question: 'What does a clarity grade of FL mean?', choices: ['Flawless', 'Fluorescent', 'Fine lustre'], answer: 0,
    why: 'FL is Flawless: no inclusions or blemishes visible to a skilled grader under 10× magnification.' },
  { question: 'What does VVS in a clarity grade stand for?', choices: ['Very, very slightly included', 'Very visible stones', 'Very valuable stone'], answer: 0,
    why: 'VVS1 and VVS2 mean very, very slightly included: inclusions are very hard to see even at 10× magnification.' },
  { question: 'How many facets does a standard round brilliant cut have?', choices: ['57 or 58', '24', '100'], answer: 0,
    why: 'A round brilliant has 57 facets, or 58 when the tiny culet at the point is polished as a facet.' },
  { question: 'What is the large flat facet on top of a cut stone called?', choices: ['The table', 'The culet', 'The girdle', 'The pavilion'], answer: 0,
    why: 'The table is the largest facet, flat on top of the stone; light enters and leaves through it.' },
  { question: 'What is the girdle of a cut stone?', choices: ['Its widest edge, between crown and pavilion', 'The point at the bottom', 'The metal that holds it'], answer: 0,
    why: 'The girdle is the narrow band around the widest part of the stone, where the crown meets the pavilion.' },
  { question: 'What is the lower part of a cut stone, below the girdle, called?', choices: ['The pavilion', 'The crown', 'The table'], answer: 0,
    why: 'The pavilion is the lower part; its angles send light back up through the top of the stone.' },
  { question: 'What is the upper part of a cut stone, above the girdle, called?', choices: ['The crown', 'The pavilion', 'The culet'], answer: 0,
    why: 'The crown is the upper part, from the girdle up to the table.' },
  { question: 'The emerald cut is a…', choices: ['Step cut, with long parallel facets', 'Brilliant cut, with triangular facets', 'Smooth dome without facets'], answer: 0,
    why: 'The emerald cut is a step cut: long facets in parallel rows, like steps, that show clarity and colour rather than sparkle.' },
  { question: 'A stone polished smooth and domed, with no facets, is called a…', choices: ['Cabochon', 'Brilliant', 'Baguette'], answer: 0,
    why: 'A cabochon is shaped and polished into a dome, as opals, moonstones and turquoise usually are.' },
  { question: 'A small, long rectangular step-cut stone is a…', choices: ['Baguette', 'Marquise', 'Trillion'], answer: 0,
    why: 'A baguette (French for a long loaf) is a narrow rectangular step cut, often used beside a centre stone.' },
  { question: 'Which cut is shaped like a boat, pointed at both ends?', choices: ['Marquise', 'Pear', 'Cushion'], answer: 0,
    why: 'The marquise (navette) is long and pointed at both ends; it can make a finger look longer.' },
  { question: 'Which cut is round at one end and pointed at the other?', choices: ['Pear', 'Oval', 'Princess'], answer: 0,
    why: 'The pear, or teardrop, is rounded at one end and pointed at the other.' },
  { question: 'Which cut is square with sharp corners and brilliant facets?', choices: ['Princess', 'Cushion', 'Asscher'], answer: 0,
    why: 'The princess cut is square, with pointed corners and brilliant faceting for sparkle.' },
  { question: 'Which cut is square or rectangular with softly rounded corners, like a pillow?', choices: ['Cushion', 'Princess', 'Radiant'], answer: 0,
    why: 'The cushion cut has rounded corners and larger facets, an old favourite that shows fire well.' },
  { question: 'The Asscher cut is…', choices: ['A square step cut with cut corners', 'A heart-shaped brilliant', 'A long oval'], answer: 0,
    why: 'The Asscher is a square step cut with cropped corners, created by the Asscher brothers of Amsterdam in 1902.' },
  { question: 'What does 18k gold mean?', choices: ['18 parts gold in 24: 75% gold', '18% gold', '18 grams of gold'], answer: 0,
    why: 'Karat measures purity in 24 parts: 18k gold is 18/24, or 75%, pure gold, mixed with other metals for strength and colour.' },
  { question: 'What is 24k gold?', choices: ['Pure gold', 'Gold with 24% silver', 'The hardest gold'], answer: 0,
    why: '24k is pure gold. It is soft, so jewellery is usually made in 18k, 14k or 9k for strength.' },
  { question: 'What gives rose gold its pink colour?', choices: ['Copper', 'Iron', 'Silver alone'], answer: 0,
    why: 'Rose gold is gold alloyed with copper; the more copper, the pinker it is.' },
  { question: 'Why is white gold usually plated with rhodium?', choices: ['For a bright white finish', 'To make it heavier', 'To make it softer'], answer: 0,
    why: 'White gold alloys are slightly warm in colour; a rhodium plate makes them bright white. It can be renewed as it wears.' },
  { question: 'What does 925 silver mean?', choices: ['92.5% pure silver', '925 grams of silver', 'Silver from 1925'], answer: 0,
    why: '925, or sterling silver, is 92.5% silver, usually with copper for strength.' },
  { question: 'Which metal is denser and heavier in the hand?', choices: ['Platinum', '18k gold', 'Silver'], answer: 0,
    why: 'Platinum is very dense, about 21.4 g per cubic centimetre; a platinum ring feels noticeably heavier than gold.' },
  { question: 'Platinum used in fine jewellery is usually about…', choices: ['95% pure', '50% pure', '75% pure'], answer: 0,
    why: 'Jewellery platinum is commonly 950: 95% platinum, which is why it keeps its white colour without plating.' },
  { question: 'What is a claw (prong) setting?', choices: ['Small metal claws holding the stone', 'A metal rim all round the stone', 'Stones set flush in the metal'], answer: 0,
    why: 'Claws hold the stone with small points of metal, letting light in from the sides.' },
  { question: 'What is a bezel setting?', choices: ['A metal rim all round the stone', 'Four small claws', 'Stones held by tension alone'], answer: 0,
    why: 'A bezel wraps the stone\'s edge in metal: secure and smooth, good for an active life.' },
  { question: 'What is pavé?', choices: ['Many small stones set close together, like paving', 'One large stone in six claws', 'A smooth polished band'], answer: 0,
    why: 'Pavé (French for paved) covers the metal with small stones held by tiny beads, so it glitters all over.' },
  { question: 'What is a halo setting?', choices: ['A ring of small stones around the centre stone', 'A ring with no stone', 'A stone set upside down'], answer: 0,
    why: 'A halo frames the centre stone with small stones, making it look larger and brighter.' },
  { question: 'Which ring has three stones, often said to stand for past, present and future?', choices: ['Trilogy', 'Solitaire', 'Toi et moi'], answer: 0,
    why: 'A trilogy (three-stone) ring has a centre stone with one each side: past, present and future.' },
  { question: 'What does "toi et moi" mean in a ring?', choices: ['Two stones side by side: you and me', 'A ring for the right hand', 'A ring with no stones'], answer: 0,
    why: 'Toi et moi is French for "you and me": two stones set side by side.' },
  { question: 'A solitaire ring has…', choices: ['One stone', 'Three stones', 'A row of stones'], answer: 0,
    why: 'A solitaire is a single stone on a band, the classic engagement ring.' },
  { question: 'Which scale measures how hard a mineral is to scratch?', choices: ['Mohs', 'Richter', 'Kelvin'], answer: 0,
    why: 'The Mohs scale, from 1 (talc) to 10 (diamond), ranks minerals by which can scratch which.' },
  { question: 'What is the softest mineral on the Mohs scale?', choices: ['Talc', 'Gypsum', 'Quartz'], answer: 0,
    why: 'Talc is 1, the softest on the Mohs scale; diamond is 10, the hardest.' },
  { question: 'Which mineral is 7 on the Mohs scale?', choices: ['Quartz', 'Topaz', 'Corundum'], answer: 0,
    why: 'Quartz is 7; topaz is 8, corundum (ruby and sapphire) 9 and diamond 10.' },
  { question: 'Ruby and sapphire are the same mineral. Which?', choices: ['Corundum', 'Beryl', 'Quartz'], answer: 0,
    why: 'Both are corundum: red corundum is ruby; every other colour is sapphire.' },
  { question: 'What colour corundum is called ruby?', choices: ['Red', 'Blue', 'Any colour'], answer: 0,
    why: 'Only red corundum is ruby. Blue, pink, yellow and every other colour of corundum is sapphire.' },
  { question: 'Emerald, aquamarine and morganite are all…', choices: ['Beryl', 'Quartz', 'Corundum'], answer: 0,
    why: 'All three are beryl: green emerald, blue aquamarine and pink morganite.' },
  { question: 'Amethyst, citrine and rose quartz are all…', choices: ['Quartz', 'Beryl', 'Feldspar'], answer: 0,
    why: 'All three are quartz: purple amethyst, golden citrine and pink rose quartz.' },
  { question: 'What is a diamond made of?', choices: ['Carbon', 'Silicon', 'Quartz'], answer: 0,
    why: 'Diamond is pure carbon, its atoms locked in a very strong crystal lattice.' },
  { question: 'What is moissanite made of?', choices: ['Silicon carbide', 'Carbon', 'Glass'], answer: 0,
    why: 'Moissanite is silicon carbide. It was first found in a meteorite crater; the moissanite in jewellery is grown in laboratories.' },
  { question: 'Who first found moissanite, in a meteorite crater in Arizona?', choices: ['Henri Moissan', 'Marie Curie', 'Cecil Rhodes'], answer: 0,
    why: 'The chemist Henri Moissan found it in 1893 in Meteor Crater, Arizona; it is named after him.' },
  { question: 'Is a lab-grown diamond a real diamond?', choices: ['Yes: the same carbon crystal as a mined one', 'No: it is glass', 'No: it is moissanite'], answer: 0,
    why: 'A lab-grown diamond is chemically, physically and optically diamond; only its origin differs.' },
  { question: 'Which gemstone is grown by a living animal?', choices: ['Pearl', 'Opal', 'Topaz'], answer: 0,
    why: 'A pearl grows inside an oyster or mussel, layer upon layer of nacre.' },
  { question: 'What is nacre?', choices: ['The layers that make a pearl and its lustre', 'A kind of gold', 'A diamond cut'], answer: 0,
    why: 'Nacre, or mother-of-pearl, is laid down in thin layers by the mollusc; it gives a pearl its glow.' },
  { question: 'What is amber?', choices: ['Fossilised tree resin', 'A yellow quartz', 'Hardened honey'], answer: 0,
    why: 'Amber is tree resin hardened over millions of years; it sometimes holds ancient insects.' },
  { question: 'Which stone shows a play of rainbow colours that moves as it turns?', choices: ['Opal', 'Turquoise', 'Jade'], answer: 0,
    why: 'Precious opal shows play-of-colour: tiny spheres of silica bend light into flashes of every colour.' },
  { question: 'Which country produces most of the world\'s precious opal?', choices: ['Australia', 'Botswana', 'Canada'], answer: 0,
    why: 'Australia produces most of the world\'s precious opal, from fields such as Lightning Ridge and Coober Pedy.' },
  { question: 'Which stone changes colour from green in daylight to red under lamplight?', choices: ['Alexandrite', 'Peridot', 'Emerald'], answer: 0,
    why: 'Alexandrite\'s colour change, green by day and red by incandescent light, is its signature.' },
  { question: 'The famous large red "Black Prince\'s Ruby" in the British crown is actually a…', choices: ['Spinel', 'Garnet', 'Ruby'], answer: 0,
    why: 'It is a red spinel. For centuries spinels were mistaken for rubies; they are a fine stone in their own right.' },
  { question: 'What are a natural emerald\'s inclusions often called?', choices: ['Its jardin (garden)', 'Its fire', 'Its table'], answer: 0,
    why: 'Emerald inclusions are called jardin, French for garden; nearly every natural emerald has them.' },
  { question: 'Which famous diamond mines are in Botswana?', choices: ['Jwaneng and Orapa', 'Kimberley and Cullinan', 'Argyle and Ekati'], answer: 0,
    why: 'Jwaneng and Orapa are in Botswana; Jwaneng is among the richest diamond mines in the world by value.' },
  { question: 'What is the Kimberley Process?', choices: ['A scheme to keep conflict diamonds out of trade', 'A way to cut diamonds', 'A diamond grading lab'], answer: 0,
    why: 'Begun in 2003, the Kimberley Process certifies shipments of rough diamonds so that conflict diamonds are kept out of trade.' },
  { question: 'What does fluorescence in a diamond mean?', choices: ['It glows, often blue, under ultraviolet light', 'It is a fake', 'It is cracked'], answer: 0,
    why: 'Many diamonds glow, usually blue, under UV light. It is natural and noted on a grading report.' },
  { question: 'Why should you take off most rings before heavy work or the gym?', choices: ['Knocks can loosen claws or chip stones', 'Metal melts with sweat', 'Stones change colour'], answer: 0,
    why: 'Even hard stones can chip at the edges and claws can bend; a quick check by a jeweller once a year keeps stones safe.' },
  { question: 'What is the safest everyday way to clean most jewellery?', choices: ['Warm water, mild soap and a soft brush', 'Bleach', 'Toothpaste'], answer: 0,
    why: 'Warm soapy water and a soft brush suit most pieces. Bleach and chlorine can harm gold alloys, and pearls, opals and emeralds need gentler care.' },
  { question: 'Which should go on last when getting ready: pearls or perfume?', choices: ['Pearls, after perfume and make-up', 'Perfume, after the pearls'], answer: 0,
    why: 'Perfume, hairspray and make-up can dull nacre: put pearls on last, and wipe them after wearing.' },
  { question: 'Why keep pieces apart in a jewellery box?', choices: ['Harder stones scratch softer stones and metal', 'They lose colour together', 'They demagnetise'], answer: 0,
    why: 'A diamond scratches almost anything, and gold and silver scratch easily: soft pouches or separate compartments prevent wear.' },
  { question: 'What is a ring\'s size in Botswana and the UK usually given as?', choices: ['A letter, such as N', 'A number in centimetres', 'A colour'], answer: 0,
    why: 'Botswana, South Africa and the UK use letters (A to Z and beyond); the US uses numbers.' },
  { question: 'Which finger is the engagement ring traditionally worn on?', choices: ['The fourth finger of the left hand', 'The thumb', 'The index finger of the right hand'], answer: 0,
    why: 'Traditionally the ring finger of the left hand, though many cultures wear it on the right.' },
  { question: 'What is the culet?', choices: ['The point or tiny facet at the bottom of a stone', 'The top facet', 'The metal under the stone'], answer: 0,
    why: 'The culet is the bottom point of the pavilion; on many brilliants it is a point, on older cuts a small flat facet.' },
  { question: 'What makes a diamond sparkle white?', choices: ['Brilliance: light reflected back out of the top', 'Its colour', 'The metal behind it'], answer: 0,
    why: 'Brilliance is the white light a well-cut stone returns through its top; a stone cut too deep or too shallow leaks light.' },
  { question: 'What is a diamond\'s "fire"?', choices: ['Flashes of rainbow colour', 'Its heat', 'Its hardness'], answer: 0,
    why: 'Fire, or dispersion, is white light split into spectral colours as it passes through the stone.' },
  { question: 'What is "scintillation"?', choices: ['The sparkle of light and dark as a stone moves', 'A kind of crack', 'A cleaning method'], answer: 0,
    why: 'Scintillation is the play of bright flashes and dark areas you see as the stone, the light or you move.' },
  { question: 'Which is the most popular diamond shape?', choices: ['Round brilliant', 'Marquise', 'Trillion'], answer: 0,
    why: 'The round brilliant is by far the most popular shape; its faceting returns the most light.' },
  { question: 'Which cut is an oval with brilliant facets?', choices: ['Oval', 'Emerald', 'Baguette'], answer: 0,
    why: 'The oval is an elongated brilliant: it sparkles like a round and looks larger for its weight.' },
  { question: 'What is a radiant cut?', choices: ['A rectangle with cut corners and brilliant facets', 'A round step cut', 'A cabochon'], answer: 0,
    why: 'The radiant combines the outline of an emerald cut with brilliant faceting, for more sparkle.' },
  { question: 'What does an eternity band have?', choices: ['Stones all the way round', 'One stone', 'No stones'], answer: 0,
    why: 'An eternity band is set with stones all the way round; a half eternity has them across the top.' },
  { question: 'What is a signet ring?', choices: ['A ring with a flat face, often engraved', 'A ring with a halo', 'A ring made of glass'], answer: 0,
    why: 'Signet rings have a flat face that once carried a seal, pressed into wax; today it often carries initials or a crest.' },
  { question: 'What is a comfort-fit band?', choices: ['A band rounded on the inside', 'A band that stretches', 'A band without metal'], answer: 0,
    why: 'A comfort-fit band is gently domed inside, so it slides over the knuckle and sits softly on the finger.' },
  { question: 'Why is 18k gold used rather than pure gold for rings?', choices: ['Pure gold is too soft for daily wear', 'Pure gold is not yellow', 'Pure gold rusts'], answer: 0,
    why: 'Pure gold bends and scratches easily; alloying it makes it stronger while keeping its colour.' },
  { question: 'Does gold rust or tarnish?', choices: ['Pure gold does not', 'Yes, quickly', 'Only in the sun'], answer: 0,
    why: 'Gold does not rust or tarnish; lower-karat alloys can dull slightly, from the other metals in them.' },
  { question: 'Why does silver darken over time?', choices: ['It reacts with sulphur in the air', 'It loses its plating', 'It absorbs light'], answer: 0,
    why: 'Silver tarnishes as it reacts with sulphur compounds in the air; a polishing cloth brings it back.' },
  { question: 'What is a hallmark?', choices: ['A stamp showing a metal\'s purity', 'A type of setting', 'A diamond grade'], answer: 0,
    why: 'A hallmark is stamped into precious metal to show its purity, such as 750 for 18k gold or 925 for silver.' },
  { question: 'What does 750 stamped inside a ring mean?', choices: ['18k gold: 75% pure', '750 grams', 'Silver'], answer: 0,
    why: '750 means 750 parts in 1000 are gold: 18k.' },
  { question: 'What is a grading report (certificate) for a diamond?', choices: ['A lab\'s record of its four Cs and measurements', 'A receipt', 'An insurance policy'], answer: 0,
    why: 'A grading report from a lab such as GIA records the stone\'s cut, colour, clarity, carat and measurements.' },
  { question: 'What is a loupe?', choices: ['A small magnifying glass used by jewellers', 'A ring size tool', 'A polishing cloth'], answer: 0,
    why: 'A loupe magnifies, usually 10×, the standard for grading clarity.' },
  { question: 'What is a ring mandrel?', choices: ['A tapered rod for sizing and shaping rings', 'A diamond cut', 'A type of clasp'], answer: 0,
    why: 'A mandrel is a marked, tapered rod used to measure and round out rings.' },
  { question: 'What is a lobster clasp?', choices: ['A spring clasp with a hooked lever', 'A pearl', 'A ring setting'], answer: 0,
    why: 'A lobster clasp opens with a small lever, named for its claw-like shape; it is one of the most secure.' },
  { question: 'What is a tennis bracelet?', choices: ['A flexible line of evenly set stones', 'A rubber band', 'A chunky chain without stones'], answer: 0,
    why: 'A tennis bracelet is a supple line of matched stones; it was named after a player lost one during a match in 1978.' },
  { question: 'Which necklace length sits close at the base of the neck?', choices: ['Collar (about 35 to 38 cm)', 'Opera (about 70 cm)', 'Rope (over 80 cm)'], answer: 0,
    why: 'A collar or choker sits close at the base of the neck; princess, matinee, opera and rope lengths fall lower.' },
  { question: 'What is a pendant?', choices: ['An ornament that hangs from a chain', 'A ring', 'A clasp'], answer: 0,
    why: 'A pendant hangs from a chain or cord, often holding a single stone.' },
  { question: 'What is the difference between studs and drops?', choices: ['Studs sit on the lobe; drops hang below it', 'Studs are larger', 'Drops have no stones'], answer: 0,
    why: 'Studs sit flat on the earlobe; drops (and dangles) hang below it and move.' },
  { question: 'What does "conflict-free" mean for a diamond?', choices: ['It did not finance armed conflict', 'It has no inclusions', 'It is lab-grown'], answer: 0,
    why: 'Conflict-free diamonds are traded under controls such as the Kimberley Process, so they do not fund wars.' },
  { question: 'Which is the largest rough diamond ever found?', choices: ['The Cullinan', 'The Hope', 'The Koh-i-Noor'], answer: 0,
    why: 'The Cullinan, found in South Africa in 1905, weighed about 3,106 carats rough; its largest cut stones are in the British Crown Jewels.' },
  { question: 'In which country was the 1,758-carat Sewelô diamond found in 2019?', choices: ['Botswana', 'Russia', 'Australia'], answer: 0,
    why: 'Sewelô, meaning "rare find" in Setswana, was found at the Karowe mine in Botswana in 2019.' },
  { question: 'What does a diamond\'s inclusion look like?', choices: ['A tiny crystal, feather or cloud inside', 'A scratch on the metal', 'A colour change'], answer: 0,
    why: 'Inclusions are tiny crystals, feathers (small fractures) or clouds trapped inside as the stone grew.' },
  { question: 'Are most coloured gemstones treated?', choices: ['Many are, often with heat, and it should be disclosed', 'Never', 'Only fake ones'], answer: 0,
    why: 'Heating is common and accepted for sapphire, ruby and others; reputable sellers disclose any treatment.' },
  { question: 'How is a cultured pearl made?', choices: ['A person places a nucleus in a mollusc, which covers it in nacre', 'It is moulded from glass', 'It is cut from shell'], answer: 0,
    why: 'Cultured pearls are real pearls: the farmer starts them, the mollusc grows them.' },
  { question: 'What do you look for in a pearl\'s lustre?', choices: ['A sharp, bright reflection on its surface', 'Its weight', 'Its smell'], answer: 0,
    why: 'Lustre is the glow and sharpness of reflection on the nacre; it is the most important quality of a pearl.' },
  { question: 'What is a "fancy colour" diamond?', choices: ['A diamond with strong natural colour, such as pink or blue', 'A painted diamond', 'A diamond in a fancy setting'], answer: 0,
    why: 'Fancy colour diamonds have intense natural colour beyond the D-to-Z range; the rarest are red, blue and pink.' },
  { question: 'What gives blue diamonds their colour?', choices: ['Traces of boron', 'Copper', 'Water'], answer: 0,
    why: 'A trace of boron in the crystal turns a diamond blue, as in the Hope diamond.' },
  { question: 'What gives emerald its green?', choices: ['Chromium and vanadium', 'Copper', 'Chlorophyll'], answer: 0,
    why: 'Traces of chromium and vanadium in beryl make emerald green.' },
  { question: 'What gives ruby its red?', choices: ['Chromium', 'Iron alone', 'Gold'], answer: 0,
    why: 'Chromium in corundum makes it red; the same element helps ruby glow under ultraviolet light.' },
  { question: 'Which is the national precious stone story of Botswana built on?', choices: ['Diamonds', 'Opals', 'Pearls'], answer: 0,
    why: 'Since Orapa opened in 1971, diamonds have been central to Botswana\'s economy and growth.' },
];

// ---------------------------------------------------------------------------------------------------------------
// Questions built from the stone facts
type Stone = { name: string; mohs: [number, number]; family: string; foundIn: string[]; about: string; care?: string };
const nameOf = (id: string) => { const w = id.replace(/^stone-/, '').split('-'); return [w[0][0].toUpperCase() + w[0].slice(1), ...w.slice(1)].join(' '); };
const STONES: Stone[] = [
  ...Object.entries(GEMSTONE_FACTS).map(([id, f]) => ({ name: nameOf(id), mohs: f.mohs, family: f.family, foundIn: f.foundIn, about: f.about, care: f.care })),
];
// diamond and moissanite are on the page in words, not in the fact list
const HARDNESS: { name: string; mohs: [number, number] }[] = [...STONES, { name: 'Diamond', mohs: [10, 10] }, { name: 'Moissanite', mohs: [9.25, 9.25] }];
const range = ([a, b]: [number, number]) => a === b ? `${a}` : `${a} to ${b}`;
const country = (c: string) => c.replace(/\s*\(.*\)\s*/, '').trim();

function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffled<T>(list: T[], r: () => number): T[] { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** A question with its right answer and wrong ones, the order of the choices mixed. */
function ask(kind: QuizKind, question: string, right: string, wrong: string[], why: string, r: () => number, keep = false): QuizQuestion {
  const choices = keep ? [right, ...wrong] : shuffled([right, ...wrong], r);
  return { kind, question, choices, answer: choices.indexOf(right), why };
}

function built(): QuizQuestion[] {
  const r = rng(2112), out: QuizQuestion[] = [];
  const pick = <T,>(list: T[], n: number) => shuffled(list, r).slice(0, n);

  // hardness: pairs that do not overlap on the Mohs scale
  for (const a of HARDNESS) for (const b of HARDNESS) {
    if (!(a.mohs[1] < b.mohs[0])) continue;   // a is softer than b
    const why = `On the Mohs scale ${b.name.toLowerCase()} is ${range(b.mohs)} and ${a.name.toLowerCase()} ${range(a.mohs)}.`;
    out.push(ask('harder', `Which is harder: ${a.name.toLowerCase()} or ${b.name.toLowerCase()}?`, b.name, [a.name], why, r));
    if (r() < 0.5) out.push({ kind: 'scratch', question: `Can ${b.name.toLowerCase()} scratch ${a.name.toLowerCase()}?`, choices: ['Yes', 'No'], answer: 0,
      why: `Yes: a harder stone scratches a softer one. ${why}` });
    else out.push({ kind: 'scratch', question: `Can ${a.name.toLowerCase()} scratch ${b.name.toLowerCase()}?`, choices: ['Yes', 'No'], answer: 1,
      why: `No: only a harder stone scratches a softer one. ${why}` });
  }
  // the Mohs number itself
  for (const s of HARDNESS) {
    const others = [...new Set(HARDNESS.filter(o => o.mohs[1] < s.mohs[0] - 0.4 || o.mohs[0] > s.mohs[1] + 0.4).map(o => range(o.mohs)))];
    out.push(ask('mohs', `How hard is ${s.name.toLowerCase()} on the Mohs scale (1 to 10)?`, range(s.mohs), pick(others, 3),
      `${s.name} is ${range(s.mohs)} on the Mohs scale, where talc is 1 and diamond 10.`, r));
  }
  // families
  const families = [...new Set(STONES.map(s => s.family))];
  for (const s of STONES) {
    out.push(ask('family', `What is ${s.name.toLowerCase()}?`, s.family, pick(families.filter(f => f !== s.family), 3),
      `${s.name}: ${s.family.toLowerCase()}. ${s.about}`, r));
  }
  for (const f of families) {
    const members = STONES.filter(s => s.family === f); if (members.length < 2) continue;
    const all = `${members.map(x => x.name).join(', ').replace(/, ([^,]*)$/, ' and $1')} are all ${f.toLowerCase()}.`;
    for (const m of members) {
      const wrong = pick(STONES.filter(s => s.family !== f), 3).map(s => s.name);
      out.push(ask('family', `Which of these is a ${f.toLowerCase()}?`, m.name, wrong, all, r));
    }
    if (members.length >= 3) for (const odd of pick(STONES.filter(s => s.family !== f), 6)) {
      out.push(ask('family', `Which of these is NOT a ${f.toLowerCase()}?`, odd.name, pick(members, 3).map(s => s.name),
        `${odd.name} is ${odd.family.toLowerCase()}; ${all.charAt(0).toLowerCase() + all.slice(1)}`, r));
    }
  }
  // leading sources (as the Gemstones page lists them). A wrong answer is only ever a distinctive source of other
  // stones, never one of the great gem countries, which may well produce this stone too even if the page does not say so.
  const BIG = new Set(['Brazil', 'Madagascar', 'Sri Lanka', 'Tanzania', 'Myanmar', 'Mozambique', 'Nigeria', 'Afghanistan', 'Pakistan',
    'India', 'Kenya', 'Zambia', 'Thailand', 'Vietnam', 'USA', 'Australia', 'Russia', 'China', 'Namibia', 'Ethiopia', 'Cambodia',
    'Zimbabwe', 'South Africa']);
  const everywhere = [...new Set(STONES.flatMap(s => s.foundIn.map(country)))].filter(c => !BIG.has(c) && !/,| and /.test(c));   // one place each
  for (const s of STONES) {
    if (s.foundIn.length < 2) continue;   // the single-source stones have their own written questions
    const own = new Set(s.foundIn.map(country));
    for (const c of s.foundIn.map(country)) {
      const wrong = pick(everywhere.filter(x => !own.has(x)), 3);
      if (wrong.length < 3) continue;
      out.push(ask('source', `Which of these is a leading source of ${s.name.toLowerCase()}?`, c, wrong,
        `${s.name} comes mainly from ${s.foundIn.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`, r));
    }
  }
  // which stone comes mainly from a country (a wrong answer never lists that country)
  for (const s of STONES) for (const c of s.foundIn.map(country)) {
    if (BIG.has(c) || /,| and /.test(c)) continue;   // only for a country's signature stones: Colombia's emerald, Uruguay's amethyst
    const wrong = pick(STONES.filter(o => o !== s && !o.foundIn.map(country).includes(c)), 3);
    if (wrong.length < 3) continue;
    out.push(ask('source', `Which of these stones comes mainly from ${c}?`, s.name, wrong.map(o => o.name),
      `${s.name} comes mainly from ${s.foundIn.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`, r));
  }
  // the house's birthstones (other lists name other stones for some months: those are never a wrong answer)
  const ALSO: Record<string, string[]> = { March: ['Bloodstone'], June: ['Pearl', 'Moonstone'], August: ['Spinel', 'Sardonyx'],
    October: ['Opal'], November: ['Topaz'], December: ['Turquoise', 'Zircon'] };
  const birth = BIRTHSTONES.map(b => b.stone);
  for (const b of BIRTHSTONES) {
    const wrong = pick(birth.filter(x => x !== b.stone && !(ALSO[b.month] ?? []).includes(x)), 3);
    out.push(ask('birthstone', `In the house's birthstone list, which stone is ${b.month}'s?`, b.stone, wrong, `${b.month}: ${b.stone.toLowerCase()}, ${b.note.toLowerCase()}.`, r));
    const months = pick(BIRTHSTONES.filter(x => x.stone !== b.stone).map(x => x.month), 3);
    out.push(ask('birthstone', `${b.stone} is the birthstone of which month?`, b.month, months, `${b.stone} is ${b.month}'s birthstone: ${b.note.toLowerCase()}.`, r, false));
  }
  // care: a stone that needs gentle wear, beside tough ones
  const tough = HARDNESS.filter(s => s.mohs[0] >= 7.5 && !STONES.find(x => x.name === s.name)?.care).map(s => s.name);
  for (const s of STONES.filter(s => s.care)) for (let i = 0; i < 5; i++) {
    out.push(ask('care', 'Which of these needs the most care when worn?', s.name, pick(tough, 2), `${s.name}: ${s.care}`, r));
  }
  // which stone is this? (the page's own description, with the stone's name taken out)
  for (const s of STONES) {
    const clue = s.about.replace(new RegExp(s.name, 'gi'), 'this stone');
    const wrong = STONES.filter(o => o !== s && !new RegExp(`\\b${o.name}\\b`, 'i').test(clue) && !new RegExp(`\\b${o.family}\\b`, 'i').test(clue));
    if (wrong.length < 3) continue;
    for (let i = 0; i < 2; i++) out.push(ask('which', `Which stone is this? "${clue}"`, s.name, pick(wrong, 3).map(o => o.name), `It is ${s.name.toLowerCase()}. ${s.about}`, r));
  }
  return out;
}

/** The whole bank: the written questions, then the built ones. */
export const QUIZ_BANK: QuizQuestion[] = (() => {
  const seen = new Set<string>();
  return [...WRITTEN.map(q => ({ ...q, kind: 'written' as const })), ...built()].filter(q => { const k = q.question + '|' + [...q.choices].sort().join('|'); return !seen.has(k) && !!seen.add(k); });
})();

/** The bank in its fixed shuffled order, each kind spread evenly through it, so a day's five are of mixed kinds. */
const ORDER: number[] = (() => {
  const r = rng(1221), byKind = new Map<QuizKind, number[]>();
  for (const i of shuffled(QUIZ_BANK.map((_, i) => i), r)) { const k = QUIZ_BANK[i].kind ?? 'written'; byKind.set(k, [...(byKind.get(k) ?? []), i]); }
  const placed: [number, number][] = [];
  for (const list of byKind.values()) list.forEach((i, j) => placed.push([(j + 0.25 + r() * 0.5) / list.length, i]));
  return placed.sort((a, b) => a[0] - b[0]).map(([, i]) => i);
})();

export const PER_DAY = 5;
/** The customer's own calendar day, counted from 21 Dec 2026, the day the five-a-day quiz began. */
export function quizDay(date = new Date()): number {
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((local - Date.UTC(2026, 11, 21)) / 86400000);
}
/** Today's five: the same for everyone on the same day; all of the bank is asked before any question returns. */
export function questionsForDay(day = quizDay()): QuizQuestion[] {
  const rounds = Math.floor(ORDER.length / PER_DAY), start = (((day % rounds) + rounds) % rounds) * PER_DAY;
  return ORDER.slice(start, start + PER_DAY).map(i => QUIZ_BANK[i]);
}

/** The questions as first shown (kept for older callers): today's five. */
export const QUIZ: QuizQuestion[] = questionsForDay(0);
/** Right answers out of the questions answered. */
export const quizScore = (answers: number[], questions: QuizQuestion[] = QUIZ) => answers.reduce((n, a, i) => n + (a === questions[i]?.answer ? 1 : 0), 0);

// ---------------------------------------------------------------------------------------------------------------
// A customer's day, kept on their device: today's answers (a reload keeps them) and how many days in a row.
const TODAY_KEY = 'ames-quiz-today', STREAK_KEY = 'ames-quiz-streak', CHANGED = 'ames:quiz-changed';
export type QuizToday = { day: number; answers: number[] };
export function readToday(day = quizDay()): QuizToday {
  try { const v = JSON.parse(localStorage.getItem(TODAY_KEY) ?? 'null'); if (v?.day === day && Array.isArray(v.answers)) return v; } catch {}
  return { day, answers: [] };
}
export function readStreak(day = quizDay()): number {
  try { const v = JSON.parse(localStorage.getItem(STREAK_KEY) ?? 'null'); if (v && (v.last === day || v.last === day - 1)) return Number(v.count) || 0; } catch {}
  return 0;
}
/** Saves today's answers; the fifth answer counts the day towards the streak. */
export function saveToday(answers: number[], day = quizDay()) {
  try {
    localStorage.setItem(TODAY_KEY, JSON.stringify({ day, answers }));
    if (answers.filter(a => a !== undefined).length === PER_DAY) {
      const v = JSON.parse(localStorage.getItem(STREAK_KEY) ?? 'null');
      if (v?.last !== day) localStorage.setItem(STREAK_KEY, JSON.stringify({ last: day, count: v?.last === day - 1 ? (Number(v.count) || 0) + 1 : 1 }));
    }
  } catch { /* storage refused: today only */ }
  window.dispatchEvent(new Event(CHANGED));
}
/** Today's five are still waiting (the Gemstones tab shows a dot). */
export const quizWaiting = () => readToday().answers.filter(a => a !== undefined).length < PER_DAY;
export function subscribeQuiz(notify: () => void) {
  const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === TODAY_KEY) notify(); };
  window.addEventListener(CHANGED, notify); window.addEventListener('storage', onStorage);
  const t = setInterval(notify, 60_000);   // a new day while the page is open
  return () => { window.removeEventListener(CHANGED, notify); window.removeEventListener('storage', onStorage); clearInterval(t); };
}
