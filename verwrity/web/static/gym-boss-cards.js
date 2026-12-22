import { catalogue, pack } from "./gym-catalogue.js";

// Each Hydra has three heads. Match the highlighted words only, with no
// guesses about other words in the rewrite or how the writer used them.
function deck(name,id,family,subject,tone,cards) {
  catalogue.add(...pack(name,name+id,family,subject,tone,2,cards));
}
deck("hydra",1,"intrigue","crime","dramatic",[
  "The guard nodded |sleepily|. I smiled |innocently| and walked |briskly| past.",
  "He spoke |softly|, looked |nervously| at his watch and |suddenly| ran.",
  "The judge sighed |wearily|. The twins exchanged glances |briefly| and |simultaneously| confessed.",
  "I |accidentally| dropped the knife. The chef stared |coldly| and backed away |slowly|.",
  "She |quickly| read the note, |carefully| folded it and |calmly| swallowed it.",
  "A door closed |quietly|. The clock ticked |loudly|. The dog barked |frantically|.",
  "We were |perfectly| safe. Then the van turned |sharply| and the doors flew |violently| open.",
  "He |politely| asked for a receipt. The robber laughed |disbelievingly| and |promptly| obliged.",
  "I |immediately| recognised the handwriting. I looked |closely| and |reluctantly| called my brother.",
  "The safe opened |easily|. The diamonds sparkled |brightly|. The alarm wailed |endlessly|.",
  "Every witness described the car |differently|. They all |clearly| remembered the driver |perfectly|.",
  "The detective stared |intently| at the corpse. A phone buzzed |faintly|. The corpse |hastily| answered.",
]);
deck("hydra",2,"family","home","ordinary",[
  "Dad laughed |awkwardly|, wiped the table |vigorously| and changed the subject |abruptly|.",
  "My sister |always| arrives |early| and leaves |mysteriously| before we wash up.",
  "She |rarely| calls. Today she rang |twice| and spoke |cheerfully| to the cat.",
  "I |desperately| wanted to help. I smiled |weakly| and sat |uselessly| on the stairs.",
  "They moved |silently| through the nursery. The baby was sleeping |peacefully|. I sneezed |explosively|.",
  "Grandad |proudly| showed us the pond. We |duly| admired it. Then he fell |gracefully| in.",
  "They argued |bitterly|, ate |hurriedly| and |eventually| agreed to cancel Christmas.",
  "The soup bubbled |gently|. Mum listened |patiently| and |finally| told me her side.",
  "He opened the box |eagerly|. She looked |anxiously| at me. I |firmly| shook my head.",
  "She |absently| picked up a sock and |thoughtfully| examined it. He |uncomfortably| adjusted his tie.",
  "Dad |secretly| learnt to dance. Mum watched |fondly| as he spun |wildly| past the fridge.",
  "I |confidently| handed him the keys. He looked |blankly| at me and |wordlessly| showed me the lock.",
]);
deck("hydra",3,"adventure","fantasy","strange",[
  "The knight rode |boldly| into battle. His horse turned |swiftly| and |sensibly| headed for home.",
  "The door creaked |ominously|. A ghost waved |shyly| and |apologetically| asked for directions.",
  "The queen smiled |sweetly|, waved |regally| and |casually| ordered my execution.",
  "He |skilfully| drew a circle. The demon winked |playfully| and stepped |effortlessly| over it.",
  "The children flew |happily| over the roofs. Their parents ran |breathlessly| below, shouting |angrily|.",
  "I |vaguely| remembered the spell. I pronounced it |badly|. The mountain shifted |slightly|.",
  "The giant knelt |clumsily| beside the kitten and |tenderly| scratched its back. It purred |contentedly|.",
  "The broom rose |unsteadily|, banked |steeply| and vanished |completely| into a cloud.",
  "She |furiously| rubbed the lamp. The genie yawned |rudely| and |crossly| demanded breakfast.",
  "The door was |beautifully| carved. The key fitted |snugly|. The hinges were |unfortunately| imaginary.",
  "I rode |blindly| through the forest. The trees whispered |urgently| and |helpfully| stepped aside.",
  "The paintings |usually| behaved |impeccably|. Today they were |openly| fighting.",
]);

