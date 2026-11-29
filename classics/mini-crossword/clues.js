// ─────────────────────────────────────────────────────────────
//  MINI CROSSWORD — our own words and clues, written for TC Arcade (never copied). One clue per word;
//  the bank grows over time. A line is "WORD Clue". check.mjs: A–Z, 3–5 letters, no repeats, a clue
//  that doesn't give the word away.
// ─────────────────────────────────────────────────────────────
const RAW = `
ACE Card that can count high or low
ACT Part of a play
ADD Put two and two together
AGE Number on a birthday cake
AGO In the past
AID Help in a crisis
AIM Point at the target
AIR What fills a balloon
ALE Pub drink
ALL Every single one
ANT Tiny worker in a colony
APE Gorilla or chimp
ARC Curve of a rainbow
ARK Noah's boat
ARM Limb with an elbow
ART Painting or sculpture
ASH What's left after a fire
ASK Put a question
ATE Had dinner
AWE Wide-eyed wonder
AXE Woodcutter's tool
BAD Not good
BAG Shopping carrier
BAN Forbid
BAR Chocolate shape
BAT Cricket or baseball club
BAY Curve in the coast
BED Place to sleep
BEE Honey maker
BET Wager
BID Offer at an auction
BIG Large
BIN Rubbish container
BIT Small piece
BOW Ribbon knot
BOX Cardboard container
BOY Young lad
BUD Flower before it opens
BUG Small creepy-crawly
BUN Sweet bread roll
BUS Double-decker, perhaps
BUY Purchase
CAB Taxi
CAN Tin of beans
CAP Peaked hat
CAR Vehicle with four wheels
CAT Pet that purrs
COD Fish in a chip shop
COT Baby's bed
COW Animal that moos
CRY Shed tears
CUB Young bear
CUP Mug's smaller cousin
CUT Snip with scissors
DAM River barrier
DAY Twenty-four hours
DEN Fox's home
DEW Morning droplets on grass
DIG Use a spade
DIM Not bright
DIP Quick swim
DOE Female deer
DOG Pet that barks
DOT Full stop
DRY Not wet
DUE Owed
EAR Hearing organ
EAT Have a meal
EBB Go out, like the tide
EEL Snake-like fish
EGG Breakfast you might boil
ELF Santa's helper
ELK Large deer
ELM Shady tree
EMU Big bird that can't fly
END Finish
ERA Long period of time
EVE Night before
EWE Female sheep
EYE Organ of sight
FAN Supporter
FAR A long way off
FEE Charge for a service
FEW Not many
FIG Fruit in a famous roll
FIN Shark's back part
FIR Evergreen tree
FIT In good shape
FIX Repair
FLU Bad winter bug
FLY Travel by plane
FOG Thick mist
FOX Sly animal with a bushy tail
FRY Cook in a pan
FUN Enjoyment
FUR Animal's coat
GAP Space between
GAS Cooker fuel
GEL Hair product
GEM Precious stone
GET Receive
GNU Wildebeest
GUM Chewy sweet
HAM Pink meat
HAT Head covering
HAY Dried grass for horses
HEN Egg layer
HIP Joint below the waist
HIT Strike
HOE Garden weeding tool
HOP Jump on one leg
HOT Very warm
HUB Wheel centre
HUE Shade of colour
HUG Warm embrace
HUT Simple shelter
ICE Frozen water
ICY Slippery in winter
INK Pen filler
INN Country hotel
IVY Climbing plant
JAM Spread on toast
JAR Glass pot
JAW Chin's bone
JET Fast plane
JOG Slow run
JOY Great happiness
KEG Small barrel
KEY Opens a lock
KID Child
KIT Football strip
LAB Science room
LAD Young fellow
LAP Once round the track
LAW Rule of the land
LAY Put down gently
LEG Limb with a knee
LET Allow
LID Top of a pot
LIE Untruth
LIP Edge of the mouth
LOG Piece of firewood
LOT Large amount
LOW Not high
MAD Very angry
MAP Guide to the roads
MAT Rug by the door
MIX Stir together
MOP Floor cleaner
MUD Wet soil
MUG Big cup
NAP Short sleep
NET Goal's back
NEW Just made
NIB Point of a pen
NOD Yes, without words
NUT Acorn, for one
OAK Tree from an acorn
OAR Rowing paddle
OAT Porridge grain
ODD Strange
ODE Poem of praise
OIL Olive product
OLD Not young
ONE Single
ORB Sphere
ORE Rock with metal in it
OWE Be in debt
OWL Night bird that hoots
OWN Possess
PAD Notebook
PAN Frying vessel
PAW Cat's foot
PEA Small green vegetable
PEG Clothes line clip
PEN Writing tool
PET Animal companion
PIE Pastry dish
PIG Farm animal that oinks
PIN Small sharp fastener
POD Pea holder
POT Cooking container
PUP Young dog
RAG Old cloth
RAM Male sheep
RAT Rodent bigger than a mouse
RAW Uncooked
RAY Beam of light
RED Colour of a ripe tomato
RIB Bone in the chest
RIM Edge of a cup
ROD Fishing pole
ROE Fish eggs
ROW Line of seats
RUB Massage
RUG Small carpet
RUN Move fast on foot
RYE Grain for dark bread
SAD Unhappy
SAP Tree's juice
SAW Toothed cutting tool
SEA Salty water
SEW Stitch
SHY Timid
SIP Small drink
SIT Take a seat
SKI Glide down a slope
SKY Where clouds float
SLY Cunning
SOB Cry noisily
SON Male child
SOW Plant seeds
SPA Place for a relaxing soak
SPY Secret agent
SUM Total
SUN Star at the centre
TAB Bill at a bar
TAG Price label
TAN Colour after sunbathing
TAP Where water comes out
TAR Road surface
TEA Brew in a pot
TEN Number of fingers
TIE Neckwear
TIN Can
TIP Pointed end
TOE Foot digit
TON Very heavy weight
TOP Spinning toy
TOY Plaything
TRY Have a go
TUB Bath
TUG Pull hard
TWO Pair
URN Large vase
USE Put to work
VAN Delivery vehicle
VAT Big tank
VET Animal doctor
WAX Candle material
WAY Route
WEB Spider's home
WET Soaked
WIG Fake hair
WIN Come first
WIT Clever humour
WOK Stir-fry pan
YAK Long-haired ox
YAM Sweet potato's cousin
YES Opposite of no
YET Still
YEW Tree in a churchyard
ZAP Hit with a ray
ZIP Jacket fastener
ZOO Animal park
ABLE Capable
ACHE Dull pain
ACRE Area of land
AIDE Assistant
AJAR Slightly open
ALSO Too
AMID In the middle of
ANTS Picnic pests
APEX Highest point
ARCH Curved doorway
AREA Space
ARMS Limbs
ARMY Soldiers
ARTS Painting and music
ATOM Tiny particle
AUNT Parent's sister
AWAY Not at home
BAKE Make bread
BALL Round toy
BAND Group of musicians
BANK Riverside
BARN Farm building
BASE Bottom
BATH Tub for washing
BEAD Small ball on a necklace
BEAK Bird's bill
BEAM Wooden support
BEAN Baked breakfast item
BEAR Grizzly
BEAT Rhythm
BEEF Roast meat
BELL It rings
BELT Strap round the waist
BEND Curve in the road
BEST Top
BIKE Pedal machine
BIRD Feathered flyer
BITE Use your teeth
BLUE Colour of the sky
BOAT Small vessel
BODY Torso
BOIL Heat to a bubble
BOLT Door lock
BONE Skeleton part
BOOK Novel
BOOT Wellington, perhaps
BORE Drill
BOWL Cereal dish
BULB Lamp's light
CAFE Coffee shop
CAKE Birthday treat
CALF Young cow
CALM Peaceful
CAMP Tents in a field
CANE Walking stick
CAPE Cloak
CARD Birthday greeting
CARE Look after
CART Wheeled wagon
CASE Suitcase
CAST Actors in a play
CAVE Bat's home
CELL Tiny unit of life
CHEF Cook in a restaurant
CHIN Below the mouth
CHIP Fried potato
CITY Big town
CLAP Applaud
CLAW Cat's nail
CLAY Potter's material
COAL Black fuel
COAT Warm outer garment
CODE Secret writing
COIN Money you can flip
COLD Chilly
COMB Hair tidier
CONE Ice cream holder
COOK Make dinner
COOL Chilly, or trendy
CORN Maize
COST Price
CRAB Sideways walker
CREW Ship's workers
CROW Black bird
CUBE Dice shape
CURE Remedy
DARE Challenge
DARK Without light
DART Board game missile
DATE Day on a calendar
DAWN Sunrise
DEAL Hand out cards
DEAR Much loved
DECK Ship's floor
DEER Stag or doe
DESK Office table
DIAL Clock face
DICE Cubes with spots
DIET Eating plan
DISH Plate
DIVE Plunge into water
DOOR Way in
DOVE Bird of peace
DOWN Not up
DRAW Make a picture
DRUM Instrument you beat
DUCK Pond bird
DUNE Sand hill
DUSK Twilight
DUST Fine dirt
EACH Every one
EARN Get paid
EARS Hearing pair
EASE Comfort
EAST Where the sun rises
EASY Simple
ECHO Sound that comes back
EDGE Rim
EVEN Flat, or divisible by two
EXIT Way out
FACE Front of the head
FACT Something true
FAIR Just
FALL Autumn, to some
FARM Home of cows and crops
FAST Quick
FEAR Fright
FEET Toes' home
FERN Leafy woodland plant
FILM Movie
FIND Discover
FIRE Flames
FISH Swimmer with gills
FLAG Banner
FLAT Apartment
FLEA Tiny jumping pest
FOAL Young horse
FOAM Bubbles on top
FOOD Something to eat
FOOT End of the leg
FORK Cutlery with prongs
FORT Stronghold
FROG Pond hopper
GALE Strong wind
GAME Something to play
GATE Garden entrance
GIFT Present
GLOW Soft light
GLUE Sticky stuff
GOAL Score in football
GOAT Farm animal with a beard
GOLD Precious yellow metal
GOLF Game with tees and greens
HAIL Icy rain
HALF Fifty per cent
HALL Big room
HAND Five fingers
HARE Fast cousin of the rabbit
HARP Instrument with many strings
HEAT Warmth
HERB Basil or thyme
HERO Brave one
HIKE Long walk
HILL Small mountain
HIVE Bee home
HOLE Gap you can dig
HOME Where the heart is
HOOD Top of a coat
HOOK Fishing barb
HOPE Wish
HORN Car's warning
HOSE Garden water pipe
HUNT Search
IDEA Bright thought
IRON Smooths clothes
ISLE Island
ITEM Thing on a list
JAZZ Music with improvising
JOKE Something funny
JUMP Leap
KALE Leafy green
KEEN Eager
KING Ruler with a crown
KITE Flies on a string
KNEE Middle of the leg
KNOT Tied loop
LACE Shoe string
LAKE Inland water
LAMB Young sheep
LAMP Desk light
LAND Ground
LANE Narrow road
LAVA Volcano's flow
LAWN Grass to mow
LEAF Tree's green part
LEEK Long vegetable
LIME Green citrus fruit
LINE Queue
LION King of the jungle
LOAF Bread shape
LOCK Key goes in it
LOFT Space under the roof
LOOP Circle
LOUD Noisy
LUCK Fortune
MAIL Post
MANE Lion's hair
MASK Disguise
MEAL Breakfast, lunch or dinner
MEAT Butcher's stock
MILD Gentle
MILK Cow's drink for us
MINT Fresh herb
MIST Light fog
MOLE Garden digger
MOON Night light in the sky
MOSS Soft green growth
MOTH Night flyer
NAIL Hammer's target
NAME What you're called
NEAR Close by
NECK Head's support
NEST Bird's home
NEWS Headlines
NOSE Smelling organ
NOTE Short letter
OARS Rowing pair
OBOE Woodwind instrument
OPEN Not shut
OVAL Egg shape
OVEN Kitchen roaster
PACE Speed
PAGE Book leaf
PAIR Two of a kind
PALM Hand's inside
PARK Green space in town
PART Piece
PATH Walkway
PEAK Mountain top
PEAR Fruit with a narrow top
PINE Evergreen tree
PINK Colour of candyfloss
PIPE Water carrier
PLAN Scheme
PLAY Have fun
PLUM Purple fruit
POEM Verse
POLE Long stick
POND Small lake
POOL Swimming spot
PORT Harbour
POST Mail
PUMA Mountain lion
RACE Contest of speed
RAFT Floating platform
RAIN Wet weather
RAKE Leaf gatherer
RARE Not often seen
REAR Back
REED Plant by the water
REST Relax
RICE Grain in a curry dish
RIDE Go by bike
RING Circle of gold
RISE Go up
ROAD Street
ROAR Lion's sound
ROBE Dressing gown
ROCK Stone
ROLE Part in a film
ROOF Top of a house
ROOM Space in a house
ROOT Underground plant part
ROPE Thick cord
ROSE Red flower
RUBY Red gem
RUST Iron's orange coat
SAFE Out of danger
SAIL Boat's canvas
SALT Sea seasoning
SAND Beach stuff
SEAL Flippered swimmer
SEAT Chair
SEED Start of a plant
SHED Garden building
SHIP Large boat
SHOE Footwear
SHOP Store
SIGN Notice
SILK Smooth fabric
SING Use your voice
SINK Basin
SKIN Body's covering
SLED Snow sledge
SLOW Not fast
SNOW White winter flakes
SOAP Bath bar
SOCK Foot warmer
SOFA Couch
SOIL Earth
SOUP Hot bowlful
SPOT Small mark
STAR Twinkler at night
STEM Flower stalk
STEP Stair
SWAN Graceful white bird
TAIL Dog's wagger
TALE Story
TAME Not wild
TEAM Side
TEAR Rip
TENT Camping shelter
TIDE Sea's rise and fall
TILE Floor square
TIME What a clock tells
TOAD Warty hopper
TOMB Grave
TOOL Hammer or saw
TOUR Trip round
TOWN Small city
TREE Oak or ash
TRIP Journey
TUBA Big brass instrument
TUNA Fish in a can
TUNE Melody
VASE Flower holder
VEST Sleeveless top
VIEW Scene
WAGE Pay
WALK Stroll
WALL Brick barrier
WAND Magician's stick
WARM Cosy
WASP Striped stinger
WAVE Ocean swell
WEED Unwanted plant
WELL Healthy
WEST Where the sun sets
WHIP Beat cream
WIND Breeze
WING Bird's flapper
WISH Hope
WOLF Pack hunter
WOOD Forest
WOOL Sheep's coat
WORD Something to spell
WORM Garden wriggler
YARD Three feet
YARN Knitting thread
YAWN Sign of tiredness
YEAR Twelve months
ZERO Nothing
ZONE Area
ACORN Seed of an oak
ACTOR Stage performer
ADORE Love dearly
AISLE Supermarket walkway
ALARM Clock that wakes you
ALERT Watchful
ALIEN Being from another planet
ALIVE Living
ANGEL Heavenly being
ANGER Rage
ANGLE Corner measure
ANKLE Joint above the foot
APPLE Fruit in a pie
APRON Cook's cover-up
ARENA Sports venue
ARROW Archer's shot
ASIDE To one side
ATTIC Room under the roof
AWAKE Not asleep
BACON Rasher
BADGE Pin-on emblem
BAGEL Ring-shaped bread
BAKER Bread maker
BASIN Sink
BEACH Seaside sand
BEARD Chin hair
BEAST Wild animal
BENCH Park seat
BERRY Small juicy fruit
BLAST Explosion
BLAZE Big fire
BLEND Mix
BLOOM Flower
BOARD Plank
BOOST Lift
BRAIN Thinker in your head
BRAVE Fearless
BREAD Loaf
BRICK Building block
BRIDE Woman at a wedding
BROOM Sweeping brush
BRUSH Painter's tool
CABIN Log home
CAMEL Desert animal with humps
CANAL Man-made waterway
CANOE Paddled boat
CARGO Ship's load
CAROL Christmas song
CHAIN Linked metal
CHAIR Seat with a back
CHALK Blackboard writer
CHARM Lucky trinket
CHART Graph
CHEST Treasure box
CHIEF Leader
CHILD Youngster
CLEAN Spotless
CLIFF Steep rock face
CLOCK Time teller
CLOUD Rain bringer
COAST Seaside
COCOA Hot chocolate
CORAL Reef builder
COUCH Sofa
CRANE Tall bird, or a building machine
CREAM Top of the milk
CRISP Packet snack
CROWN Royal headwear
CRUST Bread's outside
DAISY Small white flower
DANCE Waltz or jive
DELAY Hold-up
DEPTH How deep
DINER Small restaurant
DITCH Roadside trench
DONOR Giver
DOUGH Bread mix
DRAIN Plughole
DREAM Sleep story
DRESS Frock
DRINK Have a sip
DRIVE Steer a car
EAGLE Bird of prey
EARTH Our planet
EIGHT Number of legs on a spider
ELBOW Arm's bend
EMPTY With nothing in
ENJOY Like
ENTER Go in
EQUAL The same
ERASE Rub out
EVENT Happening
EXTRA More
FABLE Moral tale
FAIRY Tiny winged sprite
FEAST Big meal
FENCE Garden border
FERRY Boat across water
FIELD Meadow
FLAME Candle's light
FLASH Quick light
FLOAT Stay on the water
FLOOR Ground of a room
FLOUR Ground wheat for baking
FLUTE Woodwind you hold sideways
FOCUS Concentrate
FORGE Smith's workshop
FROST Icy coating
FRUIT Apple or orange
GHOST Spooky spirit
GIANT Huge
GLASS Window material
GLOBE Spinning world map
GLOVE Hand warmer
GOOSE Honking bird
GRAIN Wheat or barley
GRAPE Vine fruit
GRASS Lawn
GREEN Colour of grass
GUARD Protect
GUEST Visitor
HABIT Routine
HAPPY Cheerful
HEART Love symbol
HEAVY Weighty
HEDGE Garden wall of leaves
HONEY Bees' gold
HORSE Pony's bigger relative
HOTEL Place to stay
HOUSE Home
IGLOO Snow house
IMAGE Picture
IVORY Creamy white
JELLY Wobbly dessert
JEWEL Gem
JUICE Orange drink
KAYAK Paddled canoe
KNIFE Cutlery for cutting
LADLE Soup spoon
LASER Beam of light
LAYER Coat of paint
LEMON Sour fruit
LEVEL Flat
LIGHT Not heavy
LINEN Cloth for sheets
LLAMA Woolly animal of the Andes
LOCAL Nearby
LUNAR Of the moon
LUNCH Midday meal
MAGIC Wizard's art
MANGO Tropical fruit
MAPLE Tree with syrup
MARCH Walk like a soldier
MEDAL Prize for winning
MELON Big juicy fruit
METAL Iron or steel
MODEL Small copy
MONEY Cash
MOUSE Small squeaker
MOUTH Where food goes in
MUSIC Songs and tunes
NERVE Courage
NIGHT Dark hours
NOISE Racket
NORTH Up on the map
NOVEL Long story
NURSE Hospital carer
OCEAN Huge sea
OLIVE Small oily fruit
ONION Tearful vegetable
OPERA Sung drama
ORBIT Path around a planet
OTTER River swimmer
PAINT Colour on a brush
PANDA Black-and-white bear
PAPER Writing sheet
PARTY Celebration
PASTA Spaghetti, for one
PATCH Mend for a hole
PEACE Calm
PEACH Fuzzy fruit
PEARL Oyster's gem
PEDAL Bike part you push
PENNY Small coin
PIANO Instrument with keys
PILOT Plane flyer
PIZZA Italian pie
PLACE Spot
PLANE Aircraft
PLANT Grow seeds
PLATE Dinner dish
POLAR Of the icy poles
POUCH Small bag
PRIZE Award
PUPIL Student
PUPPY Playful young dog
QUEEN Royal ruler
QUIET Hushed
RADIO Wireless set
RAVEN Big black bird
RIVER Flowing water
ROAST Sunday dinner
ROBIN Red-breasted bird
ROBOT Machine with a mind
ROUND Circular
ROYAL Of a king or queen
SALAD Leafy dish
SAUCE Gravy or ketchup
SCALE Fish skin piece
SCARF Neck warmer
SCENE Part of a play
SCORE Points
SHADE Shadow
SHAPE Form
SHARK Fish with a fin
SHEEP Woolly farm animal
SHELF Book ledge
SHELL Snail's home
SHIRT Top with buttons
SHORE Water's edge
SKATE Glide on ice
SLEEP Rest at night
SLOPE Hill's side
SMILE Happy face
SMOKE Fire's cloud
SNAIL Slow garden creature
SNAKE Slithering reptile
SPADE Digging tool
SPARK Tiny flash
SPICE Pepper or cumin
SPOON Soup tool
SPORT Game
STAGE Theatre floor
STAIR One step
STEAM Kettle's cloud
STICK Twig
STONE Pebble
STORM Thunder and lightning
STORY Tale
STRAW Drinking tube
SUGAR Sweetener
SWEET Sugary
SWING Playground seat
TABLE Dining furniture
TEETH What a dentist checks
TIGER Striped big cat
TOAST Browned bread
TORCH Pocket light
TOWEL Bath drier
TOWER Tall building
TRACK Running lane
TRAIN Railway vehicle
TRAIL Footpath
TREAT Reward
TRUCK Lorry
TULIP Spring flower
UNCLE Parent's brother
VOICE Speaking sound
WAGON Cart
WATCH Wristwear
WATER H2O
WHALE Biggest animal in the sea
WHEAT Grain for flour
WHEEL Round part of a car
WORLD Planet Earth
YACHT Sailing boat
ZEBRA Striped horse
`;
export const CLUES = new Map(RAW.trim().split('\n').map((line) => { const i = line.indexOf(' '); return [line.slice(0, i), line.slice(i + 1).trim()]; }));
export const WORDS = [...CLUES.keys()];
