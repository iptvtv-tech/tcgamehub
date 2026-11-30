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
APT Suitable
ARC Curve of a rainbow
ARK Noah's boat
ARM Limb with an elbow
ART Painting or sculpture
ASH What's left after a fire
ASK Put a question
ASP Small snake
ATE Had dinner
AWE Wide-eyed wonder
AXE Woodcutter's tool
BAA Sheep sound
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
BOA Big snake, or a feathery scarf
BOG Marsh
BOW Ribbon knot
BOX Cardboard container
BOY Young lad
BUD Flower before it opens
BUG Small creepy-crawly
BUN Sweet bread roll
BUS Double-decker, perhaps
BUY Purchase
BYE Goodbye
CAB Taxi
CAN Tin of beans
CAP Peaked hat
CAR Vehicle with four wheels
CAT Pet that purrs
COD Fish in a chip shop
COG Gear tooth
COT Baby's bed
COW Animal that moos
COY Shy
CRY Shed tears
CUB Young bear
CUE Snooker stick
CUP Mug's smaller cousin
CUT Snip with scissors
DAB Light touch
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
DUB Add voices to a film
DUD Flop
DUE Owed
DUO Pair
EAR Hearing organ
EAT Have a meal
EBB Go out, like the tide
EEL Snake-like fish
EGG Breakfast you might boil
EGO Self-image
ELF Santa's helper
ELK Large deer
ELM Shady tree
EMU Big bird that can't fly
END Finish
ERA Long period of time
EVE Night before
EWE Female sheep
EYE Organ of sight
FAD Craze
FAN Supporter
FAR A long way off
FEE Charge for a service
FEW Not many
FEZ Red tasselled hat
FIB Little lie
FIG Fruit in a famous roll
FIN Shark's back part
FIR Evergreen tree
FIT In good shape
FIX Repair
FLU Bad winter bug
FLY Travel by plane
FOE Enemy
FOG Thick mist
FOX Sly animal with a bushy tail
FRY Cook in a pan
FUN Enjoyment
FUR Animal's coat
GAG Joke
GAP Space between
GAS Cooker fuel
GEL Hair product
GEM Precious stone
GET Receive
GIG Concert
GNU Wildebeest
GUM Chewy sweet
HAM Pink meat
HAT Head covering
HAY Dried grass for horses
HEM Edge of cloth
HEN Egg layer
HEX Spell
HID Kept out of sight
HIP Joint below the waist
HIT Strike
HOE Garden weeding tool
HOG Pig
HOP Jump on one leg
HOT Very warm
HUB Wheel centre
HUE Shade of colour
HUG Warm embrace
HUM Sing with lips closed
HUT Simple shelter
ICE Frozen water
ICY Slippery in winter
INK Pen filler
INN Country hotel
ION Charged atom
IVY Climbing plant
JAM Spread on toast
JAR Glass pot
JAW Chin's bone
JET Fast plane
JIG Lively dance
JOG Slow run
JOT Note down
JOY Great happiness
KEG Small barrel
KEY Opens a lock
KID Child
KIN Family
KIP Nap
KIT Football strip
LAB Science room
LAD Young fellow
LAG Fall behind
LAP Once round the track
LAW Rule of the land
LAY Put down gently
LEG Limb with a knee
LEI Hawaiian garland
LET Allow
LID Top of a pot
LIE Untruth
LIP Edge of the mouth
LOB High throw
LOG Piece of firewood
LOT Large amount
LOW Not high
LUG Carry with effort
MAD Very angry
MAP Guide to the roads
MAT Rug by the door
MEW Kitten's cry
MIX Stir together
MOB Crowd
MOO Cow sound
MOP Floor cleaner
MUD Wet soil
MUG Big cup
NAB Grab
NAG Old horse, or pester
NAP Short sleep
NET Goal's back
NEW Just made
NIB Point of a pen
NIP Pinch
NOD Yes, without words
NOR Neither's partner
NUT Acorn, for one
OAF Clumsy person
OAK Tree from an acorn
OAR Rowing paddle
OAT Porridge grain
ODD Strange
ODE Poem of praise
OIL Olive product
OLD Not young
ONE Single
OPT Choose
ORB Sphere
ORE Rock with metal in it
OUT Not in
OWE Be in debt
OWL Night bird that hoots
OWN Possess
PAD Notebook
PAL Friend
PAN Frying vessel
PAR Golf standard
PAW Cat's foot
PEA Small green vegetable
PEG Clothes line clip
PEN Writing tool
PET Animal companion
PEW Church bench
PIE Pastry dish
PIG Farm animal that oinks
PIN Small sharp fastener
PIP Fruit seed
PLY Layer
POD Pea holder
POP Burst
POT Cooking container
PRY Snoop
PUN Wordplay
PUP Young dog
RAG Old cloth
RAM Male sheep
RAT Rodent bigger than a mouse
RAW Uncooked
RAY Beam of light
RED Colour of a ripe tomato
RIB Bone in the chest
RIG Oil platform
RIM Edge of a cup
RIP Tear
ROD Fishing pole
ROE Fish eggs
ROT Decay
ROW Line of seats
RUB Massage
RUG Small carpet
RUN Move fast on foot
RUT Groove
RYE Grain for dark bread
SAD Unhappy
SAG Droop
SAP Tree's juice
SAW Toothed cutting tool
SEA Salty water
SET Collection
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
SOY Bean sauce
SPA Place for a relaxing soak
SPY Secret agent
STY Pig pen
SUB Substitute
SUM Total
SUN Star at the centre
TAB Bill at a bar
TAD Little bit
TAG Price label
TAN Colour after sunbathing
TAP Where water comes out
TAR Road surface
TEA Brew in a pot
TEE Golf peg
TEN Number of fingers
TIE Neckwear
TIN Can
TIP Pointed end
TOE Foot digit
TON Very heavy weight
TOP Spinning toy
TOT Toddler
TOY Plaything
TRY Have a go
TUB Bath
TUG Pull hard
TUX Dinner jacket
TWO Pair
URN Large vase
USE Put to work
VAN Delivery vehicle
VAT Big tank
VET Animal doctor
VEX Annoy
VIA By way of
VOW Promise
WAG Dog's tail action
WAX Candle material
WAY Route
WEB Spider's home
WED Marry
WET Soaked
WIG Fake hair
WIN Come first
WIT Clever humour
WOE Sorrow
WOK Stir-fry pan
WOO Court
YAK Long-haired ox
YAM Sweet potato's cousin
YAP Small dog's bark
YEN Longing
YES Opposite of no
YET Still
YEW Tree in a churchyard
ZAP Hit with a ray
ZEN Calm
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
ARIA Opera solo
ARMS Limbs
ARMY Soldiers
ARTS Painting and music
ATOM Tiny particle
AUNT Parent's sister
AWAY Not at home
AXLE Rod between two wheels
BAKE Make bread
BALL Round toy
BALM Soothing cream
BAND Group of musicians
BANK Riverside
BARK Dog's sound, or tree skin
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
BLOT Ink splodge
BLUE Colour of the sky
BOAT Small vessel
BODY Torso
BOIL Heat to a bubble
BOLD Brave
BOLT Door lock
BONE Skeleton part
BOOK Novel
BOOT Wellington, perhaps
BORE Drill
BOWL Cereal dish
BRAN Husk of grain
BREW Make tea
BRIM Edge of a hat
BULB Lamp's light
BUOY Floating marker at sea
BUSH Shrub
BUSY Rushed off your feet
CAFE Coffee shop
CAKE Birthday treat
CALF Young cow
CALL Phone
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
CHAT Natter
CHEF Cook in a restaurant
CHIN Below the mouth
CHIP Fried potato
CHOP Cut
CITY Big town
CLAP Applaud
CLAW Cat's nail
CLAY Potter's material
CLUB Society
CLUE What this is
COAL Black fuel
COAT Warm outer garment
CODE Secret writing
COIN Money you can flip
COLD Chilly
COLT Young horse
COMB Hair tidier
CONE Ice cream holder
COOK Make dinner
COOL Chilly, or trendy
COPY Duplicate
CORD String
CORE Apple middle
CORN Maize
COST Price
COSY Snug
COVE Small bay
CRAB Sideways walker
CREW Ship's workers
CROP Harvest
CROW Black bird
CUBE Dice shape
CURE Remedy
CURL Ringlet
CUTE Sweet
DAMP Moist
DARE Challenge
DARK Without light
DART Board game missile
DATE Day on a calendar
DAWN Sunrise
DEAL Hand out cards
DEAR Much loved
DECK Ship's floor
DEEP Far down
DEER Stag or doe
DESK Office table
DIAL Clock face
DICE Cubes with spots
DIET Eating plan
DISH Plate
DIVE Plunge into water
DOCK Berth for a ship
DOME Round roof
DOOR Way in
DOVE Bird of peace
DOWN Not up
DOZE Nap
DRAG Pull
DRAW Make a picture
DRIP Drop
DRUM Instrument you beat
DUCK Pond bird
DUET Song for two
DULL Boring
DUNE Sand hill
DUSK Twilight
DUST Fine dirt
DUTY Job
EACH Every one
EARN Get paid
EARS Hearing pair
EASE Comfort
EAST Where the sun rises
EASY Simple
ECHO Sound that comes back
EDGE Rim
EDIT Change a text
EPIC Very long story
EVEN Flat, or divisible by two
EXIT Way out
FACE Front of the head
FACT Something true
FADE Grow faint
FAIR Just
FALL Autumn, to some
FAME Celebrity
FARE Ticket price
FARM Home of cows and crops
FAST Quick
FAWN Baby deer
FEAR Fright
FEED Give food to
FEEL Touch
FEET Toes' home
FELT Fabric for hats
FERN Leafy woodland plant
FILM Movie
FIND Discover
FIRE Flames
FIRM Solid
FISH Swimmer with gills
FLAG Banner
FLAT Apartment
FLEA Tiny jumping pest
FLIP Somersault
FLOW Run like a river
FOAL Young horse
FOAM Bubbles on top
FOLD Crease
FOND Liking
FONT Typeface
FOOD Something to eat
FOOT End of the leg
FORK Cutlery with prongs
FORT Stronghold
FOUL Break the rules
FREE No charge
FROG Pond hopper
FUEL Petrol
FUSE Melt together
GALE Strong wind
GAME Something to play
GATE Garden entrance
GAZE Stare
GEAR Cog
GERM Bug
GIFT Present
GLEE Joy
GLEN Valley
GLOW Soft light
GLUE Sticky stuff
GOAL Score in football
GOAT Farm animal with a beard
GOLD Precious yellow metal
GOLF Game with tees and greens
GOWN Long dress
GRAB Snatch
GRIN Big smile
GRIP Hold
GULL Seabird
HAIL Icy rain
HALF Fifty per cent
HALL Big room
HALO Ring of light
HAND Five fingers
HARE Fast cousin of the rabbit
HARP Instrument with many strings
HAZE Mist
HEAL Mend
HEAP Pile
HEAT Warmth
HELM Ship's wheel
HELP Assist
HERB Basil or thyme
HERD Group of cows
HERO Brave one
HIDE Conceal
HIKE Long walk
HILL Small mountain
HINT Clue
HIVE Bee home
HOLD Grasp
HOLE Gap you can dig
HOME Where the heart is
HOOD Top of a coat
HOOK Fishing barb
HOOP Ring
HOPE Wish
HORN Car's warning
HOSE Garden water pipe
HOST Party giver
HUNT Search
HUSH Quiet!
ICON Symbol on a screen
IDEA Bright thought
INCH Small length
IRON Smooths clothes
ISLE Island
ITEM Thing on a list
JADE Green stone
JAZZ Music with improvising
JOKE Something funny
JUMP Leap
KALE Leafy green
KEEN Eager
KEEP Hold on to
KELP Seaweed
KERB Edge of the pavement
KIND Nice
KING Ruler with a crown
KITE Flies on a string
KIWI Fuzzy fruit
KNEE Middle of the leg
KNIT Make with wool
KNOT Tied loop
LACE Shoe string
LADY Woman
LAKE Inland water
LAMB Young sheep
LAMP Desk light
LAND Ground
LANE Narrow road
LAST Final
LAVA Volcano's flow
LAWN Grass to mow
LEAF Tree's green part
LEAN Thin
LEAP Jump
LEEK Long vegetable
LENS Glass in specs
LIFT Raise
LILY Flower on a pond
LIMB Arm or leg
LIME Green citrus fruit
LINE Queue
LINK Chain loop
LION King of the jungle
LIST Shopping ___
LOAF Bread shape
LOAN Lend
LOCK Key goes in it
LOFT Space under the roof
LONG Not short
LOOK See
LOOP Circle
LORD Noble
LOSE Not win
LOUD Noisy
LOVE Adore
LUCK Fortune
LUMP Bump
LUNG Breathing organ
LURE Bait
LUTE Old guitar
MAIL Post
MALL Shopping centre
MANE Lion's hair
MARE Female horse
MARK Spot
MASK Disguise
MAST Ship's pole
MAZE Labyrinth
MEAL Breakfast, lunch or dinner
MEAT Butcher's stock
MELT Thaw
MENU Food list
MESH Net
MILD Gentle
MILE Distance
MILK Cow's drink for us
MIME Silent acting
MIND Brain
MINE Coal pit
MINT Fresh herb
MIST Light fog
MOAT Castle water
MOLE Garden digger
MOOD Feeling
MOON Night light in the sky
MOOR Heath
MOSS Soft green growth
MOTH Night flyer
MOVE Shift
MULE Donkey's cousin
MUSE Ponder
MYTH Legend
NAIL Hammer's target
NAME What you're called
NAVY Fleet
NEAR Close by
NEAT Tidy
NECK Head's support
NEED Want
NEST Bird's home
NEWS Headlines
NOON Midday
NOSE Smelling organ
NOTE Short letter
NUMB Without feeling
OARS Rowing pair
OATH Promise
OBOE Woodwind instrument
OMEN Sign of things to come
ONCE One time
ONLY Just
OOZE Seep
OPEN Not shut
ORCA Killer whale
OVAL Egg shape
OVEN Kitchen roaster
OVER Done
OXEN Plough animals
PACE Speed
PACK Bag
PAGE Book leaf
PAIL Bucket
PAIR Two of a kind
PALE Light in colour
PALM Hand's inside
PARK Green space in town
PART Piece
PAST Former
PATH Walkway
PAVE Lay stones
PAWN Chess piece
PEAK Mountain top
PEAR Fruit with a narrow top
PEEL Skin of fruit
PIER Seaside jetty
PILE Heap
PINE Evergreen tree
PINK Colour of candyfloss
PIPE Water carrier
PLAN Scheme
PLAY Have fun
PLOT Story
PLUG It goes in a socket
PLUM Purple fruit
PLUS Add
POEM Verse
POET Rhymer
POKE Prod
POLE Long stick
POLO Sport on horseback
POND Small lake
POOL Swimming spot
POOR Not rich
PORT Harbour
POSE Hold still for a photo
POST Mail
POUR Tip out liquid
PRAM Baby carriage
PREY Hunted animal
PROW Ship's front
PULL Drag
PUMA Mountain lion
PUMP Inflate a tyre with this
PURE Clean
PUSH Shove
QUIZ Test
RACE Contest of speed
RACK Shelf
RAFT Floating platform
RAIL Train track
RAIN Wet weather
RAKE Leaf gatherer
RAMP Slope
RANG Did ring
RARE Not often seen
REAR Back
REED Plant by the water
REEF Coral ridge
REIN Horse's strap
RELY Depend
RENT Pay to stay
REST Relax
RICE Grain in a curry dish
RICH Wealthy
RIDE Go by bike
RING Circle of gold
RIPE Ready to eat
RISE Go up
ROAD Street
ROAM Wander
ROAR Lion's sound
ROBE Dressing gown
ROCK Stone
ROLE Part in a film
ROLL Bun, or turn over
ROOF Top of a house
ROOM Space in a house
ROOT Underground plant part
ROPE Thick cord
ROSE Red flower
RUBY Red gem
RULE Law
RUNG Ladder step
RUSH Hurry
RUST Iron's orange coat
SAFE Out of danger
SAGA Long tale
SAGE Herb
SAIL Boat's canvas
SALE Discount time
SALT Sea seasoning
SAME Identical
SAND Beach stuff
SCAN Look over
SEAL Flippered swimmer
SEAT Chair
SEED Start of a plant
SEEK Look for
SEEM Appear
SELL Trade
SEND Post
SHED Garden building
SHIN Front of the leg
SHIP Large boat
SHOE Footwear
SHOP Store
SHOW Display
SHUT Closed
SIDE Edge
SIGN Notice
SILK Smooth fabric
SILO Grain tower
SING Use your voice
SINK Basin
SITE Place
SIZE Measurement
SKID Slide
SKIN Body's covering
SKIP Jump along
SLAB Thick slice
SLAM Shut hard
SLED Snow sledge
SLIM Thin
SLIP Slide on ice
SLOT Opening
SLOW Not fast
SMOG Smoky fog
SNAP Break, or a card game
SNOW White winter flakes
SNUG Cosy
SOAP Bath bar
SOAR Fly high
SOCK Foot warmer
SOFA Couch
SOFT Not hard
SOIL Earth
SOLE Fish, or the bottom of a shoe
SOLO Alone
SONG Tune
SOUP Hot bowlful
SOUR Like a lemon
SPIN Twirl
SPOT Small mark
SPUD Potato
STAG Male deer
STAR Twinkler at night
STAY Remain
STEM Flower stalk
STEP Stair
STEW Casserole
STIR Mix
STOP Halt
SUIT Formal clothes
SURE Certain
SWAN Graceful white bird
SWAP Trade
SWIM Paddle
TACK Small nail
TACO Mexican shell
TAIL Dog's wagger
TALE Story
TALK Chat
TALL High
TAME Not wild
TANK Water store
TAPE Sticky strip
TASK Job
TAXI Cab
TEAL Blue-green
TEAM Side
TEAR Rip
TENT Camping shelter
TEXT Message
THAW Melt
THIN Slim
TICK Tock's partner
TIDE Sea's rise and fall
TIDY Neat
TIER Layer of a cake
TILE Floor square
TIME What a clock tells
TINY Wee
TOAD Warty hopper
TOGA Roman robe
TOLD Said
TOMB Grave
TOME Big book
TONE Sound
TOOL Hammer or saw
TOSS Throw
TOUR Trip round
TOWN Small city
TRAY Flat carrier
TREE Oak or ash
TRIO Three
TRIP Journey
TRUE Not false
TUBA Big brass instrument
TUCK Fold in
TUNA Fish in a can
TUNE Melody
TURF Grass
TWIG Small stick
TWIN One of two
TYPE Kind
UNIT One
UPON On top of
USED Second-hand
VALE Valley
VASE Flower holder
VEIL Bride's cover
VERB Doing word
VERY Extremely
VEST Sleeveless top
VIEW Scene
VINE Grape plant
VOID Empty space
VOTE Choose at an election
WADE Walk in water
WAGE Pay
WAIT Hold on
WAKE Stop sleeping
WALK Stroll
WALL Brick barrier
WAND Magician's stick
WARD Hospital room
WARM Cosy
WARN Alert
WASH Clean
WASP Striped stinger
WAVE Ocean swell
WEAK Not strong
WEAR Have on
WEED Unwanted plant
WEEK Seven days
WELL Healthy
WEST Where the sun sets
WHEN At what time
WHIP Beat cream
WIDE Broad
WILD Untamed
WILL Testament
WIND Breeze
WING Bird's flapper
WINK Eye signal
WIPE Clean off
WISE Clever
WISH Hope
WOLF Pack hunter
WOOD Forest
WOOL Sheep's coat
WORD Something to spell
WORM Garden wriggler
WRAP Cover
WREN Tiny bird
YARD Three feet
YARN Knitting thread
YAWN Sign of tiredness
YEAR Twelve months
YOGA Stretching exercise
YOLK Egg yellow
ZEAL Keenness
ZERO Nothing
ZONE Area
ZOOM Speed
ABBEY Old monastery with a church
ACORN Seed of an oak
ACTOR Stage performer
ADORE Love dearly
ADULT Grown-up
AGENT Spy, or someone who sells houses
AGREE Share the same view
AHEAD In front
AISLE Supermarket walkway
ALARM Clock that wakes you
ALBUM Book of photos, or a set of songs
ALERT Watchful
ALIEN Being from another planet
ALIVE Living
ALLEY Narrow lane between buildings
AMBER Traffic light between red and green
AMPLE More than enough
ANGEL Heavenly being
ANGER Rage
ANGLE Corner measure
ANKLE Joint above the foot
ANVIL Blacksmith's iron block
APART In pieces, or not together
APPLE Fruit in a pie
APRIL Month of showers, so they say
APRON Cook's cover-up
ARENA Sports venue
ARGUE Have a row
ARISE Get up
ARROW Archer's shot
ASIDE To one side
ATLAS Book of maps
ATTIC Room under the roof
AVOID Keep away from
AWAKE Not asleep
AWARD Prize handed out at a ceremony
AWARE Knowing what's going on
BACON Rasher
BADGE Pin-on emblem
BAGEL Ring-shaped bread
BAKER Bread maker
BANJO Twangy stringed instrument
BARGE Long flat canal boat
BASIL Herb in pesto
BASIN Sink
BATCH Trayful baked at one time
BEACH Seaside sand
BEARD Chin hair
BEAST Wild animal
BEGIN Start
BEING Living thing
BELOW Underneath
BENCH Park seat
BERRY Small juicy fruit
BIRCH Tree with white papery bark
BISON Shaggy American buffalo
BLADE Sharp edge of a knife
BLANK Empty, like a fresh page
BLAST Explosion
BLAZE Big fire
BLEND Mix
BLINK Shut and open your eyes fast
BLOCK Toy brick, or get in the way
BLOOM Flower
BLUSH Go red in the face
BOARD Plank
BONUS Something extra
BOOST Lift
BOOTH Small cabin for a phone call or a vote
BOUND Leap, or tied up
BRAID Plait of hair
BRAIN Thinker in your head
BRASS Metal of a trumpet
BRAVE Fearless
BREAD Loaf
BREAK Snap in two, or a rest from work
BRICK Building block
BRIDE Woman at a wedding
BRIEF Short
BRINE Salty water for pickling
BROOK Little stream
BROOM Sweeping brush
BROTH Thin soup
BROWN Colour of chocolate
BRUSH Painter's tool
BUDDY Pal
BUGLE Army trumpet
BUILD Put together
BUNCH Group of grapes or flowers
BURST Pop like a balloon
CABIN Log home
CABLE Thick wire
CAMEL Desert animal with humps
CANAL Man-made waterway
CANDY Sweets, to Americans
CANOE Paddled boat
CARGO Ship's load
CAROL Christmas song
CHAIN Linked metal
CHAIR Seat with a back
CHALK Blackboard writer
CHARM Lucky trinket
CHART Graph
CHEER Shout of encouragement
CHESS Game of kings, knights and pawns
CHEST Treasure box
CHICK Baby hen
CHIEF Leader
CHILD Youngster
CHIME Ring like a bell
CHINA Fine plates and cups
CHIRP Little bird's call
CHOIR Group of singers
CHORD Notes played together
CIDER Drink made from apples
CLAMP Tool that grips tight
CLASS School group
CLEAN Spotless
CLERK Office worker who keeps records
CLIFF Steep rock face
CLIMB Go up a mountain
CLOAK Long cape
CLOCK Time teller
CLOSE Shut, or near
CLOTH Fabric
CLOUD Rain bringer
CLOWN Circus joker with a red nose
COAST Seaside
COCOA Hot chocolate
COMET Icy visitor with a tail
COMIC Funny, or a strip-cartoon magazine
CORAL Reef builder
COUCH Sofa
COUNT Number one by one
COURT Tennis area, or a judge's room
COVER Lid, or hide
CRAFT Skill with the hands
CRANE Tall bird, or a building machine
CRASH Loud collision
CRATE Wooden box for fruit
CREAM Top of the milk
CREEK Small stream
CREPE Thin pancake
CRISP Packet snack
CROSS Angry, or go over
CROWD Big group of people
CROWN Royal headwear
CRUMB Tiny piece of bread
CRUST Bread's outside
CURVE Bend
CYCLE Ride a bike
DAIRY Farm that makes milk
DAISY Small white flower
DANCE Waltz or jive
DECAY Rot
DELAY Hold-up
DENIM Jeans fabric
DEPTH How deep
DIARY Daily notebook
DINER Small restaurant
DINGO Australian wild dog
DIRTY Grubby
DITCH Roadside trench
DITTO The same again
DIZZY Spinning in the head
DONOR Giver
DOUGH Bread mix
DOZEN Twelve
DRAFT First go at a letter
DRAIN Plughole
DRAKE Male duck
DRAMA A play, or a big fuss
DREAM Sleep story
DRESS Frock
DRIFT Float along
DRILL Tool that bores holes
DRINK Have a sip
DRIVE Steer a car
DWARF Very small star or tree
EAGLE Bird of prey
EARLY Before time
EARTH Our planet
EASEL Painter's stand
EIGHT Number of legs on a spider
ELBOW Arm's bend
EMBER Glowing bit of a dying fire
EMPTY With nothing in
ENEMY Foe
ENJOY Like
ENTER Go in
ENTRY Way in
EQUAL The same
ERASE Rub out
EVENT Happening
EXACT Spot on
EXIST Be real
EXTRA More
FABLE Moral tale
FAIRY Tiny winged sprite
FAITH Trust
FALSE Not true
FANCY Posh
FEAST Big meal
FENCE Garden border
FERRY Boat across water
FETCH Go and get
FEVER High temperature
FIBRE Thread, or roughage in food
FIELD Meadow
FIFTY Half a hundred
FINAL Last
FIRST Number one place
FLAKE Snow crystal, or a crumbly bit
FLAME Candle's light
FLASH Quick light
FLEET Group of ships
FLINT Stone that makes sparks
FLOAT Stay on the water
FLOCK Group of sheep
FLOOD Too much water
FLOOR Ground of a room
FLOUR Ground wheat for baking
FLUFF Soft fuzzy bits
FLUTE Woodwind you hold sideways
FOCUS Concentrate
FOGGY Misty
FORGE Smith's workshop
FORTY Four tens
FOUND Discovered
FRAME Border round a picture
FRESH Just made
FRONT Opposite of back
FROST Icy coating
FROZE Turned to ice
FRUIT Apple or orange
FUDGE Soft sugary sweet
FUNNY Makes you laugh
GAUGE Measuring dial
GECKO Lizard that climbs walls
GENIE Wish-granting spirit of a lamp
GHOST Spooky spirit
GIANT Huge
GIDDY Light-headed with excitement
GLARE Harsh light, or an angry stare
GLASS Window material
GLAZE Shiny coat on a bun or a pot
GLEAM Shine
GLIDE Fly without flapping
GLINT Brief flash of light
GLOBE Spinning world map
GLOVE Hand warmer
GNOME Garden figure in a pointy hat
GOOSE Honking bird
GORGE Deep narrow valley
GRACE Elegance
GRADE Mark on a test
GRAIN Wheat or barley
GRAND Very fine, or a kind of piano
GRANT Give, or money to study
GRAPE Vine fruit
GRAPH Chart with two axes
GRASS Lawn
GRAVY Sauce for a roast
GRAZE Eat grass in a field
GREAT Very good
GREEN Colour of grass
GREET Say hello to
GRILL Cook under heat
GRIND Crush to powder
GROOM Brush a horse
GROUP Bunch of people
GROVE Small wood of trees
GROWL Dog's warning sound
GUARD Protect
GUAVA Tropical fruit
GUESS Have a go at the answer
GUEST Visitor
GUIDE Show the way
GUILD Society of craftsmen
HABIT Routine
HAPPY Cheerful
HATCH Come out of an egg
HAVEN Safe place
HAZEL Nut tree, or light brown
HEART Love symbol
HEAVY Weighty
HEDGE Garden wall of leaves
HELLO Greeting
HERON Tall wading bird
HIPPO River giant, for short
HOBBY Pastime
HOIST Lift up
HONEY Bees' gold
HORSE Pony's bigger relative
HOTEL Place to stay
HOUND Hunting dog
HOUSE Home
HUMID Warm and damp
HURRY Rush
HUSKY Sled dog
ICING Sugary cake topping
IDEAL Perfect
IGLOO Snow house
IMAGE Picture
INDEX List at the back of a book
INNER Inside
ISSUE Edition of a magazine
IVORY Creamy white
JELLY Wobbly dessert
JEWEL Gem
JOKER Wild card in a pack
JOLLY Cheerful
JUDGE Person in a wig in court
JUICE Orange drink
JUMBO Extra large
KAYAK Paddled canoe
KAZOO Toy you hum into
KNACK Special skill
KNEAD Work dough with the hands
KNEEL Go down on one knee
KNIFE Cutlery for cutting
KNOCK Rap on the door
KOALA Tree-hugging Australian marsupial
LABEL Tag with a name on it
LADLE Soup spoon
LARGE Big
LASER Beam of light
LATER Afterwards
LAUGH Ha-ha
LAYER Coat of paint
LEAFY Full of green leaves
LEARN Study
LEASH Dog's lead
LEMON Sour fruit
LEMUR Ring-tailed animal of Madagascar
LEVEL Flat
LIGHT Not heavy
LILAC Pale purple
LIMIT Speed ___
LINEN Cloth for sheets
LINER Big passenger ship
LLAMA Woolly animal of the Andes
LOCAL Nearby
LODGE Cabin for skiers
LOGIC Reasoning
LOOSE Not tight
LOYAL Faithful
LUCKY Fortunate
LUNAR Of the moon
LUNCH Midday meal
LYRIC Line of a song
MAGIC Wizard's art
MAJOR Important
MANGO Tropical fruit
MANOR Country house
MAPLE Tree with syrup
MARCH Walk like a soldier
MARSH Wet land
MASON Builder in stone
MATCH A game, or a stick to strike
MAYOR Head of a town council
MEANT Intended
MEDAL Prize for winning
MELON Big juicy fruit
MERRY Jolly at Christmas
METAL Iron or steel
MIDST Middle
MIGHT Strength
MINOR Small, or less important
MINUS Take away
MIXER Kitchen machine for batter
MODEL Small copy
MOIST Damp
MONEY Cash
MOOSE Big antlered deer
MOTOR Engine
MOUND Small hill
MOUSE Small squeaker
MOUTH Where food goes in
MOVIE Film
MURAL Painting on a wall
MUSIC Songs and tunes
NACHO Tortilla chip
NAVAL To do with ships
NEIGH Horse's call
NERVE Courage
NEWLY Just recently
NIGHT Dark hours
NINJA Silent warrior in black
NOBLE Of high rank
NOISE Racket
NORTH Up on the map
NOVEL Long story
NUDGE Gentle push
NURSE Hospital carer
OASIS Desert water spot
OCCUR Happen
OCEAN Huge sea
OFFER Hold out
OFTEN Many times
OLIVE Small oily fruit
OMEGA Last Greek letter
ONION Tearful vegetable
ONSET Start
OPERA Sung drama
ORBIT Path around a planet
ORDER Command, or what you ask a waiter for
ORGAN Big church keyboard
OTTER River swimmer
OUNCE Small weight
OUTER Outside
OWNER Person it belongs to
OZONE Layer that blocks the sun's rays
PAINT Colour on a brush
PANDA Black-and-white bear
PANEL Flat board, or a group of judges
PANIC Sudden fear
PAPER Writing sheet
PARKA Hooded winter coat
PARTY Celebration
PASTA Spaghetti, for one
PASTE Glue, or tooth___
PATCH Mend for a hole
PATIO Paved garden area
PEACE Calm
PEACH Fuzzy fruit
PEARL Oyster's gem
PEDAL Bike part you push
PENNY Small coin
PEONY Big round garden flower
PERCH Sit on a branch
PETAL Flower's coloured leaf
PHONE Mobile
PHOTO Snap
PIANO Instrument with keys
PIECE Bit
PILOT Plane flyer
PINCH Nip
PIXEL Dot on a screen
PIZZA Italian pie
PLACE Spot
PLAID Tartan cloth
PLAIN Simple
PLANE Aircraft
PLANK Wooden board
PLANT Grow seeds
PLATE Dinner dish
PLAZA Town square
PLUME Feather
POINT Sharp end
POKER Card game with chips
POLAR Of the icy poles
PORCH Covered entrance
POUCH Small bag
POWER Strength
PRESS Push down
PRIDE Group of lions
PRINT Put on paper
PRIZE Award
PROOF Evidence
PROUD Pleased with yourself
PRUNE Dried plum
PUPIL Student
PUPPY Playful young dog
PURSE Small money bag
QUACK Duck's call
QUAKE Shake
QUEEN Royal ruler
QUEST Long search
QUEUE Line to wait in
QUICK Fast
QUIET Hushed
QUILT Patchwork cover
QUOTE Repeat someone's words
RADAR Plane-spotting system
RADIO Wireless set
RAINY Wet weather
RALLY Car race, or a long tennis exchange
RANCH Big cattle farm
RANGE Cooker, or a chain of mountains
RAPID Very fast
RATIO Proportion
RAVEN Big black bird
REACH Stretch out to touch
READY Prepared
REALM Kingdom
REIGN Rule as a monarch
RELAX Chill out
REPLY Answer
RHYME Cat and hat do it
RIDGE Long narrow hilltop
RINSE Wash in clean water
RIPEN Get ready to eat, like fruit
RISKY Dangerous
RIVAL Competitor
RIVER Flowing water
ROAST Sunday dinner
ROBIN Red-breasted bird
ROBOT Machine with a mind
ROCKY Full of stones
RODEO Cowboy contest
ROUGH Not smooth
ROUND Circular
ROUTE Way to go
ROWER Oarsman
ROYAL Of a king or queen
RUGBY Game with an oval ball
RULER Straight edge for lines
RURAL Of the countryside
SAINT Holy person
SALAD Leafy dish
SANDY Like a beach
SAUCE Gravy or ketchup
SAUNA Hot steam room
SCALD Burn with hot water
SCALE Fish skin piece
SCARE Frighten
SCARF Neck warmer
SCENE Part of a play
SCOOP Ice-cream spoon
SCORE Points
SCOUT Young explorer
SCRUB Scour
SEVEN Days in a week
SHADE Shadow
SHAKE Wobble, or a milky drink
SHAPE Form
SHARE Split with others
SHARK Fish with a fin
SHARP Pointed
SHEEP Woolly farm animal
SHEET Bed cover, or a piece of paper
SHELF Book ledge
SHELL Snail's home
SHINE Gleam
SHINY Glossy
SHIRT Top with buttons
SHOCK Surprise
SHORE Water's edge
SHORT Not tall
SHOUT Yell
SHRUB Bush
SIGHT Vision
SINCE From then on
SKATE Glide on ice
SKILL Talent
SKIRT Garment worn round the waist
SLATE Grey roof stone
SLEEP Rest at night
SLEET Wet snow
SLICE Piece of cake
SLIDE Playground chute
SLING Arm support
SLOPE Hill's side
SLUSH Melting snow
SMALL Little
SMART Clever
SMELL Sniff
SMILE Happy face
SMOKE Fire's cloud
SNACK Bite between meals
SNAIL Slow garden creature
SNAKE Slithering reptile
SNEAK Creep about
SNORE Noisy breathing in bed
SNOWY Covered in white
SOLAR Of the sun
SOLID Not liquid
SOLVE Work out
SONIC To do with sound
SOUND Noise
SOUTH Opposite of north
SPACE Where the stars are
SPADE Digging tool
SPARE Extra
SPARK Tiny flash
SPEAK Talk
SPEED Velocity
SPELL Magic words, or say the letters
SPEND Pay out
SPICE Pepper or cumin
SPICY Hot to taste
SPIKE Sharp point
SPINE Backbone
SPLIT Divide
SPOON Soup tool
SPORT Game
SPRAY Mist of water
SPRIG Small bit of a herb
SQUAD Team
SQUID Sea creature that squirts ink
STACK Pile
STAFF Workers
STAGE Theatre floor
STAIN Mark that won't wash out
STAIR One step
STAKE Wooden post
STALL Market stand
STAMP It goes on a letter
STAND Get up
START Begin
STEAM Kettle's cloud
STEEL Strong metal
STEEP Sharply sloping
STEER Drive
STICK Twig
STING Bee's jab
STONE Pebble
STOOL Seat with no back
STORM Thunder and lightning
STORY Tale
STOVE Cooker
STRAP Thin band of leather
STRAW Drinking tube
STUDY Learn
STUFF Things
SUGAR Sweetener
SUNNY Bright weather
SUPER Great
SWAMP Bog
SWEEP Brush the floor
SWEET Sugary
SWIFT Fast, or a bird
SWING Playground seat
SWIRL Twirl
SWORD Knight's blade
SYRUP Pancake topping
TABLE Dining furniture
TALON Claw of an eagle
TANGO Dance from Argentina
TASTE Flavour
TEACH Instruct
TEETH What a dentist checks
TEMPO Speed of music
TENSE Nervous
THANK Say ta
THEME Topic
THICK Not thin
THIEF Robber
THING Object
THINK Use your brain
THIRD Bronze place
THORN Prickle on a rose
THREE Trio
THROW Toss
THUMB Short thick finger
THYME Herb
TIARA Small jewelled crown
TIDAL Of the sea's rise and fall
TIGER Striped big cat
TIMER Kitchen countdown
TIRED Sleepy
TITLE Name of a book
TOAST Browned bread
TODAY This day
TOKEN Arcade coin you earn
TONIC Fizzy mixer
TOOTH One in a smile
TOPIC Subject
TORCH Pocket light
TOTAL Sum
TOUCH Feel
TOUGH Hard
TOWEL Bath drier
TOWER Tall building
TRACE Draw over
TRACK Running lane
TRADE Swap
TRAIL Footpath
TRAIN Railway vehicle
TREAT Reward
TREND Fashion
TRIBE Clan
TRICK Magic act, or a stunt
TROUT River fish
TRUCK Lorry
TRUNK Elephant's nose
TRUST Belief
TRUTH Not a lie
TULIP Spring flower
TUNER Radio dial
TUTOR Private teacher
TWEED Woolly fabric
TWICE Two times
TWIRL Spin round
TWIST Turn
UNCLE Parent's brother
UNDER Below
UNITY Togetherness
UNTIL Up to
UPPER Higher
UPSET Unhappy
URBAN Of the city
USUAL Normal
VALUE Worth
VAULT Safe room for treasure
VERSE Part of a poem
VIDEO Recording
VIOLA Slightly bigger violin
VISIT Go to see
VITAL Very important
VIVID Bright
VOCAL Of the voice
VOICE Speaking sound
WAFER Thin crisp biscuit
WAGON Cart
WAIST Where a belt goes
WALTZ Ballroom dance in three
WASTE Rubbish
WATCH Wristwear
WATER H2O
WEARY Tired
WEAVE Make cloth
WEIGH Put on scales
WEIRD Strange
WHALE Biggest animal in the sea
WHEAT Grain for flour
WHEEL Round part of a car
WHISK Beat eggs
WHITE Colour of snow
WHOLE All of it
WIDTH Breadth
WINDY Breezy
WITCH Rider of a broomstick
WOMAN Lady
WORLD Planet Earth
WORTH Value
WOVEN Made on a loom
WRIST Joint a watch sits on
WRITE Pen a letter
YACHT Sailing boat
YEARN Long for
YIELD Give way
YOUNG Not old
YOUTH Young person
ZEBRA Striped horse
`;
export const CLUES = new Map(RAW.trim().split('\n').map((line) => { const i = line.indexOf(' '); return [line.slice(0, i), line.slice(i + 1).trim()]; }));
export const WORDS = [...CLUES.keys()];
