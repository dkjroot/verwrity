import { catalogue, pack } from "./gym-catalogue.js";

// Rows are saved by pack ID and position. Only append to existing packs.
function meteors(id, family, subject, tone, difficulty, list) {
  catalogue.add(...pack("meteors","orbit"+id,family,subject,tone,difficulty,list.trim().split(/\s+/)));
}

meteors(1,"geography","terrain","quiet",1,`
  valley ridge mountain desert swamp cliff glacier forest cave dune
  waterfall canyon hill jungle marsh river island meadow volcano lake`);
meteors(2,"water","beneath the waves","curious",2,`
  octopus eel sponge crab squid coral shell pearl shark lobster
  dolphin seal shrimp ray turtle clam bubble sand salmon kelp`);
meteors(3,"clothes","getting dressed","ordinary",1,`
  jacket pocket button belt tie zip hat sleeve collar glove
  skirt suit sandal coat jeans ribbon buckle cap shirt jumper`);
meteors(4,"school","classroom","ordinary",1,`
  pencil ruler desk crayon homework ink pen lesson exam paper
  lunch chalkboard uniform alphabet eraser maths history report grade book`);
meteors(5,"theatre","stage","dramatic",2,`
  spotlight costume stage applause encore ballet audience trapdoor script usher
  matinee rehearsal puppet mime interval cue scenery theatre comedy tragedy`);
meteors(6,"music","band","light",1,`
  drum guitar piano flute song trumpet band choir rhythm solo
  melody violin bass jazz chorus tune concert strings singer beat`);
meteors(7,"food","sweet shop","light",1,`
  caramel toffee chocolate fudge cake biscuit cream icing sprinkles honey
  sugar jam doughnut candy pastry wafer vanilla ginger muffin tart`);
meteors(8,"actions","handiwork","ordinary",1,`
  fold twist rip stretch wrap pinch knot sew stitch polish
  peel mend split carve paint knead rub crush grind pack`);
meteors(9,"senses","colours","quiet",1,`
  red blue green yellow purple black white brown grey pink
  gold silver amber scarlet violet crimson bronze turquoise lilac jade`);
meteors(10,"people","relatives","warm",1,`
  aunt cousin uncle brother sister father mother niece nephew twin
  granny son daughter wife husband baby parent grandad child family`);
meteors(11,"feelings","temperament","curious",2,`
  bold timid brave patient greedy kind proud shy honest gentle
  stubborn cruel calm polite rude selfish eager loyal lazy clever`);
meteors(12,"animals","crawling creatures","strange",2,`
  worm ant spider beetle lizard flea slug toad scorpion gecko
  cricket locust grub caterpillar tick mosquito centipede leech web swarm`);
meteors(13,"games","sport","light",1,`
  ball goal net medal team coach crowd match referee score
  pitch racket athlete helmet stadium trophy sprint pool ring bench`);
meteors(14,"adventure","camp","quiet",2,`
  tent fire log ember pine smoke axe creek rope backpack
  canoe trail twig lantern acorn ash fern flask campsite hammock`);
meteors(15,"buildings","architecture","ordinary",2,`
  corridor porch stairs arch cellar attic lobby hall chimney courtyard
  patio garage door pillar chapel dome wall ramp floor loft`);
meteors(16,"health","hospital","serious",2,`
  fever wound pill bandage ward pain bone scar sling needle
  pulse rash medicine crutch cure ambulance breath bruise limp ache`);
meteors(17,"technology","devices","ordinary",1,`
  screen phone cable radio battery plug camera switch laptop charger
  speaker keyboard film printer sensor video drone modem message alarm`);
meteors(18,"work","money","serious",2,`
  coin wallet price loan pay bill cash rent wages bank
  profit rich poor bonus tax tip receipt cheque purse sale`);
meteors(19,"time","calendar","quiet",1,`
  night morning noon dawn evening midnight dusk day week month
  year hour minute second spring summer autumn winter birthday weekend`);
meteors(20,"actions","talk","dramatic",1,`
  shout cry argue protest demand reply explain beg blame debate
  mumble tease scold joke praise boast tell repeat chat call`);
meteors(21,"travel","motoring","ordinary",2,`
  car truck van road wheel engine pedal tyre fuel horn
  skid seat gear speed bonnet bend verge bump exhaust trailer`);
meteors(22,"history","royalty","dramatic",2,`
  queen prince king palace throne princess emperor banquet royal page
  court feast jester maid flag empire servant courtier jewel duke`);
meteors(23,"food","picnic","warm",1,`
  sandwich basket juice salad crisp lemonade slice tuna spread bottle
  cucumber tomato olive carrot napkin ham celery bun radish yoghurt`);
