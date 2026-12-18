// Groups: the daily puzzles, written by hand. Each is four groups of four, easiest first.
// A group is 'NAME|WORD WORD WORD WORD'. Every word is in exactly one group, and each puzzle has only one
// way to split its sixteen words, even where a word looks as if it belongs somewhere else.
// Puzzle 1 is the day Groups launched (START); after the last one the list starts again from the top.
// Add new puzzles to the end.
const GroupsPuzzles = (() => {
  const START = 351;   // 18 December 2026
  const LIST = [
    ['Weather|SQUALL DRIZZLE GALE HAIL', 'Birds|ROBIN CROW SWIFT WREN', 'Chess pieces|KNIGHT BISHOP ROOK PAWN', '___fish|SWORD STAR CAT JELLY'],
    ['Pasta|PENNE FUSILLI RIGATONI ORZO', 'Card games|SNAP BRIDGE POKER RUMMY', 'Things with keys|PIANO MAP LOCK FLUTE', '___ball|FOOT BASKET NET SNOW'],
    ['Fruit|MANGO PLUM KIWI FIG', 'Dances|SALSA TANGO WALTZ JIVE', 'Colours|AMBER CORAL TEAL IVORY', 'NATO alphabet|OSCAR HOTEL VICTOR JULIET'],
    ['Kitchen utensils|WHISK LADLE SPATULA TONGS', 'Blues|NAVY AZURE COBALT INDIGO', 'Cricket|WICKET OVER CREASE STUMP', 'Hidden animals|BEARD SCOWL PLANT CRATE'],
    ['Trees|OAK ASH ELM BIRCH', 'Instruments|OBOE HARP CELLO TUBA', 'Parts of the hand|PALM THUMB KNUCKLE WRIST', '___stone|KEY MILE LIME BRIM'],
    ['Vegetables|LEEK CARROT PARSNIP SWEDE', 'Toolbox|HAMMER SPANNER CHISEL PLIERS', 'Nationalities|DANE FINN POLE SCOT', 'Sound like letters|SEA TEA EYE PEA'],
    ['Dog breeds|BOXER POODLE BEAGLE PUG', 'Shoes|SANDAL LOAFER CLOG BROGUE', '___cake|CUP PAN CHEESE FISH', 'Grand ___|PIANO PRIX CANYON SLAM'],
    ['Gemstones|RUBY OPAL PEARL JADE', 'Flowers|TULIP POPPY LILY DAISY', 'Parts of the eye|IRIS PUPIL LENS RETINA', '___board|KEY SKATE CHALK SURF'],
    ['Capital cities|PARIS ROME OSLO LIMA', 'Greek letters|ALPHA DELTA SIGMA OMEGA', 'Beans|KIDNEY BROAD BUTTER RUNNER', 'Hidden body parts|CHIPS SHINY SPEAR CHEEKY'],
    ['Breakfast|CEREAL PORRIDGE KIPPER MUESLI', 'Herbs|BASIL THYME DILL CHIVE', 'Greens|OLIVE MINT SAGE FERN', 'Raise a ___|TOAST FLAG ALARM EYEBROW'],
    ['Playing cards|KING QUEEN JACK ACE', 'Bags|TOTE SATCHEL HOLDALL POUCH', 'Car parts|CLUTCH BONNET BOOT EXHAUST', '___dom|FREE BORE STAR WIS'],
    ['Sea creatures|CRAB SQUID OCTOPUS LOBSTER', 'Star signs|LEO ARIES LIBRA VIRGO', 'Units|METRE LITRE OUNCE GRAM', '___glass|HOUR WINE SPY STAINED'],
    ['Racket sports|TENNIS SQUASH BADMINTON PADEL', 'Vegetables|MARROW PUMPKIN COURGETTE CUCUMBER', 'Bones|FEMUR RIB SKULL PELVIS', 'Squeeze|CRAM PRESS PINCH JAM'],
    ['Toys|YO-YO DOLL TEDDY KITE', 'Birds of prey|HAWK EAGLE FALCON OSPREY', 'In the sky|CLOUD RAINBOW MOON COMET', '___fly|DRAGON BUTTER FIRE HOUSE'],
    ['Hats|BERET FEDORA BOWLER TRILBY', 'Cheese|BRIE CHEDDAR FETA STILTON', 'Cricket roles|BATTER KEEPER FIELDER UMPIRE', 'Hidden numbers|OFTEN CANINE WEIGHT STONE'],
    ['Coffee|LATTE MOCHA ESPRESSO CORTADO', 'Furniture|SOFA DESK WARDROBE STOOL', 'Have a bridge|NOSE VIOLIN SHIP GLASSES', '___pot|TEA JACK HOT CRACK'],
    ['Planets|MERCURY VENUS SATURN URANUS', 'Elements|IRON NEON ZINC TIN', 'Football positions|STRIKER WINGER KEEPER SWEEPER', '___fall|WATER RAIN LAND PIT'],
    ['Spices|CUMIN PAPRIKA CLOVE GINGER', 'Hair colours|BLONDE AUBURN BRUNETTE RAVEN', 'Football moves|TACKLE VOLLEY HEADER NUTMEG', 'Have tails|COMET KITE COAT COIN'],
    ['Islands|MALTA CUBA CRETE BALI', 'Composers|BACH HANDEL MOZART ELGAR', 'Have handles|MUG KETTLE BUCKET SUITCASE', 'Door___|BELL STEP MAT WAY'],
    ['Breads|BAGEL BRIOCHE NAAN PITTA', 'Insects|BEETLE WASP ANT MOTH', 'Snooker balls|RED YELLOW GREEN PINK', 'Country minus its last letter|CHIN MALT CUB PER'],
    ['Cocktails|MOJITO NEGRONI DAIQUIRI MARTINI', 'Fish|COD HADDOCK PLAICE MACKEREL', 'Garden tools|RAKE HOE TROWEL SHEARS', 'Palindromes|LEVEL RADAR CIVIC KAYAK'],
    ['Instruments|TRUMPET VIOLIN CLARINET DRUM', 'Musical terms|FORTE PIANO LEGATO TEMPO', 'Sewing|THREAD THIMBLE BOBBIN NEEDLE', '___point|GUN VIEW BALL MATCH'],
    ['Rodents|HAMSTER GERBIL SQUIRREL BEAVER', 'Lizards|GECKO IGUANA CHAMELEON SKINK', 'Computer|MOUSE MONITOR KEYBOARD PRINTER', '___cap|ICE NIGHT KNEE MAD'],
    ['Desserts|TRIFLE PAVLOVA SUNDAE ECLAIR', 'Ships|FERRY YACHT TANKER LINER', 'Ballet|PLIE PIROUETTE JETE ARABESQUE', 'Collapse|CRUMBLE BUCKLE CAVE FOLD'],
    ['Rivers|THAMES SEVERN TRENT TYNE', 'Metals|COPPER NICKEL COBALT TITANIUM', 'Boxing weights|FLY FEATHER BANTAM MIDDLE', 'Silver ___|SPOON FOX LINING SCREEN'],
    ['Music|JAZZ FOLK SOUL PUNK', 'Fabrics|SILK DENIM TWEED VELVET', 'Shoe parts|HEEL LACE TONGUE EYELET', '___mate|CHECK PLAY ROOM CLASS'],
    ['Christmas|TINSEL CRACKER STOCKING BAUBLE', 'Spirits|GIN RUM VODKA BRANDY', 'Biscuits|DIGESTIVE BOURBON WAFER MACAROON', 'Have shells|EGG TORTOISE NUT TACO'],
    ['Clouds|CIRRUS CUMULUS STRATUS NIMBUS', 'Board games|CHESS DRAUGHTS LUDO GO', 'Parts of a tree|BARK BRANCH TRUNK LEAF', 'Square ___|ROOT MEAL DANCE MILE'],
    ['Cuts of beef|SIRLOIN RUMP BRISKET FILLET', 'Big cats|LION TIGER JAGUAR LEOPARD', 'Knots|REEF BOWLINE HITCH GRANNY', 'Stage ___|FRIGHT COACH DOOR NAME'],
    ['African countries|KENYA CHAD GHANA MALI', 'Write with|QUILL BIRO CRAYON PENCIL', 'Reds|SCARLET CRIMSON RUBY CHERRY', 'Things you cast|SPELL VOTE SHADOW NET'],
    ['Root vegetables|TURNIP BEETROOT RADISH YAM', 'Snakes|ADDER PYTHON VIPER MAMBA', 'Yoga poses|LOTUS COBRA TREE WARRIOR', 'Water___|MELON PROOF MARK COLOUR'],
    ['Jewellery|BANGLE BROOCH PENDANT LOCKET', 'Kitchen appliances|TOASTER KETTLE BLENDER FRIDGE', 'Rivers have them|WEIR BANK MOUTH SOURCE', 'Hidden fruit|SPEAR GRAPPLE FIGHT SLIME'],
    ['Nuts|ALMOND CASHEW PECAN WALNUT', 'Woods|OAK BEECH TEAK MAHOGANY', 'Have needles|COMPASS SYRINGE CACTUS HAYSTACK', '___bread|SHORT GINGER CORN FLAT'],
    ['Time|SECOND MINUTE HOUR DECADE', 'Tiny|WEE MINI PETITE TEENY', 'Notes|QUAVER MINIM CROTCHET BREVE', 'Shake|TREMBLE SHIVER QUIVER WOBBLE'],
    ['Mountain ranges|ALPS ANDES ROCKIES URALS', 'Sweets|TOFFEE FUDGE NOUGAT LIQUORICE', 'On a bed|SHEET PILLOW DUVET MATTRESS', 'Avoid|DODGE DUCK SKIRT SHIRK'],
    ['Pirates|PARROT PLANK TREASURE CUTLASS', 'Sauces|PESTO SALSA GRAVY AIOLI', 'Copy|ECHO MIMIC APE MIRROR', '___ship|FRIEND HARD WAR LEADER'],
    ['Water|LAKE POND LAGOON ESTUARY', 'Castle|MOAT KEEP TOWER TURRET', 'Retain|HOLD SAVE STORE RESERVE', 'Ice ___|AGE CREAM BERG CUBE'],
    ['Cat breeds|SIAMESE PERSIAN BENGAL SPHYNX', 'Languages|GERMAN HINDI WELSH DUTCH', 'Golf|BIRDIE BOGEY PAR CADDIE', 'French ___|KISS HORN TOAST FRIES'],
    ['Rainwear|UMBRELLA WELLIES PONCHO MAC', 'Shapes|HEXAGON PRISM CONE SPHERE', 'Ice cream|SCOOP WAFER FLAKE SPRINKLES', 'Things you blow|BUBBLE KISS FUSE WHISTLE'],
    ['Mexican food|TACO BURRITO NACHO FAJITA', 'Dog commands|SIT STAY HEEL FETCH', 'Shoe parts|SOLE LACE TONGUE INSOLE', 'Have teeth|COMB SAW ZIP GEAR'],
  ].map(p => p.map(g => { const [name, words] = g.split('|'); return { name, words: words.split(' ') }; }));

  function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(a, rnd) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const number = day => day - START + 1;
  const pick = k => LIST[((k % LIST.length) + LIST.length) % LIST.length];
  // the day's puzzle, its sixteen words in a fixed order for everyone
  function daily(day) { const k = day - START; return { k, groups: pick(k), order: shuffle(pick(k).flatMap(g => g.words), mulberry32(day * 7919 + 3)) }; }
  function practice(seed, avoid) { let k = seed % LIST.length; if (k === avoid % LIST.length) k = (k + 1) % LIST.length; return { k, groups: LIST[k], order: shuffle(LIST[k].flatMap(g => g.words), mulberry32(seed)) }; }
  return { START, LIST, number, daily, practice, shuffle, mulberry32 };
})();
if (typeof module !== 'undefined') module.exports = GroupsPuzzles;
