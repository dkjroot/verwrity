// Region starters. Register the same way as the other local catalogues.
// "steps" may be a prompt, a seed, or a topic followed by forbidden words.
import { catalogue, pack } from "./gym-catalogue.js";
function register(mode, group, family, subject, tone, difficulty, rows) {
  catalogue.add(...pack("region"+mode,"r"+mode+group,family,subject,tone,difficulty,rows));
}

register(20,"a","senses","textures","quiet",1,[
  "Chalk dust","Hot wax","Damp wool","Silk thread","Rough bark","Sticky fingers","Cold iron","Sour milk",
  "Burnt toast","Crushed ice","Potter’s clay","Floors that creak","A soft whistle","A deep bruise","Soap suds","Sea foam",
]);
register(20,"b","memory","fleeting moments","reflective",1,[
  "First crush","Closing time","Lost keys","Birthday candles","A near miss","Forgotten lyrics","Faded ink","Last orders",
  "Silent treatment","A narrow escape","A paper cut","A missed call","A second chance","Wet footprints","Bad timing","An old address",
]);
register(20,"c","play","strange images","bright",1,[
  "Velvet antlers","A pink comet","An invisible flag","Electric bees","Folding mountains","Laughing statues","A feathered tank","A wooden sea",
  "A glass heartbeat","A silver sneeze","An edible crown","A sleeping volcano","The midnight sun","A borrowed tail","Moon dust","Singing moss",
]);
register(20,"d","daily life","places","ordinary",1,[
  "The top bunk","A village green","A shop counter","A crowded kitchen","An orchard at dusk","The back row","A judges’ bench","An empty nest",
  "A zebra crossing","A football pitch","A rehearsal stage","An unmade bed","A market stall","A muddy path","A quiet library","The front step",
]);

register(21,"a","objects","household tools","playful",1,[
  "a potato masher","a toothbrush","a colander","a rubber glove","an empty jam jar","a doorstop","a clothes peg","a rolling pin",
  "an ice cube tray","a milk bottle top","a bent coat hanger","a shoebox","a single chopstick","a nail brush","a bath plug","a broken umbrella",
]);
register(21,"b","objects","salvage","curious",1,[
  "a rusty bicycle wheel","an old theatre ticket","a ship’s bell","a parachute","a brass button","a cracked flowerpot","a bald tyre","a bent tent peg",
  "a broken violin bow","a length of chain","a wooden leg","a chipped chess piece","a traffic cone","a broken propeller","a large seashell","a piano key",
]);

register(22,"a","problem solving","ordinary dilemmas","realistic",2,[
  "Ways to get out of a locked room","Reasons to cancel a wedding","Places to sleep for free","Excuses for missing the last bus",
  "Ways to entertain a bored child","Reasons to quit a dream job","Things to do in a power cut","Reasons to give away a house",
  "Ways to make peace with a neighbour","Ways to get across a river","Reasons to change a phone number","Things to sell at a school fair",
]);
register(22,"b","problem solving","absurd dilemmas","comic",2,[
  "Ways to calm a furious mermaid","Reasons to sack a superhero","Ways to smuggle a giraffe indoors","Problems with being immortal",
  "Ways to catch a runaway moon","Things a ghost could do for a living","Reasons to ban laughter","Uses for a very small black hole",
  "Ways to win an argument with a mirror","Ways to ruin a time traveller’s day","Things a giant could lose","Ways to wake a sleeping city",
]);

register(23,"a","language","precise words","playful",1,[
  "One word for a door opening slowly","One word for a dog in fresh snow","One word for a falling lift","One word for a hungry crowd",
  "One word for a child’s first lie","One word for the last day of school","One word for a spoon hitting a tooth","One word for the smell of a cellar",
  "One word for a storm moving away","One word for a room full of strangers","One word for a sleepless night","One word for an old friendship",
]);
register(23,"b","language","last words","dramatic",1,[
  "A spy’s final word","A word carved into a prison door","A word that empties a theatre","A word whispered at a coronation",
  "A word that gets a pirate fired","A word an actor dreads","A word that ruins a surprise","A word a robot mispronounces",
  "A word scratched on a wedding ring","A word that starts a riot","A word on a burnt letter","A word a ghost repeats",
]);

