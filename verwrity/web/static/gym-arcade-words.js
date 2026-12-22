import { catalogue, pack } from "./gym-catalogue.js";

// Single-word cards. Keep the order within a pack stable for returning writers.
function shower(id, family, subject, tone, difficulty, words) {
  catalogue.add(...pack("meteors","meteor"+id,family,subject,tone,difficulty,words.trim().split(/\s+/)));
}

shower(1,"home","kitchen","ordinary",1,`
  kettle sieve jug apron spoon grater oven toast pan knife
  cupboard fork lid mug tap dishwasher whisk bowl plate fridge
  corkscrew freezer sink blender scales`);
shower(2,"home","repairs","ordinary",1,`
  hammer nail saw hinge ladder roof plank screws wire glue
  torch drill leak ceiling pipe brush shed handle brick bucket
  plaster tape varnish tile spanner`);
shower(3,"home","bedroom","quiet",1,`
  pillow sheet mirror drawer lamp mattress curtain rug hanger sock
  duvet comb slippers wardrobe window lint blanket pyjamas quilt carpet
  clock dressing gown bed perfume`);
shower(4,"travel","journey","ordinary",1,`
  suitcase ticket platform bus ferry train bicycle taxi lane gate
  queue passport bridge map sign brakes station petrol luggage airport
  route delay border arrival return`);
shower(5,"travel","seafaring","dramatic",2,`
  anchor rudder mast sail cabin deck harbour lighthouse tide wreck
  mutiny compass reef galley salvage horizon crew storm captain lifeboat
  whale cargo buoy oar paddle`);
shower(6,"travel","city","ordinary",2,`
  pavement alley tower skyline billboard gutter underpass market balcony square
  fountain traffic tunnel crossing tram kerb siren scaffolding nightclub gallery
  mosque playground cinema factory library`);
shower(7,"food","fruit","light",1,`
  banana apple peach pear grape cherry melon lemon mango lime
  fig strawberry pineapple kiwi grapefruit coconut plum raspberry date orange
  raisin apricot rhubarb blackberry pomegranate`);
shower(8,"food","supper","light",1,`
  sausage lentils pie noodles soup bread stew mustard vinegar pepper
  gravy egg rice cheese fish curry garlic beans butter pudding
  flour onion potato salt dinner`);
shower(9,"nature","weather","quiet",1,`
  cloud drizzle fog umbrella snow puddle scarf frost wind heat
  hail thunder dew lightning sunshine rainbow ice mist rain breeze
  drought shower boots flood shade`);
shower(10,"nature","garden","quiet",2,`
  rose compost nettle hedge lawn pond willow spade daisy tulip
  moss clover snail daffodil gravel lavender orchid mint greenhouse thorn
  fence seed root blossom cherrywood`);
shower(11,"nature","animals","light",1,`
  cat lion zebra badger deer mouse rat dog rabbit sheep
  bear tiger snake giraffe fox pig horse monkey cow goat
  elephant kitten hedgehog wolf donkey`);
shower(12,"nature","wings","quiet",2,`
  feather crow penguin owl robin wren pigeon parrot butterfly magpie
  nest eagle bee bat swallow peacock pelican duck wasp goose
  swan moth sparrow heron gull`);
shower(13,"people","feelings","serious",2,`
  envy anger pride grief shame peace fear joy doubt relief
  hope dread love regret guilt trust sorrow panic longing hate
  jealousy terror delight sadness courage`);
shower(14,"people","promises","serious",2,`
  betrayal wedding secret apology promise favour vow warning engagement lie
  bargain oath divorce funeral loyalty alibi deal confession invitation honour
  sacrifice truth debt reunion silence`);
shower(15,"people","work","ordinary",1,`
  dentist nurse farmer pilot chef waiter guard baker vet judge
  lawyer teacher artist actor soldier builder driver tailor plumber cleaner
  doctor writer guide student manager`);
shower(16,"people","body","ordinary",1,`
  shoulder knee thumb skin eyebrow chin teeth foot mouth palm
  wrist head hair chest ankle cheek elbow nose tongue hand
  ear heart arm eye heel`);
shower(17,"adventure","crime","dramatic",2,`
  witness shadow prison evidence murder safe detective theft sentence jury
  trial fingerprint escape suspect poison blood victim ransom robber cell
  diamond vault mask key lock`);
shower(18,"adventure","cosmos","strange",2,`
  orbit asteroid galaxy meteor vacuum rocket moon planet star comet
  crater eclipse shuttle astronaut gravity oxygen satellite universe sunrise laser
  alien radar signal capsule dust`);
shower(19,"adventure","magic","strange",2,`
  spell crown witch giant charm dragon genie fairy curse cauldron
  wizard frog wand potion troll castle sword ghost shield cloak
  riddle knight treasure quest monster`);
shower(20,"adventure","oddities","comic",3,`
  hiccup moustache unicycle tutu toenail wig custard kazoo gnome burp
  parachute monocle glitter bagpipes turnip sneeze accordion snorkel confetti clown
  trombone pickle trampoline plunger jelly`);
shower(21,"senses","sounds","quiet",2,`
  whisper bell crash echo creak whistle thud hum rustle snap
  crackle buzz rattle scream sigh roar clap laugh knock bark
  cough jingle boom howl drip`);
shower(22,"senses","texture","quiet",2,`
  smooth rough sticky silk damp velvet wool steel rubber cotton
  brittle sandpaper fur leather sharp satin glass soft marble mud
  stiff chalk wax cold lace`);
shower(23,"actions","movement","dramatic",1,`
  crawl spin climb run dive leap slide dance float jump
  fall chase turn roll walk swim march kick fly drop
  skip shake race lift reach`);
shower(24,"actions","decisions","serious",2,`
  leave remember choose refuse agree stop stay forget resist pause
  win admit decide forgive ask lose learn answer hide vanish
  begin accept wait share change`);