meteors(24,"motion","small gestures","quiet",1,`
  wink nod blink grin smile frown wave shrug blush stare
  glance point yawn bow flinch hug kiss pat shiver beckon`);

// First lines. Start mid-scene so even a few seconds is enough to join in.
catalogue.add(...pack("drift","opening1","family","shared childhood","warm",1,[
  "My sister still gets the front seat.",
  "Dad promised a pound to whoever found his glasses.",
  "We took it in turns to be the horse.",
  "My brother taught me to shave with an ice lolly stick.",
  "There were six of us in that bath.",
  "We knew which floorboards to jump over.",
  "Mum used the good scissors to cut us out of the net.",
  "On long drives we each got one side of the road to count cows.",
  "When I was eight my big sister hired me as a spy.",
  "All our dolls had the same haircut as Dad.",
  "My twin could get away with anything if I started crying first.",
  "We buried the goldfish in a matchbox with a little window.",
  "Nobody told me bunk beds came apart.",
  "At our house the birthday child picked the radio station.",
  "Dan always asked to taste mine before ordering his own.",
  "She made a paper medal for my first loose tooth.",
  "We'd been living in the new house a week when we found the slide.",
  "Auntie Jean put all our drawings up in her shop.",
  "By bedtime the whole street knew my brother could whistle.",
  "I was halfway up the tree before I realised she'd taken the ladder.",
]));

catalogue.add(...pack("drift","opening2","relationships","early dates","light",1,[
  "She wore heels to the allotment.",
  "His opening question was how I felt about ferrets.",
  "I knew I liked her when she ordered a second pudding.",
  "Before we kissed he took the pencil from behind my ear.",
  "Her dog sat between us for the entire film.",
  "I spent an hour choosing a shirt for a phone call.",
  "We met in the queue for the portable toilets.",
  "My date brought a tape measure to the furniture shop.",
  "By the time I worked up the nerve to wave he'd passed me twice.",
  "I wanted to look clever so I bought the paper in Italian.",
  "He'd written down three things to ask me on his wrist.",
  "We both reached for the bill and knocked the candle over.",
  "She let me have the last prawn and I bit straight into the shell.",
  "He recognised me by the rip in my jeans.",
  "We both arrived early and caught each other checking our teeth.",
  "Her laugh got us thrown out of the planetarium.",
  "I was waiting for a good moment to mention the triplets.",
  "He kissed me just as the automatic doors closed on his coat.",
  "All the way home I could smell her shampoo on my helmet.",
  "For our third date she asked me to help her move a wardrobe.",
]));

catalogue.add(...pack("drift","opening3","work","first day","ordinary",1,[
  "They gave me a red hat and pointed at the queue.",
  "I had to stand on a crate to reach the till.",
  "The woman showing me round had already handed in her notice.",
  "In the staff kitchen there was a padlock on the milk.",
  "By eleven I could tell the sisters apart by their shoes.",
  "My name badge said Trevor. I decided to go with it.",
  "Nobody had mentioned the bees at my interview.",
  "I practised my new signature on the backs of receipts.",
  "The apprentice was old enough to be my father.",
  "My first delivery was to a man who lived on a roundabout.",
  "The biscuits in my welcome pack were a year out of date.",
  "I was still learning the ropes when they untied the boat.",
  "At the bakery we got paid for the time it took to wash.",
  "A customer asked for my advice and everyone stopped to listen.",
  "I'd never worn a headset before. I thought I was on mute.",
  "They sent me to get a bucket of steam.",
  "My boss asked if I could keep a straight face.",
  "I walked into the meeting with a price tag on my cuff.",
  "The dogs had to approve me before I could start.",
  "On the bus home I counted my tips three times.",
]));

catalogue.add(...pack("drift","opening4","home","living alone","quiet",1,[
  "The first thing I bought for the flat was a bolt.",
  "In my new kitchen I could touch both walls at once.",
  "I ate my breakfast on the stairs for a better view.",
  "On Sundays I borrowed the cat from downstairs.",
  "It took me a month to use up a pint of milk.",
  "At night the fridge made a sound like a man clearing his throat.",
  "I stopped closing the bathroom door.",
  "A single clean fork lay in the middle of the carpet.",
  "I kept the television on while I went to the shops.",
  "Every evening I came home to the smell of someone else's dinner.",
  "Nobody could tell me where to put the piano now.",
  "I took the chain off the door for the first time in May.",
  "The neighbours knew me as the woman with the yellow blinds.",
  "I marked my own height on the door frame.",
  "By August the tomato plants had taken over the shower.",
  "I found myself saving up little stories for the postman.",
  "At two in the morning I decided to paint the hall.",
  "The spare chair was always full of books.",
  "I learned to do up the zip with a coat hanger.",
  "The first dinner guest I ever had was a man fixing the sink.",
]));