register(24,"a","constraint","outdoors","quiet",2,[
  ["a forest","tree","green","leaf","wood","branch"],
  ["a beach","sand","sea","wave","sun","water"],
  ["a thunderstorm","rain","lightning","thunder","cloud","sky"],
  ["a mountain","high","peak","rock","snow","climb"],
  ["a waterfall","water","drop","river","spray","roar"],
  ["a garden","flower","plant","grass","grow","soil"],
  ["a desert","sand","hot","sun","dry","dune"],
  ["a bonfire","flame","smoke","fire","burn","heat"],
  ["a rainbow","colour","rain","sky","arc","sun"],
  ["a frozen lake","ice","cold","water","snow","white"],
  ["a sunrise","sun","light","morning","sky","gold"],
  ["a cave","dark","rock","deep","stone","echo"],
]);
register(24,"b","constraint","human situations","dramatic",2,[
  ["a wedding","bride","groom","dress","ring","love"],
  ["a funeral","black","death","coffin","cry","dead"],
  ["a football match","ball","goal","team","kick","crowd"],
  ["a first kiss","lips","mouth","soft","love","face"],
  ["a birthday party","cake","present","candle","happy","age"],
  ["a boxing match","ring","fight","gloves","punch","hit"],
  ["a classroom","teacher","desk","pupil","school","lesson"],
  ["a traffic jam","car","road","queue","slow","wait"],
  ["an argument","shout","angry","voice","said","fight"],
  ["an operation","doctor","knife","blood","cut","hospital"],
  ["a concert","music","song","band","play","stage"],
  ["a bank robbery","money","gun","cash","thief","mask"],
]);

register(25,"a","poetry","ordinary contrasts","reflective",2,[
  "From childhood to old age","From a whisper to a shout","From an empty house to a home","From frost to flowers",
  "From hunger to a feast","From fear to relief","From dusk to dawn","From the city to the country",
  "From a journey to a return","From work to play","From strangers to friends","From a seed to a tree",
  "From anger to laughter","From a crowd to solitude","From a worry to a decision","From noise to silence",
]);
register(25,"b","poetry","transformations","strange",2,[
  "From lead to gold","From a mouse to a monster","From a pearl to a planet","From a dream to a memory",
  "From a queen to a beggar","From a toy to a weapon","From a map to a maze","From a shadow to a person",
  "From a storm to a song","From a wolf to a child","From stone to flesh","From a word to a war",
  "From a curse to a cure","From a drop to an ocean","From skin to feathers","From a lie to a legend",
]);

register(26,"a","compression","personal stories","dramatic",3,[
  "A bride changes her mind on the way to the wedding.",
  "A paramedic recognises a patient on the pavement.",
  "A child returns a stolen library book after thirty years.",
  "Someone gets a lift from the driver who ruined their career.",
  "A sister refuses to take a family heirloom.",
  "A teenager wins a competition they never entered.",
  "A prisoner is released into an empty town.",
  "Two former lovers are trapped in a revolving door.",
  "A stranger knows the words to a private joke.",
  "An old sailor cannot face the sea.",
  "A cleaner inherits the hotel where she works.",
  "A father misses his son’s first night on stage.",
]);
register(26,"b","compression","impossible stories","strange",3,[
  "A town loses the letter R overnight.",
  "The moon asks for a replacement.",
  "A detective investigates their own disappearance.",
  "The world’s shortest war lasts one second.",
  "A pensioner finds a receipt for the universe.",
  "A fortune teller sees the same ending for everyone.",
  "A robot asks to be haunted.",
  "A woman buys an extra childhood.",
  "The last dragon refuses to be rescued.",
  "A planet falls out of orbit during a wedding.",
  "A fisherman catches a message from next year.",
  "A school trip crosses into another century.",
]);

