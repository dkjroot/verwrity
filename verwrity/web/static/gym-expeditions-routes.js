// A list in place of a stage is a fork. The writer chooses while still at
// the previous stop. Only the chosen stage sees the artefact and its rules.
export function branchingJourneys({free,list,talk,chase}) {
  const path=(name,relic,effect,stage)=>({name,relic,effect,stage});
  const short=(question,budget)=>({...free(question),budget});
  const dice=(question,...twists)=>({...free(question),twists});
  const quiet=question=>({...chase(question),quiet:true});
  return [
    {
      name:"The last lighthouse",
      teaser:"The lamp has been dark for fifty years. Tonight it answers a ship.",
      stages:[
        list("Three things washed up below an abandoned lighthouse.",3),
        [
          path("Lantern room","Time machine","Fifty years earlier",
            free("Write the keeper’s last log entry. Why did they turn off the light?")),
          path("Tidal cave","Black feather","Something below can hear you",
            talk("Nell hears a second voice copying her. Make it say something she hasn’t said yet.","Nell","Echo")),
          path("Offshore","Mirror","See the coast from the ship",
            list("Five things that make the crew doubt the lighthouse is real.")),
        ],
        free("The light comes on. A ship signals back. Write the message."),
        [
          path("Keep watch","Broken clock","The tide stops rising",
            quiet("The ship is standing upright on the seabed. Describe who walks ashore.")),
          path("Launch the boat","Storm glass","Ninety seconds before landfall",
            chase("The ship is heading for the rocks. Write the rescue.")),
        ],
      ],
    },
    {
      name:"The art of the theft",
      teaser:"A portrait disappears while the entire gallery is looking at it.",
      stages:[
        free("Describe the portrait just before it disappears."),
        list("Three reasons nobody raised the alarm.",3),
        [
          path("Security office","Mirror","The guard is the thief",
            talk("Mina must persuade Leo to replay the wrong recording.","Mina","Leo")),
          path("Restoration room","Loaded dice","Choose what goes wrong",
            dice("Hide the portrait before the gallery closes.",
              "The paint is still wet.","The sitter starts shouting.","The buyer arrives with a police escort.")),
        ],
        free("The frame is still on the wall. What has appeared inside it?"),
        [
          path("Auction house","Fool’s crown","The original was worthless",
            talk("Vera tries to sell Hugh the empty frame for a million pounds.","Vera","Hugh")),
          path("Front page","Shrinking ray","Twelve words become six",
            short("Write tomorrow’s headline in six words.",6)),
          path("Fire exit","Black feather","Someone else wants the frame",
            chase("Get the frame out of the building before the other thief catches up.")),
        ],
      ],
    },
    {
      name:"A voice from tomorrow",
      teaser:"A radio phone-in takes a call from the next morning.",
      stages:[
        talk("Jo hosts a midnight phone-in. Kit is calling from tomorrow. Make Jo believe it.","Jo","Kit"),
        [
          path("News desk","Shrinking ray","Twenty words become ten",
            short("Write Kit’s warning as a ten-word news bulletin.",10)),
          path("Archive","Time machine","The same call came in thirty years ago",
            free("Describe the moment Jo recognises a voice on the old tape.")),
        ],
        list("Three ways the station could change tomorrow.",3),
        free("A second call contradicts the first. Write the caller’s opening words."),
        [
          path("Stay on air","Loaded dice","Choose the interruption",
            dice("Write the last minute before sunrise.",
              "The studio door locks.","Every phone rings at once.","Jo’s own voice takes over the broadcast.")),
          path("Cut the signal","Broken clock","One minute lasts as long as you need",
            quiet("The clocks stop. What does Jo do in the silence?")),
        ],
        free("Morning arrives. Describe the first thing that’s different."),
      ],
    },
    {
      name:"The dragon’s pension",
      teaser:"A dragon wants to retire. The village still owes it six hundred years’ pay.",
      stages:[
        list("Five jobs the village dragon has done for free."),
        [
          path("Town hall","Fool’s crown","The mayor is terrified of paperwork",
            talk("Flint wants a pension. Mayor Moss must keep Flint from setting fire to the forms.","Flint","Mayor Moss")),
          path("Treasury","Loaded dice","Choose a financial disaster",
            dice("Explain why the dragon’s pension fund is empty.",
              "The coins have hatched.","The auditor ate the evidence.","The kingdom was sold on Tuesday.")),
          path("Dragon’s cave","Mirror","Write as the dragon",
            free("Write your resignation letter to the village council.")),
        ],
        list("Three things the village offers instead of money.",3),
        [
          path("Accept the offer","Time machine","A century later",
            free("Describe the dragon’s first peaceful day off.")),
          path("Call a strike","Black feather","Winter starts tomorrow",
            free("The dragon refuses to light another fire. Describe the village at breakfast.")),
        ],
      ],
    },
    {
      name:"The overnight bus",
      teaser:"The driver counts twelve passengers. Only eleven got on.",
      stages:[
        free("Describe the bus station just before the last departure."),
        list("Three things you notice about the extra passenger.",3),
        [
          path("Back seat","Mirror","You’re the extra passenger",
            free("Explain why nobody saw you get on.")),
          path("Driver’s cab","Black feather","No one remembers the last stop",
            talk("Ruth wants the bus to stop. Dev refuses to open the doors.","Ruth","Dev")),
        ],
        free("The bus passes a sign for a place that no longer exists. What does it say?"),
        [
          path("Get off","Broken clock","The bus will wait",
            quiet("Follow the extra passenger. Where do they lead you?")),
          path("Stay aboard","Shrinking ray","Sixteen words become eight",
            short("Write the driver’s final announcement in eight words.",8)),
          path("Take the wheel","Storm glass","The road is disappearing",
            chase("Write the last mile before the road runs out.")),
        ],
      ],
    },
  ];
}