catalogue.add(...pack("drift","opening5","school","break time","light",1,[
  "It was raining too hard to go out so we voted for a king.",
  "The new boy had a packet of biscuits from another country.",
  "I was the only one who knew the combination to the bike lock.",
  "We played football with a ball of silver foil.",
  "The dinner lady slipped an extra roast potato into my pocket.",
  "My best friend had started sitting with the twins.",
  "We sold tickets to see the dead wasp.",
  "I could hear them deciding whether to let me play.",
  "The bell rang just as I got to the front of the queue.",
  "We dug under the fence with our rulers.",
  "She said she'd show me the bruise if I gave her my yoghurt.",
  "There was a kind of peace under the teachers' table.",
  "The older girls drew a line in chalk across the yard.",
  "My packed lunch came with a note I couldn't read.",
  "For ten minutes the headmaster was stuck on the roof.",
  "We all tried to walk the way she did.",
  "The rumour reached my little brother before it reached me.",
  "Our teacher came in with snow in her hair and a huge grin.",
  "I broke the skipping record the day nobody was counting.",
  "My first real fight began with a pink rubber band.",
]));

catalogue.add(...pack("drift","opening6","travel","last train","reflective",1,[
  "The train slowed enough for me to see into our old garden.",
  "A man in a dinner jacket was asleep on my shoulder.",
  "We passed the same burning car three times.",
  "I changed seats so I could see her for a few more seconds.",
  "The last passenger had brought a full length mirror.",
  "Our carriage smelled of damp dogs and oranges.",
  "I put my foot against the door to give him time to run.",
  "My reflection had lipstick on its teeth.",
  "A little girl was announcing each stop a second before the driver.",
  "Two women took their shoes off and dealt the cards.",
  "I got as far as the ticket barrier before I turned back.",
  "A musician was trying to get a double bass through the doors.",
  "The station clocks were eight minutes apart.",
  "Somewhere in the dark a baby started to laugh.",
  "She said she'd wake me at the border.",
  "Nobody left the train at the seaside.",
  "A paper cup rolled slowly towards the front of the carriage.",
  "The guard wanted to know which of us was getting married.",
  "I had the whole platform to myself until the band turned up.",
  "We arrived in time to hear the first birds.",
]));

catalogue.add(...pack("drift","opening7","care","growing older","warm",1,[
  "Gran wanted a skateboard for her eightieth.",
  "Mum let me fasten her pearls on the third attempt.",
  "Dad made me promise to tell him when his driving got bad.",
  "Before we went out she made sure I had a cardigan too.",
  "The man at the chemist knew the names of all her hens.",
  "Grandad cut the crusts off my sandwich. I was forty.",
  "He asked if his old suit still looked good from the back.",
  "I held her handbag while she led the march.",
  "He made us record the sound of his favourite engine.",
  "Her friends smuggled a dartboard into the care home.",
  "I found him practising getting out of the chair without help.",
  "Mum had booked a lesson with the tattoo artist.",
  "We timed the walk to the corner shop with a stopwatch.",
  "He saved the puzzles for the days she had to stay in bed.",
  "I drove halfway across town to open a jar of olives.",
  "She wanted to see the sea while she could still hear it.",
  "Dad saved his best jokes for the woman who did his feet.",
  "At ninety she could still get a tune out of a blade of grass.",
  "We started with the easy things, like which mugs to keep.",
  "All he wanted was a dog as slow as he was.",
]));

catalogue.add(...pack("drift","opening8","food","family recipes","warm",1,[
  "My mother measured flour in handfuls.",
  "The cake sank the minute my uncle came in.",
  "We could smell the onions frying from the end of the road.",
  "Mandy saved the burnt bits for me.",
  "He wrote the recipe on the back of a gas bill.",
  "The first batch of dumplings went straight through the steamer.",
  "Aunt May could make a lemon last a week.",
  "We argued about whether his stew needed beer.",
  "The secret was to grate the apple while it was still frozen.",
  "By sunrise every surface in the kitchen was covered in dough.",
  "He peeled the prawns at the table so I could watch.",
  "The soup was the exact colour of my school jumper.",
  "I was finally tall enough to stir the jam.",
  "Nobody made toast like my dad did under the grill.",
  "The pudding had to go in the oven before we opened presents.",
  "She was teaching her son to feed twelve people on a tenner.",
  "We had rice with everything, even lasagne.",
  "I tried to explain how much a pinch was over the phone.",
  "He licked the wooden spoon and closed his eyes.",
  "Only one cousin had ever managed to make the pastry thin enough.",
]));