register(27,"a","language","familiar feelings","dry",1,[
  "the relief of cancelled plans","the urge to jump in a puddle","forgetting why you entered a room",
  "waving back at the wrong person","a joke you think of too late","the dread of opening a bill",
  "the smell of a borrowed jumper","a lie told to spare a friend","missing a place that no longer exists",
  "the final biscuit nobody will take","the silence before an exam","the fear of a sleeping baby waking",
  "the joy of finding money in a pocket","a queue that moves as soon as you leave it",
  "a compliment that feels like an insult","pretending to remember someone’s name",
]);
register(27,"b","language","odd experiences","absurd",1,[
  "a ghost afraid of people","a dream shared by strangers","a spell that only works on Tuesdays","a moon with stage fright",
  "being homesick for another planet","an octopus doing eight jobs badly","a robot calling in sick","a perfectly round sneeze",
  "a vampire’s fear of dentists","a mirror telling the truth","a time traveller’s jet lag","a polite argument between dragons",
]);

register(28,"a","humour","bad plans","comic",1,[
  "Useless superpowers","Terrible wedding gifts","Dreadful ideas for a first date","Bad names for a lifeboat",
  "Ways to ruin a job interview","Unconvincing reasons to borrow a horse","Awful ice cream flavours","Dangerous children’s toys",
  "Terrible places for a picnic","Pointless apps","The worst possible hiding places","Dreadful excuses for an apology",
]);
register(28,"b","humour","bad writing","comic",1,[
  "Awful opening lines for a thriller","Ridiculous last words","Terrible titles for a love story","The least frightening threats",
  "Mixed metaphors about success","Bad names for a detective","Unhelpful chapter headings","Dreadful lines for a love song",
  "The worst possible plot twists","Inappropriate inscriptions on a gravestone","Unconvincing prophecies","Bad slogans for a library",
]);
register(29,"a","bureaucracy","permits","dry",2,[
  "licences for ghosts","compulsory hats for fish","taxes on whistling","planning permission for burrows",
  "registered imaginary friends","inspections of dragon nests","passports for migrating geese","a ban on pointy vegetables",
  "permits to use the word ‘perhaps’","the rationing of applause","mandatory bedtime stories","speed limits for snails",
]);
register(29,"b","bureaucracy","public works","dry",2,[
  "an annual census of lost socks","a public holiday for bins","the abolition of Thursdays","a national emergency moustache reserve",
  "the resurfacing of the moon","a motorway for ducks","a helpline for confused statues","a medal for punctual ghosts",
  "a tunnel to the top of a hill","the relocation of the North Pole","a pension scheme for snowmen","a public enquiry into toast",
]);
register(30,"a","service","cursed products","comic",2,[
  "Your cursed amulet has brought me nothing but luck.",
  "The invisibility cloak still shows my knees.",
  "The poison apple tasted lovely. I’m perfectly fine.",
  "Your crystal ball only shows yesterday’s news.",
  "The trapdoor opens upwards.",
  "My magic mirror has started giving me compliments.",
  "The spell book is in a language nobody has invented yet.",
  "The evil laugh machine sounds like a happy duck.",
  "The enchanted chains keep apologising.",
  "Your shrinking ray makes everything slightly wider.",
  "This haunted cupboard has improved my sleep.",
  "Your indestructible cage arrived in pieces.",
]);
register(30,"b","service","evil services","comic",2,[
  "Your henchmen rescued the hostages.",
  "The dragon I hired is a vegetarian.",
  "My ransom note came back with spelling corrections.",
  "The villain school reunion was far too friendly.",
  "Your secret lair is on every tourist map.",
  "The ghost you sent has joined our book club.",
  "The moat cleaners have taken all the crocodiles.",
  "Your monster under the bed pays rent.",
  "Your getaway driver stopped at every red light.",
  "The werewolf missed the full moon again.",
  "Your weather service sent sunshine to my enemy.",
  "My evil twin has won a humanitarian award.",
]);
register(31,"a","obituaries","domestic belongings","fond",2,[
  "a beloved extension lead","a chipped gravy boat","the last matching sock","a well-used bath towel",
  "a folding chair","an ancient electric blanket","a loyal front door key","a treasured biscuit tin",
  "a faithful pair of slippers","a cracked kitchen timer","a threadbare welcome mat","a battered suitcase",
]);
register(31,"b","obituaries","unloved objects","dry",2,[
  "a hated office printer","an alarm clock","a parking meter","a traffic bollard",
  "a broken vending machine","an uncomfortable school desk","a supermarket trolley with one bad wheel","a noisy extractor fan",
  "a blunt pencil sharpener","a shower curtain that always stuck","a revolving door","a leaky hot water bottle",
]);