deck("exposition",1,"family","past","serious",[
  "Two brothers clear a flat. One of them grew up here. The other didn’t.",
  "A father has forgotten his daughter’s name for the first time.",
  "The person collecting the children has been away for seven years.",
  "The bride’s parents haven’t spoken since the day she was born.",
  "A grandchild has just found out who wrote the letters from Santa.",
  "Two teenagers are related. One family kept it a secret.",
  "The family dog recognises a visitor nobody remembers.",
  "Someone has sold the kitchen table to pay for the honeymoon.",
  "There are two versions of the last conversation with Mum.",
  "The birthday cake is for a child who would have turned thirty.",
  "A new neighbour used to deliver bad news to this family.",
  "A foster parent has come to watch a first driving lesson.",
]);
deck("exposition",2,"work","secrets","dramatic",[
  "The apprentice owns the company. The foreman doesn’t know.",
  "A surgeon is about to operate on an old rival.",
  "A newspaper editor knows the photograph has been altered.",
  "The waiter understands the language the diners are speaking.",
  "A museum guide has seen this painting in a friend’s bedroom.",
  "The pilot is afraid of flying over water.",
  "The stand-in actor knows the missing star is in the audience.",
  "A prison officer has borrowed money from a prisoner.",
  "The person interviewing for the job fired the interviewer last year.",
  "The electrician knows exactly why the lights went out during the vote.",
  "A librarian recognised the author of an anonymous memoir.",
  "A banker and a cleaner were once in the same band.",
]);
deck("exposition",3,"speculation","rules","strange",[
  "Nobody in this town is allowed to dream on a Sunday.",
  "A passenger has brought a living star through customs.",
  "People here rent extra years from their younger relatives.",
  "The astronauts can hear every word spoken in their childhood homes.",
  "Two ghosts share a hotel room with a guest who can hear them.",
  "The city moves overnight. A couple has lost its street.",
  "The moon is about to be switched off for repairs.",
  "A witness has already lived through the trial twice.",
  "Newlyweds have to exchange one childhood memory.",
  "The oldest dragon in the valley is allergic to gold.",
  "Everyone came back from the future a day too early.",
  "A town has voted to keep its volcano a secret.",
]);

deck("plothole",1,"intrigue","evidence","dramatic",[
  "The murder weapon is still sealed in its original packaging.",
  "The only witness was asleep in a soundproof room.",
  "The stolen painting is visible in every frame of the security footage.",
  "The victim withdrew cash an hour after the funeral.",
  "The ransom note was written on the inside of a wedding ring.",
  "The detective takes a call on a phone with no battery.",
  "The killer left footprints in snow that fell the following morning.",
  "Three guests sat in the same seat throughout the concert.",
  "The burglar used a code chosen after the break-in.",
  "The wrong person is in every family portrait except the stolen one.",
  "The hostage recognises a kidnapper by a voice they’ve never heard.",
  "The ferry sank in deep water. Nobody got wet.",
]);
deck("plothole",2,"travel","impossible journeys","light",[
  "The cyclist wins the race without crossing the finish line.",
  "She loses her suitcase at the airport and unpacks it on the plane.",
  "They leave the island by car. There’s no bridge, tunnel or ferry.",
  "The expedition reaches the summit before its own advance party.",
  "The night train has no stops. Half the passengers change at midnight.",
  "The empty taxi takes three fares on the way back to the garage.",
  "The ship has sailed for a year. The anchor never left the harbour.",
  "Our guide leads us home using a map of a different country.",
  "The driver takes the first exit twice and never turns round.",
  "The sea is calm. A lifeboat ends up on a church roof.",
  "A runner misses the start by a week and finishes on time.",
  "The lift goes straight from the cellar to the roof of the next building.",
]);
deck("plothole",3,"adventure","magic","strange",[
  "The curse kills anyone who speaks the warning. Everyone knows the tune.",
  "The last witch in the world attends a witches’ convention.",
  "The hero is immune to fire. A candle burns his hand.",
  "The palace has no windows. The prince escapes through one.",
  "The ghost casts a shadow only when the lights are out.",
  "The oracle never lies. Both armies were promised victory.",
  "The magic sword obeys only its maker. A stranger commands it.",
  "The king banishes all birds. The palace still receives messages by pigeon.",
  "The portal only opens from the other side. The first explorer returns.",
  "The hero cuts off the dragon’s only head. The dragon says thank you.",
  "The kingdom has no water. Its main export is fresh fish.",
  "Anyone who looks at the tower forgets it. Every tourist draws it.",
]);