catalogue.add(...pack("drift","opening9","friendship","keeping in touch","reflective",1,[
  "We used to ring each other just to watch the same programme.",
  "Even her postcards smelled of sandalwood.",
  "For six months he sent me a joke every Friday.",
  "She turned up at my office with a bag of peaches.",
  "The four of us could only agree on one date in November.",
  "His letters always ended halfway down the third page.",
  "I missed being the first person she told.",
  "We booked the cheap seats so we'd have money left for chips.",
  "She'd kept my address in the back of her passport.",
  "For my birthday they got me a key to the workshop.",
  "We sat on opposite sides of the world eating the same cereal.",
  "He never asked why I'd come over with a suitcase.",
  "My oldest friend had learned to drive without telling me.",
  "In the photo all our arms were linked except mine.",
  "She mailed me the heel of the shoe I'd broken at the dance.",
  "We still met at the swings after our children had grown up.",
  "I wore a red carnation in case he didn't recognise me.",
  "I heard about the wedding from her dentist.",
  "It took us two cups of tea to stop being polite.",
  "He'd given my name to his youngest son.",
]));

catalogue.add(...pack("drift","opening10","city","street life","curious",1,[
  "The woman who fed the pigeons was wearing a ball gown.",
  "A man at the lights was taking his lawnmower for a walk.",
  "The corner shop sold single eggs after midnight.",
  "We carried the sofa down the middle of the road.",
  "Under the flyover a child was having a violin lesson.",
  "Outside the gym a man was giving away doughnuts.",
  "A man in a hard hat was drawing trees on the pavement.",
  "Nobody crossed the square while the old couple were dancing.",
  "The queue for bread reached all the way to the betting shop.",
  "I could see my dentist waving from the top of the bus.",
  "The traffic stopped for a woman carrying a tray of drinks.",
  "A whole row of parked cars had their wipers raised.",
  "The florist put a red tulip in the barrel of the soldier's gun.",
  "A boy led us through the back of the fish market.",
  "Each evening the barbers brought their chairs outside.",
  "The doorman knew the exact minute the sun would hit our table.",
  "My street was on the news before I'd finished my coffee.",
  "The crossing guard was teaching the children a song.",
  "People were leaning out of windows to hear the score.",
  "By six the puddles had turned pink from the neon sign.",
]));

catalogue.add(...pack("drift","opening11","relationships","parting","serious",1,[
  "We flipped a coin for the record player.",
  "He asked if we could have one more Sunday.",
  "Her side of the wardrobe smelled of fresh paint.",
  "I packed his things in the nice bags with the handles.",
  "The last thing he fixed for me was the catch on my necklace.",
  "We told the kids halfway round the lake.",
  "I didn't expect her to take the kitchen light.",
  "He kept coming back for things he'd left in the shed.",
  "I practised saying her name without adding mine.",
  "She asked for the photographs where she looked happy.",
  "We put the house up for sale on our anniversary.",
  "His new place was two doors down from my mother's.",
  "The cat kept walking between our cars.",
  "We'd agreed I could keep his friends.",
  "For the first time in years I had room to stretch my legs.",
  "I cried when the solicitor asked about the fish tank.",
  "She'd washed my work shirts for the week ahead.",
  "We still had tickets to see the comedian in May.",
  "I left him the passwords on a scrap of wallpaper.",
  "Halfway down the drive I realised I was singing.",
]));

catalogue.add(...pack("drift","opening12","nature","close encounters","quiet",1,[
  "A seal lifted its head beside my kayak.",
  "A fox and I watched the same mouse disappear into the shed.",
  "At dusk the bats flew so low we could feel the air move.",
  "A tiny green frog clung to my wing mirror all the way home.",
  "I held the gate open for a family of ducks.",
  "The deer stood in the lane chewing my scarf.",
  "One dark fin broke the surface of the harbour.",
  "A robin followed the spade as I dug.",
  "A spider had spun a web across the lens of my camera.",
  "Every rock on the beach seemed to be breathing.",
  "An owl landed on the bonnet and stared through the glass.",
  "The field was full of horses running towards us.",
  "A crab waved a single claw at me from the bottom of the bucket.",
  "The goats had learned to work the latch.",
  "I waited in the long grass for the badgers to cross.",
  "My little boy held out a fistful of worms.",
  "A single feather drifted down the chimney.",
  "When the hare stopped running I could see its heart beating.",
  "The old sheepdog brought us a lamb wrapped in brambles.",
  "A cloud of moths rose from the folds of the tent.",
]));