// Observatory. One sensory channel, a form for a feeling, a railway or
// an incomplete story. Last Train's individual stops have fixed rules.
register(36,"a","senses","sound and touch","ordinary",1,[
  ["a crowded market","sound"],["a hospital corridor","sound"],["a football match","sound"],
  ["the first day of school","sound"],["a family argument through a wall","sound"],["a ferry crossing","sound"],
  ["a dark kitchen","touch"],["a costume fitting","touch"],["a beach at night","touch"],
  ["a climbing lesson","touch"],["the inside of a pocket","touch"],["a shower in a power cut","touch"],
]);
register(36,"b","senses","smell and taste","curious",1,[
  ["a funeral","smell"],["a new car","smell"],["a house after a flood","smell"],
  ["the first day of summer","smell"],["a museum storeroom","smell"],["a railway station at dawn","smell"],
  ["a birthday party","taste"],["a visit to the dentist","taste"],["a winter morning","taste"],
  ["an airport breakfast","taste"],["a camping trip","taste"],["the end of a race","taste"],
]);

register(37,"a","emotion","formal reports","dry",2,[
  ["jealousy","a wildlife documentary"],["homesickness","a shipping forecast"],["embarrassment","a police report"],
  ["relief","a traffic bulletin"],["grief","a set of assembly instructions"],["stage fright","a weather warning"],
  ["regret","a product recall"],["impatience","a train announcement"],["first love","a software bug report"],
  ["anxiety","a restaurant review"],["envy","an estate agent’s listing"],["resentment","a museum label"],
]);
register(37,"b","emotion","personal messages","playful",2,[
  ["anger","a thank-you note"],["excitement","a bedtime story"],["loneliness","a recipe"],
  ["longing","a postcard"],["panic","a shopping list"],["pride","a school report"],
  ["suspicion","a wedding invitation"],["joy","a letter of resignation"],["boredom","a travel diary"],
  ["disappointment","a birthday card"],["disgust","a love letter"],["awe","a book dedication"],
]);

register(38,"a","travel","night lines","quiet",2,[
  "A sleeper train crossing a frozen lake","A mountain railway in the fog","A night train through rice fields",
  "The last service before the line closes","A train carrying soldiers home","A steam train in a summer storm",
  "A crowded carriage after a cup final","A school trip by rail","The first train out of a flooded town",
  "A mail train running an hour late","A train along a cliff edge","A cross-border train at dawn",
]);
register(38,"b","travel","impossible railways","strange",2,[
  "An underground line beneath a drowned city","A railway that travels between dreams","A ghost train on a working timetable",
  "An express to the centre of the Earth","A train that loses a year at every stop","A royal railway on the moon",
  "A train with a forest inside it","A railway for retired gods","An express crossing the back of a giant",
  "A train bound for a town erased from every map","A carriage full of talking animals","A railway suspended from clouds",
]);

register(39,"a","communication","urgent calls","suspenseful",2,[
  "The cave entrance is flooding. Radio the team below.",
  "Your balloon is over open water. Call the coastguard.",
  "The fire has reached the next street. Warn your neighbour.",
  "Something is following the convoy. Call the lead driver.",
  "You’re locked in the museum overnight. Leave a message for security.",
  "The bridge is down. Warn the train driver.",
  "The wolves have found the camp. Call the ranger.",
  "The power has failed in the operating theatre. Ask for help.",
  "The lifeboat is full. Call the harbourmaster.",
  "A landslide has blocked the pass. Report your location.",
  "The rival crew can hear you. Send a coded warning.",
  "You’ve found a missing hiker. Tell their family.",
]);
register(39,"b","communication","far signals","strange",2,[
  "An alien ship asks for directions. Reply in three sentences.",
  "The future has blocked your calls. Leave one final message.",
  "Your time machine is out of fuel. Ask a stranger for a lift.",
  "The lighthouse is sending names in Morse code. Answer it.",
  "Earth has gone silent. Record the final lunar broadcast.",
  "A machine is translating your dreams. Tell it to stop.",
  "A buried telephone rings. Answer the person underground.",
  "You’re the last person awake on the ship. Record a warning.",
  "The city is disappearing one street at a time. Make an announcement.",
  "You’ve reached the edge of the map. Send a postcard home.",
  "An extinct species is calling for help. Reply to the call.",
  "Your radio picks up a younger version of you. Give one warning.",
]);