catalogue.add(...pack("drift","opening13","hobbies","weekend sport","light",1,[
  "The coach asked which of us could swim.",
  "On my first run I was overtaken by a man pushing twins.",
  "Gran brought her own whistle to the match.",
  "We marked the goalposts with two tins of beans.",
  "The ball bounced once and disappeared into the wedding party.",
  "My opponent offered to lend me her spare racket.",
  "We came last by a comfortable margin.",
  "Somebody had put the trophy through the dishwasher.",
  "I trained for the hill by running up the escalator.",
  "The referee blew for a break so we could look for his contact lens.",
  "Our goalkeeper had been up all night with a new baby.",
  "The bowls club had a strict rule about swearing in French.",
  "We reached the top just as the chairlift broke down.",
  "My dad had sewn my number on upside down.",
  "There were only three of us left in the pool when the lights went out.",
  "The groundsman had painted the centre circle like a fried egg.",
  "Nobody warned me how heavy a wet rugby shirt could be.",
  "I couldn't get my fingers out of the bowling ball.",
  "Her first throw went further than the tape measure.",
  "The medal tasted of pennies when I bit it.",
]));

catalogue.add(...pack("drift","opening14","conversation","asking for help","warm",1,[
  "“Could you sit here while I open it?”",
  "“I need a lift and I can't tell you where until we're in the car.”",
  "“Can you make it look like I've been here all morning?”",
  "“Will you take my picture by the old sign?”",
  "“Would you mind holding the baby while I eat?”",
  "“Could you write down what I need to say at the counter?”",
  "“Could you tell me which one of these men is my father?”",
  "“Help me get this ring off before she comes back.”",
  "“I need you to stop me buying another boat.”",
  "“Will you wait until the lights come on upstairs?”",
  "“Do you know a word that rhymes with Denise?”",
  "“Can you come and listen to the noise my house is making?”",
  "“Would you show me how you tie that scarf?”",
  "“Could I borrow your accent for the audition?”",
  "“I want you to read it out loud, even the last bit.”",
  "“Do you have anything I can wear to meet a mayor?”",
  "“Could you call me Mum in front of the others?”",
  "“Can you teach me to dance by Saturday?”",
  "“Will you check the loft before you go?”",
  "“Please don't let me fall asleep on this bus.”",
]));

catalogue.add(...pack("drift","opening15","history","long journeys","dramatic",2,[
  "The horses knew the way to the coaching inn.",
  "I paid a boy to run ahead with news of the birth.",
  "The men at the ford took our flour in payment.",
  "We slept under the wagon with a wheel for a pillow.",
  "At each village our guide traded a silver spoon for fresh milk.",
  "The whole port came out to see the first steamship.",
  "My father put me on a train with a label round my neck.",
  "The captain had promised my mother calm seas.",
  "A lady in a travelling cloak asked me to hide her trunk.",
  "We could hear the camel bells long before we saw the caravan.",
  "A monk gave us shelter in the bell tower.",
  "By the third week at sea the biscuit tin was alive.",
  "Our mule refused to go another yard without the drummer.",
  "I crossed the frozen river in a borrowed pair of skates.",
  "They loaded the stagecoach by lantern light.",
  "The ferryman accepted my watch but gave me back the chain.",
  "I carried a map of every well between here and the capital.",
  "The porter remembered us from the summer before the war.",
  "At the toll gate my mistress pulled the veil over her face.",
  "The first ship to make it through the ice brought lemons.",
]));

catalogue.add(...pack("drift","opening16","crime","small thefts","tense",1,[
  "I saw my watch on the wrist of the man serving me coffee.",
  "She could get three bottles into the lining of her coat.",
  "The till was short by exactly the cost of a taxi home.",
  "A child on a scooter was making off with our gate.",
  "My neighbour had been taking a brick a day from the building site.",
  "They'd taken the whole bedroom carpet without moving the bed.",
  "I asked the thief to leave me my bus pass.",
  "He'd pulled a muscle lifting the cash machine.",
  "The church collection turned up in the office biscuit tin.",
  "The security guard was waiting for me by the grapes.",
  "Somebody had switched the labels on the paintings.",
  "I found my bicycle chained to a policeman's fence.",
  "She insisted she'd won the parrot in a raffle.",
  "They came to steal the copper pipes while we were in the bath.",
  "I could see the outline of a book under his shirt.",
  "Our getaway car was still on the ramp at the garage.",
  "She hid the pearls in a tube of toothpaste.",
  "The missing garden bench was visible from my upstairs window.",
  "I knew who'd taken the wallet because he'd left his own.",
  "The shopkeeper handed me the photograph without a word.",
]));

catalogue.add(...pack("drift","opening17","art","live audience","dramatic",1,[
  "Someone in the front row knew all my lines.",
  "My hand shook so hard the bow bounced off the strings.",
  "We heard the laughter through the dressing room wall.",
  "I took off my glasses so I wouldn't see the empty seats.",
  "The magician asked me to count his fingers.",
  "As the curtain rose a stagehand dropped to the floor beside me.",
  "I was meant to faint on the third gunshot.",
  "The piano was still on the motorway.",
  "Her high note set off an alarm in the car park.",
  "The judge put down his pen to listen.",
  "My father called out my childhood nickname from the stalls.",
  "For the encore we played the only other song we knew.",
  "A gust of wind carried my speech into the crowd.",
  "Our lead dancer walked on with a cast on his foot.",
  "Only the drummer noticed the small fire.",
  "I heard my own voice coming back at me a beat late.",
  "The clown wiped off his smile with the back of his hand.",
  "Half the audience got up to help with the scenery.",
  "I took my bow with my eyes shut.",
  "Someone threw a bouquet with a phone number tied to it.",
]));

catalogue.add(...pack("drift","opening18","seasons","hot afternoons","quiet",1,[
  "The seat belt buckle burned a square on my thigh.",
  "By three the whole family had moved into the cellar.",
  "A boy was selling cups of cold water at the traffic lights.",
  "We put the sheets in the freezer before bed.",
  "Even the flies seemed to be moving slowly.",
  "The tar stuck to the soles of our sandals.",
  "We sat with our feet in the paddling pool and waited for news.",
  "A single fan turned from desk to desk.",
  "The ice had melted before I got the glasses upstairs.",
  "We took the dog into the bank for the air conditioning.",
  "My uncle had a way of peeling a peach in one strip.",
  "The rails bent in the heat and we were stranded in a cutting.",
  "A wet towel hung over every window.",
  "The smell of hot pine needles filled the car.",
  "Nobody noticed the first drops of rain except the man washing his van.",
  "I watched a bead of sweat travel down the bride's back.",
  "The baker slept in the doorway with his hat over his face.",
  "We took our dinner plates outside and sat on the kerb.",
  "A little patch of shade moved across the playground.",
  "The sky went green just before the storm broke.",
]));

catalogue.add(...pack("drift","opening19","money","first purchases","ordinary",1,[
  "I asked the estate agent to leave us alone in the kitchen.",
  "He paid for the engagement ring in coins.",
  "We tried every mattress twice before choosing the cheapest.",
  "My daughter bought a trumpet with her birthday money.",
  "I spent my first pay packet on a coat I was afraid to wear.",
  "The seller asked if I'd ever ridden a horse before.",
  "I had enough for a ticket if I walked home.",
  "We stood in the empty shop imagining where the counter would go.",
  "I kept the receipt in case my mother didn't like the colour.",
  "For fifty pounds the piano came with a year's worth of lessons.",
  "I tried to look like a man who bought flowers every week.",
  "We split the cost of the van and argued over the keys.",
  "My first customer framed the invoice.",
  "He bought the blue dress without asking her size.",
  "I talked the dealer down until he started to cry.",
  "She let me take the puppy home on approval.",
  "We had the money for the paint or the brushes.",
  "I walked out of the shop with a suit and an invitation to dinner.",
  "The record cost more than the machine I played it on.",
  "At the auction I raised my hand to ask a question.",
]));

catalogue.add(...pack("drift","opening20","fantasy","creatures at home","strange",2,[
  "Our dragon slept with its nose in the coal scuttle.",
  "A tiny knight was trying to get into the cereal box.",
  "The mermaid insisted on a bath with a view.",
  "We had to tell the giant twice about taking his shoes off.",
  "The ghost kept putting my hair up while I slept.",
  "My familiar turned out to be a very old tortoise.",
  "A fairy had laid eggs in the sugar bowl.",
  "We found the werewolf curled up on the clean washing.",
  "The goblins downstairs were practising for their wedding.",
  "He'd made a little nest of banknotes for the money spider.",
  "A pair of wings hung on the peg beside my coat.",
  "Every mirror in the palace had a favourite child.",
  "Our house grew a new staircase whenever it got bored.",
  "I woke to the sound of a unicorn chewing the roses.",
  "The cat had started charging for advice.",
  "A troll lived under the footstool and collected lost socks.",
  "The witch next door needed to borrow a cup of thunder.",
  "My brother came down to breakfast with a second head.",
  "A small blue flame followed me home from the market.",
  "The phoenix chose my best hat for a nest.",
]));