// Infinite Library. The translator has a source and a form. The discovery
// has a single wrong detail. Every written exchange has named speakers.
register(40,"a","translation","practical notices","comic",1,[
  ["The washing machine is broken.","a prophecy"],
  ["The lift stops on every floor.","a pirate’s confession"],
  ["The milk has gone off.","a royal decree"],
  ["Keep dogs on a lead.","a marriage vow"],
  ["The 8.15 has been cancelled.","a sea shanty"],
  ["Please wipe your feet.","a secret code"],
  ["Parking is free after six.","a revolutionary slogan"],
  ["Use the side entrance.","a line from a spy film"],
  ["Please keep your receipt.","a warning from the dead"],
  ["Mind the step.","a legal threat"],
  ["Flush twice.","a sacred instruction"],
  ["The kitchen closes at nine.","an epic poem"],
]);
register(40,"b","translation","personal announcements","dry",1,[
  ["I’ve lost your spare key.","a corporate press release"],
  ["I’m running ten minutes late.","an apology from a monarch"],
  ["It’s your turn to cook.","a military order"],
  ["I’ve bought a new hat.","a breaking news report"],
  ["I don’t like mushrooms.","an election promise"],
  ["You’ve got spinach in your teeth.","a diplomatic cable"],
  ["I’ve forgotten your birthday.","a scientific discovery"],
  ["The baby is asleep.","a ceasefire agreement"],
  ["I’m moving upstairs.","a declaration of independence"],
  ["I can’t find my glasses.","a museum audio guide"],
  ["I’m going to bed.","a retirement speech"],
  ["I’ve eaten the last biscuit.","a courtroom defence"],
]);
register(41,"a","mystery","wrong at home","uncanny",2,[
  "There’s a second toothbrush in your bathroom. You live alone.",
  "Your front door key opens the flat upstairs.",
  "Every family photograph is missing the same corner.",
  "A small wet footprint appears on the ceiling.",
  "Yesterday’s shopping is back in the bags.",
  "Your dog keeps bringing you someone else’s shoes.",
  "The spare room is warm. The heating has been off for weeks.",
  "The kitchen clock is ticking in a sealed drawer.",
  "Someone has underlined one line in every book you own.",
  "A letter arrives in your handwriting. You didn’t send it.",
  "There’s a new light switch beside your bed.",
  "Your child’s drawing shows a staircase behind your wardrobe.",
]);
register(41,"b","mystery","wrong in public","suspenseful",2,[
  "The bus driver greets every passenger by your name.",
  "The café prints tomorrow’s date on your receipt.",
  "Your face appears on a missing person poster.",
  "A stranger’s luggage has your address sewn into it.",
  "Halfway through the film, the cinema screen shows your street.",
  "Every car in the car park has a dent in the same place.",
  "The public clock has a thirteenth number.",
  "A statue is holding its sword in the other hand this morning.",
  "The school register lists your name twice.",
  "A shop assistant returns something you threw away at home.",
  "A vacant office has your name on the door.",
  "The train timetable includes a stop at your childhood home.",
]);