catalogue.add(...pack("drift","opening21","work","trades","curious",1,[
  "The locksmith asked me to describe the key from memory.",
  "A good plasterer can hear when the wall is ready.",
  "The tailor had sewn a secret pocket into every jacket.",
  "She tuned the piano to the hum of the factory next door.",
  "Our plumber took one look at the ceiling and backed out.",
  "I knew the chair was older than the house by the shape of the nails.",
  "The chimney sweep brought down a child's wooden sword.",
  "He taught me to sharpen the blade on the bottom of a mug.",
  "The roofer could see straight into the mayor's garden.",
  "I laid the last tile with my initials underneath.",
  "The glassblower put a twist of green inside each bottle.",
  "My father cut diamonds at the kitchen table.",
  "She could spot a fake pearl with her front teeth.",
  "I was paid by the hour to untangle silver chains.",
  "The cobbler found a love letter under the insole.",
  "A wedding ring rolled out of the engine as I lifted the bonnet.",
  "The sign painter stepped back to check his spelling.",
  "I used to make wigs for women who wanted their old hair back.",
  "The clock repairer had a drawer full of tiny hands.",
  "He could mend almost anything if you left him alone with it.",
]));

catalogue.add(...pack("drift","opening22","community","local disputes","comic",1,[
  "The meeting began with a complaint about the chair I was sitting on.",
  "Somebody had been moving the village sign a few feet every night.",
  "Our choir split in two over the choice of hats.",
  "The petition to save the tree was nailed to the trunk.",
  "Both candidates for mayor arrived on the same tandem.",
  "The village hall had been booked for two rival dog shows.",
  "We formed a committee to decide who owned the apples.",
  "He painted his half of the fence right down the middle of a knot.",
  "The town crier had a sore throat and a list of grievances.",
  "A parking space appeared overnight in the middle of the green.",
  "We had a special fund for repairing the damage after the fête.",
  "The brass band refused to march behind the horses again.",
  "A man on the back row brought out a tape recording of the snoring.",
  "The library had banned three members of the reading group.",
  "My mother demanded a recount of the raffle tickets.",
  "The disputed hedge was now tall enough to block the church clock.",
  "Our street had two milkmen and very clear loyalties.",
  "The judge of the baking contest was related to every entrant.",
  "Someone had knitted a pair of trousers for the new statue.",
  "Nobody would admit to putting a gate across the cycle path.",
]));

catalogue.add(...pack("drift","opening23","relationships","life together","warm",1,[
  "He always turned my cup so the handle faced left.",
  "We made the bed around the sleeping dog.",
  "I could tell how her day had gone by the way she parked.",
  "My husband was teaching me the words to his school song.",
  "He warmed my gloves on the radiator before the early shift.",
  "We chose our wedding date to suit the tide.",
  "After twenty years he still asked before taking a chip.",
  "She had a special smile for the moment we got away from a party.",
  "I knew he'd been home because the knives were sharp.",
  "We kept a jar of loose change for trips to the sea.",
  "On rainy nights she read me the property pages.",
  "He called the children in to see me in my new dress.",
  "The dentist had started booking us in together.",
  "I found a shopping list in his pocket with my measurements on it.",
  "We held hands under the table through most of the meeting.",
  "She came out into the yard to hear the engine start.",
  "He'd picked all the green sweets out for me.",
  "We made a list of places we'd never go again.",
  "She cut my hair on the balcony while I read the scores aloud.",
  "We took the long route past the flat where we first lived.",
]));

catalogue.add(...pack("drift","opening24","future","ordinary inventions","curious",2,[
  "The delivery drone had picked up a stray kitten.",
  "My new glasses gave everyone the wrong name.",
  "We hired a machine to sort out the shed.",
  "The car wanted to stop and admire the view.",
  "His artificial hand was still under warranty.",
  "I ordered a copy of the smell of my old school.",
  "The baby monitor had learned to sing my daughter to sleep.",
  "A queue had formed at the public weather controls.",
  "We paid extra for a window that showed the real sky.",
  "The lift congratulated me on my promotion before my boss did.",
  "My coat was downloading a new pattern for the party.",
  "The neighbourhood robot had been elected unopposed.",
  "She printed a spare set of teeth for the journey.",
  "My grandmother still drove by hand on quiet roads.",
  "The fridge suggested we talk about my brother's visits.",
  "I could choose which part of the dream to keep.",
  "My boots knew the way back even after the avalanche.",
  "I asked the dentist to fit a compass in my new tooth.",
  "I'd been wearing my son's translation device all morning.",
  "Our new house arrived folded into the back of a lorry.",
]));

catalogue.add(...pack("drift","opening25","travel","cheap holidays","light",1,[
  "For an extra pound a night we could have a door.",
  "The children spent the ferry crossing looking for pirates.",
  "Our tent was the only one facing the wind.",
  "We got off the coach in a town with the right name.",
  "I ran into my manager in the queue for the water slide.",
  "My father refused to pay for a map of a place he could see.",
  "The hotel pool was full of local schoolchildren.",
  "We shared a balcony with a family of six.",
  "The travel agent had described the hill as a gentle slope.",
  "I woke up with the shape of a paperback on my chest.",
  "We had a perfect view of the sea from the top bunk.",
  "A single flip-flop came round on the luggage belt.",
  "The waiter brought out a fish bigger than our table.",
  "We joined a walking tour to get back to our car.",
  "My cousin spent the whole trip looking for a decent cup of tea.",
  "The shower took coins from a country we'd left yesterday.",
  "Every photograph of our honeymoon has the same man in the background.",
  "The first night we ate the emergency biscuits.",
  "Our souvenir snow globe had sprung a leak.",
  "I tried to get the sand out of our hire car with a toothbrush.",
]));

catalogue.add(...pack("drift","opening26","family","adulthood","reflective",1,[
  "My little sister picked me up from the airport in a police car.",
  "My sister asked when I was going to let my hair go grey.",
  "When Dad asked what I thought he waited for an answer.",
  "My son came home with a beard and a bag of dirty towels.",
  "I sat in the big chair for the first time.",
  "She called to tell me she'd changed her surname.",
  "At Christmas we had to ask which house the children meant.",
  "I showed Mum the tiny room where I'd started the business.",
  "My brother was the only person who still called me by my full name.",
  "The first time I paid for dinner my father checked the bill.",
  "I met my daughter for a drink after work.",
  "He'd grown into the suit we bought for his interview.",
  "I could hear my aunt in my voice when I said it.",
  "We took down the last of the glow stars from his ceiling.",
  "My parents went on holiday without leaving an emergency number.",
  "She'd learnt to cook the one thing I could never get right.",
  "I rang my son to ask what time he wanted me home.",
  "The nurse handed me the chart because my brother had asked her to.",
  "Our old high school was smaller than the warehouse where I worked.",
  "I carried my own sleeping child up the stairs I'd fallen down.",
]));

catalogue.add(...pack("drift","opening27","risk","out of place","tense",1,[
  "The passenger in my taxi knew the code for our gate.",
  "I was still in my dressing gown when the photographers arrived.",
  "Somewhere behind me a chair scraped across the empty stage.",
  "All the boats were pointing out to sea except ours.",
  "A man in our uniform was coming down the wrong side of the fence.",
  "My key turned smoothly in the lock of the house next door.",
  "There was fresh sawdust on the floor of the bank.",
  "She handed me a glass of water through the bars.",
  "I could see my coat on someone at the far end of the platform.",
  "The new waiter wore a wedding ring on a chain round his neck.",
  "The unmarked car in my driveway had a baby seat in the back.",
  "The driver kept both hands in his pockets.",
  "A torch flashed twice from inside the sealed tunnel.",
  "Someone had put clean sheets on the bed in the abandoned house.",
  "The hotel clerk gave me the room key I'd handed in ten years ago.",
  "There was a small neat hole in the centre of the windscreen.",
  "I saw a face at the window halfway up the water tower.",
  "The music stopped on every floor except the basement.",
  "He came to the door carrying a suitcase full of snow.",
  "In the middle of the runway stood a table set for two.",
]));

catalogue.add(...pack("drift","opening28","friendship","unexpected news","curious",1,[
  "“I've just seen your brother on a cooking show.”",
  "“We're going to need a much bigger cage.”",
  "“You know that woman I said I'd never work for again?”",
  "“Your dad's outside teaching my mum to ride a motorbike.”",
  "“I think I've bought a lighthouse.”",
  "“There's a busload of people here to see the fountain.”",
  "“The little one can read now, so watch what you write.”",
  "“I got the job. Where exactly is Belfast?”",
  "“You'll never guess who just asked me for directions to your house.”",
  "“The band wants us back for one night.”",
  "“Your shed has made the front page.”",
  "“Apparently we've been invited to name the bridge.”",
  "“Remember that poem you wrote on the train?”",
  "“I've got two tickets and a spare pair of wellies.”",
  "“You were right about the noise in the piano.”",
  "“There's a parcel waiting for you at the swimming pool.”",
  "“The old team is getting together for his birthday.”",
  "“You're going to be an aunt twice over.”",
  "“The man who bought our van wants to meet you.”",
  "“They found the time capsule under the new classrooms.”",
]));