register(42,"a","correspondence","shared objects","tender",2,[
  ["Lena","Max","write notes in a library book"],
  ["Rose","Kai","edit the same shopping list"],
  ["Ani","Sam","leave messages under a park bench"],
  ["Ada","Ivan","take turns filling a visitor book"],
  ["Robin","Jess","exchange notes through a shared lunchbox"],
  ["Mara","Leon","leave messages in a hired piano"],
  ["Emil","Dee","hide postcards in a hotel Bible"],
  ["June","Toby","annotate an old family recipe"],
  ["Ella","Jim","pass letters through a laundrette"],
  ["Nadia","Nia","leave messages on a café blackboard"],
  ["Ali","Cal","scribble inside a second-hand wardrobe"],
  ["Noor","Cleo","share a notebook on a night bus"],
]);
register(42,"b","correspondence","public disputes","comic",2,[
  ["Hal","Liv","correct each other’s graffiti"],
  ["Ben","Eden","argue on a village noticeboard"],
  ["Jaya","Ivo","add footnotes to a misleading guidebook"],
  ["Ned","Jo","change a sign outside a haunted house"],
  ["Mo","Penny","write rival warnings on a garden gate"],
  ["Stella","Gabe","leave complaints on a windscreen"],
  ["Mia","Lee","argue in the comments on a local news story"],
  ["Sian","Bo","amend the rules in a shared kitchen"],
  ["Rae","Dan","dispute a crossword answer on a train"],
  ["Jules","Isla","write competing adverts for the same boat"],
  ["Asha","Eric","edit a speech for the mayor"],
  ["Ruby","Jan","revise the instructions for a dangerous toy"],
]);
register(43,"a","interview","everyday pressures","intimate",2,[
  ["Who would you hate to see coming up the path?","When did you last speak?","What did you leave unsaid?","What would you offer them?","What would make them stay?"],
  ["What did you buy with your first pay packet?","Who else got a share?","What did you hide?","How long did it last?","What would you buy now?"],
  ["Where do you go when you’re angry?","Who knows the way?","What do you take with you?","What calms you down?","Who gets an apology?"],
  ["Who taught you to cook?","What did they make best?","What did you spoil?","Who ate it anyway?","What do you cook when you miss them?"],
  ["What do you keep in your coat pocket?","Where did it come from?","Who wants it back?","Why keep it?","What would you take in exchange?"],
  ["Who knows your most embarrassing secret?","How did they find out?","Who nearly heard about it?","What did you deny?","What would you admit today?"],
  ["Who do you call after midnight?","What do you ask them?","When did they last say no?","Who else could help?","What do you owe them?"],
  ["Whose handwriting do you recognise instantly?","What did they last write?","Where do you keep it?","What’s missing from it?","How would you reply?"],
  ["When did you last feel proud?","Who was there?","What went wrong afterwards?","Who helped?","What would you try next?"],
  ["Which room do you miss?","Who shared it?","What was on the wall?","Why did you leave?","Who lives there now?"],
  ["What job would you refuse?","Who does it well?","What do they earn?","What would change your mind?","How would you resign?"],
  ["What do you always check before leaving home?","What did you once forget?","Who noticed?","What did it cost you?","What can you laugh about now?"],
]);
register(43,"b","interview","invented lives","playful",2,[
  ["What has your author got wrong about you?","Which scene proves it?","Who should narrate it?","What would you cut?","How would you end your story?"],
  ["Which law would you change?","Who would object?","Where would you start?","Who could stop you?","What price would you pay?"],
  ["What would your ghost haunt?","Who would see you first?","How would you announce yourself?","Who would be pleased?","What would let you rest?"],
  ["What would you name a ship?","Who would captain it?","What would you smuggle?","Where would you dock?","Why might you never return?"],
  ["Which year would you visit again?","Who would you avoid?","What would you bring?","What would you change?","What would you leave alone?"],
  ["What animal would trust you?","What would it ask for?","What could you teach it?","Who would be jealous?","How would you part?"],
  ["What would you put in a time capsule?","Who should open it?","Where would you bury it?","What warning would you add?","How long should it stay buried?"],
  ["Which title would you give yourself?","Who would use it?","What uniform goes with it?","What duty comes first?","How would you lose it?"],
  ["What would your worst enemy praise about you?","When did they see it?","How did it hurt them?","What do you admire in return?","What could make you allies?"],
  ["What would you steal if nobody could see you?","Who owns it?","How would you get in?","Who would you tell?","What might make you return it?"],
  ["Where would you build a secret door?","What lies behind it?","Who gets a key?","What should stay outside?","When would you seal it up?"],
  ["Which rumour about you would you start?","How would you spread it?","Who would believe it?","Who would challenge it?","What would make it come true?"],
]);

// Story seeds. The forks and rising stakes are common rules.
register(44,"a","invention","objects and time","uncanny",2,[
  "A photograph of tomorrow","A compass that points to your next mistake",
  "A diary written by your future guests","A clock that stops one person ageing",
  "A receipt for a day you haven’t lived yet","A mirror that shows your parents as children",
  "A newspaper that reports decisions nobody made","A bell that rings before you lose something",
  "A calendar with a second February","A ticket for the last train out of yesterday",
  "A coat that ages in your place","A pen that crosses out the future",
]);
register(44,"b","invention","impossible physics","strange",2,[
  "A suitcase that weighs more when empty","A ladder with a different sky on every rung",
  "A glass of water with its own tide","A blanket with a different winter on each side",
  "A violin that turns music into weather","A pencil that draws real doors",
  "A book whose pages weigh as much as their subjects","A coin that lands on both sides",
  "A paper aeroplane with a room inside","A spoon that stirs a distant ocean",
  "A key that locks a sound inside a room","A matchbox containing a solar eclipse",
]);
register(45,"a","genre","ordinary rituals","comic",2,[
  ["A village baking competition","gothic horror"],["A school sports day","a spy thriller"],
  ["A driving lesson","a western"],["A dental check-up","a political satire"],
  ["A jumble sale","a murder mystery"],["A council meeting","an epic fantasy"],
  ["A family holiday","a courtroom drama"],["A darts tournament","a space opera"],
  ["An allotment inspection","a heist story"],["A trip to the launderette","a ghost story"],
  ["A bus replacement service","a survival thriller"],["A night in a call centre","a fairy tale"],
]);
register(45,"b","genre","extraordinary events","playful",2,[
  ["An alien invasion","a romantic comedy"],["The fall of an empire","a school story"],
  ["A duel at dawn","a domestic drama"],["A voyage to the sun","a detective novel"],
  ["A royal execution","a farce"],["A dragon hunt","a travel memoir"],
  ["A secret mission","a family saga"],["The end of the world","a workplace comedy"],
  ["A vampire convention","a sports drama"],["A prison break","a period romance"],
  ["A pirate mutiny","a coming-of-age story"],["A witch trial","a science fiction novel"],
]);
register(46,"a","causality","domestic faults","comic",2,[
  "Someone eats the last slice of cheese.","A sock falls off the washing line.",
  "A teaspoon goes missing.","Somebody changes the Wi-Fi password.",
  "The toaster burns one corner of the bread.","A cat refuses to come inside.",
  "A child draws on the kitchen wall.","A milk carton leaks in the fridge.",
  "A rug is put back upside down.","A chair starts to wobble.",
  "The vacuum cleaner swallows a coin.","A door won’t quite shut.",
]);
register(46,"b","causality","small public failures","dry",2,[
  "A cyclist rings a bell.","A bakery runs out of paper bags.",
  "A train arrives a minute early.","A referee loses a whistle.",
  "A librarian moves a shelf.","A postbox is painted the wrong colour.",
  "A street performer drops a juggling ball.","A waiter brings an extra napkin.",
  "A delivery van blocks a driveway.","A café puts up the price of tea.",
  "A museum guard yawns.","Somebody parks across two spaces.",
]);
register(47,"a","adventure","questions of trust","tense",2,[
  "A stranger has the other half of your letter.","An old rival offers you a lift.",
  "The witness wants to meet alone.","Your partner has sold a family secret.",
  "A friend returns your spare key wrapped in foil.","An anonymous bidder buys your childhood home.",
  "A journalist has your medical records.","An accomplice wants out of the deal.",
  "Your guide refuses to go any further.","A stranger claims to be your new bodyguard.",
  "A child asks you to keep watch.","You are mistaken for the guest of honour.",
]);
register(47,"b","adventure","unknown territory","strange",2,[
  "You wake up inside a sealed exhibition.","A trapdoor leads into a busy restaurant.",
  "An empty swimming pool fills with flowers.","A distress flare rises from the cemetery.",
  "You reach the last occupied house in the valley.","A procession winds through a ruined hospital.",
  "A hot air balloon lands in a prison yard.","You spot a familiar face in a wax museum.",
  "You find a lit candle in an abandoned mine.","A chalk arrow points into a hedge.",
  "You follow your own footprints into a wood.","A vending machine dispenses a human voice.",
]);
