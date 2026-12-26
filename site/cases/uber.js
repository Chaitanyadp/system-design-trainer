// Uber. The format is described in CLAUDE.md.
// The messages of a good solution are used twice: in Watch and in Decide. m: the message, c: the caption.
const NEARBY = [
  { m: "theo>gate:I'm at this spot", c: "Theo's app sends his position." },
  { m: "gate>near:Theo is in area 27", c: "He's noted in that area." },
  { m: "mia>ride:A ride home, please", c: "Mia asks from the station." },
  { m: "ride>near:Who's in area 27 and around it?", c: "Only 19 small areas are read." },
  { m: "near>ride:14 drivers", c: "Everyone else is far away." }
];
const POSITIONS = [
  { m: ["theo>gate:I'm here", "theo>gate:Now I'm here", "theo>gate:And now here"], c: "A new position every 4 seconds." },
  { m: "gate>track:Every position goes into the stream", c: "One after the other." },
  { m: "track>near:Keep only the latest one", c: "The old one is overwritten." },
  { m: "near!:Theo: area 27, then area 28", c: "He drives, so his area changes." }
];
const PAIRS = [
  { m: "ride>match:Jon wants a car, area 28", c: "Jon asks first." },
  { m: "mia>ride:A ride home, please", c: "Mia asks two seconds later." },
  { m: "ride>match:Mia wants a car, area 27", c: "Both wait for the next round." },
  { m: "match>near:Who's free around there?", c: "Every 3 seconds." },
  { m: "near>match:Theo, Ana and 12 more", c: "With their positions." },
  { m: "match!:Ana takes Jon, Theo takes Mia", c: "4 minutes of waiting for each." }
];
const OFFER = [
  { m: "match>hold:Hold Theo for Mia, 10 seconds", c: "Only works if nobody holds him." },
  { m: "match>gate:Send Theo the offer", c: "The hold worked." },
  { m: "gate>theo:To the station, 4 minutes?", c: "He has 10 seconds." },
  { m: "theo>gate:Yes", c: "He taps." },
  { m: "gate>match:Theo says yes", c: "The answer comes back." },
  { m: "match>ride:Theo drives Mia", c: "The matcher reports it." },
  { m: "ride!:Both still free? Then save", c: "The final check, in one step." }
];
const STEPS = [
  { m: "ride>trips:Mia: a driver is on the way", c: "Each step is saved first." },
  { m: "theo>gate:She's in the car", c: "Theo taps." },
  { m: "gate>ride:She's in the car", c: "The tap is a request." },
  { m: "ride>trips:Mia: driving", c: "The next step is saved." },
  { m: "theo>gate:Arrived", c: "He taps in the garage." },
  { m: "gate>ride:Arrived", c: "It comes once there's network." },
  { m: "ride>trips:Mia: finished, $14.20", c: "Only now is there a bill." }
];
const PUSH = [
  { m: "theo>gate:I'm here", c: "Theo's position." },
  { m: "gate>track:Every position goes into the stream", c: "As before." },
  { m: "track>gate:This one is for Mia's phone", c: "His ride is noted on it." },
  { m: "gate>mia:Your car, 3 minutes away", c: "Pushed to her, unasked." },
  { m: "gate>mia:Your car, 2 minutes away", c: "The next one." }
];
const PRICE = [
  { m: "near>price:Area 27: 6 free cars", c: "Counted every minute." },
  { m: "ride>price:Area 27: 40 people ask", c: "Also counted." },
  { m: "price!:The price is 1.6 times as high", c: "More demand than cars." },
  { m: "price>ride:$22.70, good for 5 minutes", c: "The offer for Mia." },
  { m: "ride>trips:Save: $22.70, until 6:05", c: "It's written down." },
  { m: "ride>mia:It costs $22.70. OK?", c: "She sees it before." },
  { m: "mia>ride:Yes", c: "Now it's fixed." }
];

CASE({
  id: "uber",
  name: "Uber",
  prompt: "Design an app like Uber: people ask for a ride, and within seconds a driver who's close by is on the way.",
  plain: true, // the long form: captions, longer labels and texts
  pitch: 132,

  /* ---------- 1. Clarify ---------- */
  pick: 5,
  questions: [
    { q: "How often do drivers send their position?", key: true,
      a: "Every 4 seconds, as long as the app is on.",
      why: "That's far more than all the rides together. It decides where positions are kept." },
    { q: "How fast does a rider need a driver?", key: true,
      a: "Within half a minute. The car should be there in a few minutes.",
      why: "So there's time to compare for a few seconds. You don't have to take the first car that comes up." },
    { q: "May two riders get the same driver?", key: true,
      a: "Never. That would be worse than waiting a little longer.",
      why: "So at one point in the design, exactly one ride may win a driver." },
    { q: "Does the price change with demand?", key: true,
      a: "Yes, but the rider sees it before, and then it's fixed.",
      why: "So a price has to be kept, and still hold when everything around it has changed." },
    { q: "Do riders see the car on the map?", key: true,
      a: "Yes, the whole time while it's coming.",
      why: "Then new positions have to reach one certain phone, every few seconds." },
    { q: "How many cities?", key: false,
      a: "600, on all continents.",
      why: "A useful fact: nobody in Lisbon needs a driver from Denver. So it's easy to split." },
    { q: "Do people also share a car?", key: false,
      a: "Not in the first version.",
      why: "Good to leave out. One car with one rider is hard enough." },
    { q: "Who works out the route?", key: false,
      a: "We have a map service. It tells us how long a drive takes.",
      why: "It's a large topic of its own. Here you only ask it for minutes." }
  ],

  /* ---------- 2. Size ---------- */
  size: {
    title: "The positions are the load, not the rides",
    intro: "A driver's app sends its position again and again, also when nobody needs a ride. Compare the first two numbers.",
    inputs: [
      { k: "drivers", label: "Drivers online at once", min: 1000, max: 5000000, step: 1000, val: 1000000, f: v => ABOUT(v) },
      { k: "every", label: "Seconds between positions", min: 1, max: 30, step: 1, val: 4, f: v => String(v) },
      { k: "rides", label: "Rides a day", min: 10000, max: 60000000, step: 10000, val: 20000000, f: v => ABOUT(v) }
    ],
    out: [
      { f: v => ABOUT(Math.round(v.drivers / v.every)), t: "positions arrive each second" },
      { f: v => ABOUT(Math.max(1, Math.round(v.rides / 86400 * 3))), t: "rides are asked for each second, at the busiest moment" },
      { f: v => { const mb = v.drivers * 100 / 1e6; return mb < 1 ? mb.toFixed(1) + " MB" : ABOUT(Math.round(mb)) + " MB"; }, t: "for the latest position of every driver" }
    ],
    say: v => `${ABOUT(v.drivers)} drivers with a position every ${v.every === 1 ? "second" : v.every + " seconds"} are ${ABOUT(Math.round(v.drivers / v.every))} writes a second. ${ABOUT(v.rides)} rides a day are ${ABOUT(Math.max(1, Math.round(v.rides / 86400 * 3)))} a second at the busiest moment, if that's three times the average. So nearly all of the load comes from positions. But only the latest one counts. With 100 bytes each, all of them together take ${v.drivers * 100 / 1e6 < 1 ? "less than one MB" : ABOUT(Math.round(v.drivers * 100 / 1e6)) + " MB"}. That fits into the memory of a laptop. So positions belong into memory, and rides into a database.`,
    more: v => [
      `If every position were kept for a year, with 100 bytes each, that would be ${ABOUT(Math.max(1, Math.round(v.drivers / v.every * 86400 * 365 * 100 / 1e12)))} TB. So I only keep those of real rides.`,
      `If each ride keeps a car busy for 20 minutes, ${ABOUT(Math.max(1, Math.round(v.rides / 86400 * 3 * 1200)))} cars are on a ride at the busiest moment. That has to be fewer than the drivers online.`,
      "The three times the average is a guess. Friday night and rain at the same time can be more, but then only in one city."
    ]
  },

  /* ---------- Diagram ---------- */
  nodes: [
    { id: "mia", k: "caller", c: 0, r: 1, t: ["Mia"], from: 0 },
    { id: "ride", k: "service", c: 1.4, r: 1, t: ["Ride", "service"], from: 0 },
    { id: "all", k: "store", c: 2.8, r: 1, t: ["Table of", "drivers"], from: 0, to: 0 },
    { id: "gate", k: "service", c: 4.2, r: 1, t: ["Open", "connections"], from: 0 },
    { id: "theo", k: "caller", c: 5.5, r: 1, t: ["Theo and", "other drivers"], s: "online", from: 0 },
    { id: "near", k: "store", c: 2.8, r: 0, t: ["Drivers", "by area"], from: 1 },
    { id: "track", k: "queue", c: 4.2, r: 0, t: ["Position", "stream"], from: 2 },
    { id: "match", k: "worker", c: 2.8, r: 1, t: ["Matcher"], from: 3 },
    { id: "hold", k: "store", c: 2.8, r: 2.15, t: ["Who has", "an offer"], s: "one at a time", from: 4 },
    { id: "trips", k: "store", c: 1.4, r: 2.15, t: ["Rides"], s: "each step", from: 5 },
    { id: "price", k: "service", c: 1.4, r: 0, t: ["Prices"], from: 7 }
  ],
  edges: [
    ["mia", "ride"], ["gate", "theo"], ["ride", "all", { to: 0 }], ["gate", "all", { to: 0 }],
    ["ride", "near", { r: "hvh", from: 1, to: 2 }], ["gate", "near", { r: "vh", from: 1, to: 1 }], ["ride", "gate", { from: 1, to: 2 }],
    ["gate", "track"], ["track", "near"], ["near", "match"], ["ride", "match"], ["match", "gate"], ["match", "hold"],
    ["ride", "trips"], ["gate", "mia", { r: "under", my: 396, from: 6 }], ["near", "price"], ["price", "ride"], ["gate", "ride", { r: "over", my: 102, from: 3 }]
  ],

  /* ---------- Tap a part ---------- */
  parts: {
    mia: { job: "Stands in the rain at the station, and wants to go home." },
    theo: { job: "One of a million drivers who are online. His app sends his position every 4 seconds, and shows offers for 10 seconds." },
    gate: { job: "Keeps a connection open to each app. Positions come in through it, and offers and news go out.",
      gone: "The apps connect again within seconds, through another copy. Rides that have started go on.", hurts: ["theo", "mia"] },
    ride: { job: "Knows each ride from the first tap to the bill, and decides which step may come next.",
      gone: "No new rides. Those on the road go on, and the app sends what's missing later.", hurts: ["mia"] },
    near: { job: "The latest position of each driver, in memory, sorted by small areas on the map, and whether he's on a ride. A driver who's silent for 30 seconds is dropped.",
      gone: "Nobody is found for a few seconds. Then it's full again, because every driver sends a new position.", hurts: ["match", "price"] },
    track: { job: "A stream of all positions, for each driver in the right order. The area map reads it, and so does the ride that a driver is on right now.",
      gone: "Positions get old. After 30 seconds without news, drivers are no longer offered.", hurts: ["near"] },
    match: { job: "Collects requests in one part of the city for a few seconds, and finds out who should drive to whom.",
      gone: "Another copy takes over this part of the city, and asks the ride service who still has no driver. If a yes got lost, the app sends it again. Should the old copy wake up, both make offers, but the hold and the ride let only one through.", hurts: ["ride"] },
    hold: { job: "For each driver, whether an offer is open right now, for which ride, and until when. All matchers of a city use the same one.",
      gone: "For a moment, nobody gets a new offer. If it comes back empty, Theo may get two offers at once. But only one yes counts, because the ride checks it again.", hurts: ["match"] },
    trips: { job: "Every ride with its state, its price and its driver. This is what the bill is made from, so nothing may get lost here.",
      gone: "A second copy that has everything takes over within a minute. Until then, no ride can begin.", hurts: ["ride"] },
    price: { job: "Compares for each area how many people want a ride and how many cars are free. Makes a price from it that's good for 5 minutes.",
      gone: "The normal price holds, without an extra charge.", hurts: ["ride"] }
  },

  /* ---------- Watch ---------- */
  watch: [
    { t: "Ask all drivers how far away they are", step: 0, on: ["mia", "ride", "all", "gate", "theo"],
      say: "Mia stands at the station in the rain and wants to go home. A table has the position of every driver. To find who's close, the database works out the distance to a million cars, most of them on other continents.",
      go: [{ m: "theo>gate:I'm at this spot", c: "Theo's app sends his position." },
        { m: "gate>all:Save: Theo is here", c: "A row in one big table." },
        { m: "mia>ride:A ride home, please", c: "Mia asks from the station." },
        { m: "ride>all:Who's within 2 km?", c: "The table has no idea of 'close'." },
        { m: "all!x:Works out 1,000,000 distances", c: "One for every driver." },
        { m: "mia!:Mia waits in the rain", c: "Far too slow." }],
      why: "Nearly all of that work is for cars that could never help her.",
      tell: "Comparing with every driver doesn't scale, so I need a spatial index.",
      m: ["Drivers looked at", "1,000,000"] },
    { t: "A map made of small areas", step: 1, on: ["near"], off: ["all"],
      say: "Now the map is cut into <b>hexagons</b>, six-sided areas about a kilometer across. Each driver is noted in the one he's in. Mia is in number 27. So only that one and the 18 around it have to be looked at.",
      go: NEARBY,
      why: "The area number can be worked out from a position, so finding neighbours is a short lookup.",
      tell: "I index drivers by grid cell, and search the rider's cell and its rings.",
      m: ["Drivers looked at", "14"] },
    { t: "250,000 positions a second", step: 2, on: ["track"],
      say: "A million drivers send their position every 4 seconds. Nobody needs old ones to find a car. So all of them go into a <b>stream</b>, a line that's read in order, and only the latest is kept, in memory. If that's lost, it's back in 4 seconds.",
      go: POSITIONS,
      why: "Data that's worthless after 4 seconds doesn't need a database.",
      tell: "Latest locations live in memory, fed by a stream partitioned by driver.",
      m: ["Rows changed in a database", "0"] },
    { t: "Wait three seconds, choose better", step: 3, on: ["match"],
      say: "Jon asked two seconds before Mia, and Theo is closest to both. If Jon takes him, Jon waits 3 minutes and Mia 11 for Ana, so 14 together. So a <b>matcher</b> collects requests for three seconds, gets real driving times, and picks the pairs with the least waiting in total.",
      go: PAIRS,
      why: "Looking at several requests together beats serving them one by one.",
      tell: "I batch requests for a few seconds and solve them as an assignment problem.",
      m: ["Jon and Mia together", "8 minutes, not 14"] },
    { t: "Ten seconds for Theo", step: 4, on: ["hold"],
      say: "Before Theo gets the offer, his name is <b>held</b> for this ride for ten seconds. Nobody else can offer him anything in that time. After his yes, the ride checks that both are still free. If he doesn't answer, the hold runs out.",
      go: OFFER,
      why: "Only one offer is open for a driver, and nothing stays locked forever.",
      tell: "A short lease with an expiry holds the driver, and the ride confirms atomically.",
      m: ["Open offers for Theo", "1"] },
    { t: "A ride has a fixed order", step: 5, on: ["trips"],
      say: "A ride goes through fixed steps: asked, on the way, driving, finished. Every step is saved before anybody hears about it. In the parking garage, Theo's app has no network. It keeps 'arrived' and sends it later.",
      go: STEPS,
      why: "A message that comes late or twice can't move the ride backwards or bill it again.",
      tell: "The ride is a state machine on the server, and repeated events are ignored.",
      m: ["Bills for this ride", "exactly 1"] },
    { t: "Mia sees the car", step: 6, on: [],
      say: "While Theo drives to the station, his positions also go to exactly one more phone, Mia's. Her app doesn't ask for them. They're <b>pushed</b> through a connection that stays open. In between, the app lets the car glide along the road.",
      go: PUSH,
      why: "One update every 4 seconds goes to the one person who needs it.",
      tell: "I push driver locations over a persistent connection to that ride's rider only.",
      m: ["Questions from Mia's app", "0"] },
    { t: "It rains, and everybody wants to go home", on: ["price"],
      say: "The next evening, it rains. 40 people want a car in area 27, and 6 are free. So the price goes up: some people wait, and more drivers come. The price Mia sees is saved, and holds for 5 minutes.",
      go: PRICE,
      why: "Demand is spread out, and nobody is surprised by the bill.",
      tell: "Surge is computed per cell, and the quote is locked for a few minutes.",
      m: ["The price she pays", "the one she saw"] }
  ],

  /* ---------- 3. Decide ---------- */
  decisions: [
    { id: "near", short: "Who's close by",
      ask: "Mia is at the station. A million drivers are online. How do you find those within about two kilometers?",
      opts: [
        { t: "Work out the distance to each driver", red: ["all", "ride"],
          go: [{ m: "mia>ride:A ride home, please", c: "Mia asks." },
            { m: "ride>all:Who's within 2 km?", c: "The table is asked." },
            { m: "all!x:Works out 1,000,000 distances", c: "One for every driver." },
            { m: "all>ride:14 drivers", c: "Nearly all the work was wasted." }],
          fx: "For one town with 500 cars, that's the best way: it's three lines, and takes less than a millisecond. But here it's a million comparisons for each request. With nearly 700 requests a second, that's almost 700 million each second. Nearly all of it is for cars in other countries." },
        { t: "An index on latitude, and one on longitude", red: ["all"],
          go: [{ m: "ride>all:Who has a latitude like Mia's?", c: "One direction." },
            { m: "all!:A strip around the whole world", c: "Thousands of drivers." },
            { m: "ride>all:And a longitude like hers?", c: "The other direction." },
            { m: "all!x:A second strip to compare", c: "Still far too many." }],
          fx: "That's what most people think of first. But an ordinary index only knows one direction. It finds all drivers in a strip of 4 km that goes around the whole world, and then has to look through those. In a large city, that's thousands. And there's a new position every 4 seconds, so the index changes all the time." },
        { t: "Divide the map into small areas, and note who's in which", best: true,
          go: NEARBY,
          fx: "From a position, you can work out the number of its area directly. Each area has a list of its drivers. So a search is 19 short lists: Mia's own area and two rings around it. The rings matter, because Mia may stand at the edge, with the closest car across the street." }
      ],
      beats: [
        "Close by is a question about two directions, and an ordinary index only has one.",
        "So I'd cut the map into areas of about a kilometer. Each has a number and a list of drivers. I look at hers and at the two rings around it.",
        "One size doesn't fit everywhere. At the airport there are 300 cars in one area, and in a village none in 19. So if I find too few, I go on to larger areas.",
        "For places that don't move, such as restaurants, I'd let a database with a map index do it."
      ],
      real: { t: "Uber built its own grid for this, called H3, and gave it away for free. It uses hexagons, because all six neighbors are equally far away. With squares, the ones at the corners are farther.", u: "https://www.uber.com/us/en/blog/h3/" } },

    { id: "where", short: "Keep positions",
      ask: "250,000 positions arrive every second. Where do you put them?",
      opts: [
        { t: "Into the database, one row for each driver", red: ["near", "gate"],
          go: [{ m: "theo>gate:I'm at this spot", c: "A position." },
            { m: "gate>near:Save: Theo is here", c: "A row is changed." },
            { m: "near!:250,000 rows change a second", c: "With their indexes." },
            { m: "near!x:Writes pile up", c: "The database can't keep up." }],
          fx: "Then positions are as safe as everything else, and there's only one system. But each one changes a row, and often the index for the map, too. 250,000 changes a second need dozens of machines. And all that care is for a number that's worthless after 4 seconds." },
        { t: "Into the database, but only every 30 seconds", red: ["near", "mia"],
          go: [{ m: "theo>gate:I'm at this spot", c: "A position." },
            { m: "gate!:Not saved yet", c: "Only every 30 seconds." },
            { m: "gate>near:Theo, as of 30 seconds ago", c: "Already old." },
            { m: "near!x:He's 300 meters further", c: "The wrong car is offered." }],
          fx: "That's an eighth of the work, and for drivers who are parked it's a good idea. But in 30 seconds, a car in the city drives 300 meters, and may have passed the bridge. The matcher sends cars that are no longer close, and Mia sees one that jumps." },
        { t: "Into memory, only the latest one. A stream for everybody else", best: true,
          go: POSITIONS,
          fx: "All latest positions together are only 100 MB. They're split by city, so no machine has to do everything. If one dies, it's full again after 4 seconds, because all drivers report anyway. A driver's old area is noted with him, so that he's removed there. Each position has a number that goes up. So an old one that arrives late, through another connection, is thrown away. The stream does write to a disk, but it only adds to the end, and that's cheap. What a ride needs is kept from there." }
      ],
      beats: [
        "Two kinds of data are mixed here. A position is worth nothing after 4 seconds. A ride has to be right for years.",
        "So positions live in memory, only the latest one, split by city. All of them also go through a stream, and from there the route of a real ride is saved.",
        "If a machine dies, its city finds nobody for a few seconds. And the search can be up to 4 seconds behind. Both are fine here.",
        "If I had 2,000 drivers, that's 500 writes a second, and I'd just use Postgres."
      ] },

    { id: "match", short: "Who drives whom",
      ask: "Jon asks for a car, and Mia two seconds later. Theo needs 3 minutes to Jon and 4 to Mia. Ana needs 4 to Jon and 11 to Mia, because of the river. The 12 other cars are farther away from both. Who gets whom?",
      opts: [
        { t: "Whoever asks first gets the closest car at once", red: ["ride", "mia"],
          go: [{ m: "ride>near:Jon asks: who's in area 28?", c: "Jon is first." },
            { m: "near>ride:Theo, 3 minutes", c: "The closest." },
            { m: "ride>gate:Theo drives Jon", c: "Taken at once." },
            { m: "ride>near:Mia asks: who's in area 27?", c: "Two seconds later." },
            { m: "ride!x:Only Ana: 11 minutes for Mia", c: "Together they wait 14." }],
          fx: "Nobody waits for a decision, and it's easy to explain. At night, or in a small town, it's right. But whoever comes first takes the best car, and the next one pays for it. Here Jon waits 3 minutes and Mia 11, together 14. In a full city, that adds up." },
        { t: "Show the ride to all drivers, and the first one who taps gets it", red: ["gate", "theo"],
          go: [{ m: "mia>ride:A ride home, please", c: "Mia asks." },
            { m: "ride>gate:Tell all 14 drivers", c: "Everyone gets it." },
            { m: "gate>theo:Who wants to drive Mia?", c: "A race." },
            { m: "theo!:All of them tap", c: "While driving." },
            { m: "theo!x:13 of them are annoyed", c: "They lost." }],
          fx: "Drivers can choose, and we don't have to be clever. Some taxi services work like this, and for special rides it's good. But the winner has the fastest finger, and not the shortest way. Drivers look at their phones while driving. And rides that nobody likes are left over." },
        { t: "Collect for three seconds, then find the best pairs for all", best: true,
          go: PAIRS,
          fx: "Every three seconds, the matcher takes all open requests in one part of the city. It asks the map service for driving times to the closest 14 cars. Then it looks for the pairs with the least waiting in total. Here that's 4 + 4, so 8 minutes instead of 14. Whoever has waited long counts for more." }
      ],
      beats: [
        "The best car for Mia isn't always the best one for everybody. But you only see that if you look at several requests together.",
        "So I'd collect for three seconds in each part of the city, get real driving times, and choose the pairs with the least waiting in total.",
        "Everybody waits up to three seconds longer, and some don't get the closest car. So nobody may be more than a few minutes worse off, otherwise people cancel.",
        "If there's one request a minute, there's nothing to compare. Then the closest car gets it right away."
      ],
      real: { t: "Uber describes just this change. In the early days, a rider got the closest car at once. Now it waits for a few seconds, looks at riders and drivers in the area together, and tries to make the average wait shorter.", u: "https://www.uber.com/us/en/marketplace/matching/" } },

    { id: "offer", short: "One car, one offer",
      ask: "Theo is at the border between two parts of the city. Two matchers both want to give him a ride, in the same second. What do you do?",
      opts: [
        { t: "Each matcher looks whether he's free", red: ["match", "theo"],
          go: [{ m: "match>near:Is Theo free?", c: "One matcher looks." },
            { m: "near>match:Yes", c: "The other one hears that too." },
            { m: "match>gate:Offer: drive Mia", c: "The first matcher." },
            { m: "match>gate:Offer: drive Jon", c: "The second matcher." },
            { m: "theo!x:Two offers at once", c: "Looking and taking were two steps." }],
          fx: "It's right nearly every time, and costs nothing. But looking and taking are two steps. If both look before one of them takes, both hear yes. At more than 800,000 rides an hour, 'nearly every time' means that people stand in the rain." },
        { t: "Lock Theo until he answers", red: ["match", "theo"],
          go: [{ m: "match>near:Lock Theo for Mia", c: "Only one can lock him." },
            { m: "match>gate:Offer: drive Mia", c: "It's sent." },
            { m: "gate>theo:To the station?", c: "He doesn't see it." },
            { m: "theo!:His phone is in his pocket", c: "No answer." },
            { m: "near!x:Locked, but for how long?", c: "Nobody opens it again." }],
          fx: "Now only one can win, and that's what we need. But Theo doesn't always answer. His phone is in his pocket, or he's in a tunnel. And if the matcher dies in between, nobody opens the lock again. He'd be online, but never get a ride, and nobody would tell him." },
        { t: "Hold him in one step, for this ride, and only for ten seconds", best: true,
          go: OFFER,
          fx: "The store takes the name only if there's none yet: one step, so only one matcher can win. The other one hears 'taken', and tries again in its next round. After ten seconds, the hold ends by itself. So a yes is checked once more, at the ride, in one step: does Mia still have no driver, and is Theo on no other ride? Only then is it saved. If his yes comes after 11 seconds, and Lea has the ride, he sees: sorry, too late." }
      ],
      beats: [
        "Here, exactly one may win. So looking and taking have to be a single step.",
        "The matcher writes 'Theo, for Mia, ten seconds' into a store, and only if nothing's there. The hold ends by itself, so nothing gets stuck. A yes is checked again at the ride.",
        "If Theo doesn't answer, Mia loses ten seconds. So next I'd ask two drivers at once, and take the first yes. With two tries, each up to 3 seconds of matching and 10 of waiting, that's 26 seconds at most.",
        "If one matcher did the whole city alone, it would know by itself whom it has asked. That works for small cities."
      ] },

    { id: "trip", short: "The steps of a ride",
      ask: "Theo drops Mia off in a parking garage, where there's no network. He taps 'arrived' three times. What does the system make of that?",
      opts: [
        { t: "The app keeps the ride, and reports at the end", red: ["ride", "theo"],
          go: [{ m: "theo!:The app keeps the whole ride", c: "Nothing is sent." },
            { m: "theo!:The battery runs out", c: "The record is gone." },
            { m: "ride!:The server knows nothing", c: "Since the start." },
            { m: "mia!x:Am I still driving?", c: "No bill, no help." }],
          fx: "That works in every garage, and needs little network. But the phone is the worst place for something that mustn't get lost. Its battery dies, or somebody changes the app to drive a longer way. And until the end, nobody else knows what's going on, not even in an emergency." },
        { t: "Each tap is carried out right away", red: ["ride", "gate"],
          go: [{ m: "gate>ride:Arrived", c: "The first tap." },
            { m: "ride!:Finished: make a bill", c: "Done at once." },
            { m: "gate>ride:Arrived", c: "The same tap again." },
            { m: "ride!:Finished: make a bill", c: "And again." },
            { m: "ride!x:Mia gets 3 bills", c: "Each message was carried out." }],
          fx: "Now the server knows, and that's right. But a phone without network sends things again, or later, or in the wrong order. If each message is simply carried out, there are three bills. A number on each tap would stop that. But an old 'she's in the car' that comes late has a number of its own. It would still turn a finished ride into a running one again." },
        { t: "Fixed steps on the server. A tap is only a request for the next one", best: true,
          go: [...STEPS,
            { m: "gate>ride:Arrived", c: "The same tap comes again." },
            { m: "ride>gate:I know that already", c: "Nothing is done twice." }],
          fx: "The server knows which step may follow which. From 'driving', only 'finished' is possible. Before that, it can also be cancelled. If 'arrived' comes a second time, the answer is 'I know'. The step and the task to write the bill are saved together, so neither can be missing. The app keeps taps until it has an answer, and sends them one after the other. So 'arrived' never overtakes 'she's in the car'. Mia's request has a number from her app, too. If it's sent twice, it's still one ride, and one car." }
      ],
      beats: [
        "Phones lose their network all the time. So the same message can come twice, late, or in the wrong order.",
        "The ride has fixed steps on the server, and a tap only asks for the next one. What's been done already is answered, but not done again.",
        "Theo has to see something at once, even without network. So his app shows 'arrived, being sent', and in rare cases it has to take that back.",
        "For a list of favorite places, I'd just save the last thing that arrives."
      ] },

    { id: "live", short: "Watch the car come", touch: ["gate", "track"],
      ask: "Mia looks at the map and wants to see where Theo is. How do his positions get to her phone?",
      opts: [
        { t: "Her app asks every second", red: ["ride", "mia"],
          go: [{ m: "mia>ride:Where's Theo?", c: "Her app asks." },
            { m: "ride>mia:Same place as before", c: "Nothing new." },
            { m: "mia>ride:Where's Theo?", c: "A second later." },
            { m: "ride>mia:Same place as before", c: "Still nothing." },
            { m: "ride!x:3 answers of 4 are useless", c: "170,000 questions a second." }],
          fx: "It needs nothing special, and works everywhere. For ten people, I'd do it. But Theo's position only changes every 4 seconds, so three of four answers are useless. With 170,000 people waiting for their car, that's 170,000 questions a second, and it eats their batteries." },
        { t: "Send every position to everybody nearby", red: ["gate", "track"],
          go: [{ m: "theo>gate:I'm at this spot", c: "A position." },
            { m: "gate>track:Every position goes into the stream", c: "As before." },
            { m: "track>gate:Send it to all 2,000 nearby", c: "Everyone sees every car." },
            { m: "gate!x:500 million messages a second", c: "Far too many." }],
          fx: "Then the map is alive, with all cars on it, and that looks nice before you order. But 250,000 positions a second, each to 2,000 people, are 500 million messages a second. And it's nobody's business where Theo is, unless he's coming to them." },
        { t: "Push them to the one phone that needs them", best: true,
          go: PUSH,
          fx: "Mia's app has an open connection, too. When the ride begins, its number is noted there. Theo's positions carry that number, so each one goes to exactly one phone. If one gets lost, that's fine: the next comes 4 seconds later. The app moves the car smoothly in between." }
      ],
      beats: [
        "Something new comes every 4 seconds, for exactly one person. So it should be sent, and not asked for.",
        "Both phones have an open connection. A list says which connection is Mia's, and only positions for her ride go there.",
        "More than a million open connections have to be looked after. If a machine dies, all of its phones come back at once, so they wait a random moment first.",
        "For a parcel that comes tomorrow, asking when somebody opens the page is enough."
      ],
      real: { t: "Uber's apps once asked the server again and again for news. It later built a platform that pushes news to the phones instead, and wrote about how that works.", u: "https://www.uber.com/en-IN/blog/real-time-push-platform/" } },

    { id: "price", short: "When it rains",
      ask: "It starts to rain. In area 27, 40 people want a car, and 6 are free. What does a ride cost now?",
      opts: [
        { t: "The same as always", red: ["match", "mia"],
          go: [{ m: "ride>match:40 people want a car", c: "In area 27." },
            { m: "near>match:6 cars are free", c: "Nothing more." },
            { m: "match!:34 people get nothing", c: "The price stays low." },
            { m: "mia!x:No car for 40 minutes", c: "No driver has a reason to come." }],
          fx: "People find that fair, and it's easy to understand. Public transport does it, and so would I in an emergency. You could also show drivers where people are waiting. But a trip through the rain to area 27 isn't worth more to them than any other. So few come, nobody waits by choice, and there are still 40 people for 6 cars." },
        { t: "Work it out at the end, with the demand at that time", red: ["ride", "mia"],
          go: [{ m: "mia>ride:About $14?", c: "She agrees." },
            { m: "theo>gate:Arrived", c: "The ride is over." },
            { m: "ride!:By now it's 1.9 times as much", c: "Worked out at the end." },
            { m: "ride>mia:That's $27", c: "More than she said yes to." },
            { m: "mia!x:You said $14!", c: "An offer that wasn't one." }],
          fx: "Then the price is always up to date. That's how a taxi meter works, too, except that its rate is fixed. But Mia said yes to about $14. While she was driving, the rain got worse. A price that you only learn when you can no longer say no isn't an offer." },
        { t: "A price for each area, and what she's seen holds for 5 minutes", best: true,
          go: PRICE,
          fx: "Every minute, each area counts requests and free cars. The factor changes in small steps, and never goes above 2.5. What Mia sees is saved with a number. If she says yes within 5 minutes, exactly that is charged, whatever has happened since. Only a new destination gets a new price. In an emergency in the city, somebody switches the factor off." }
      ],
      beats: [
        "The price has two jobs: some people wait, and more drivers come. It can only do that if it changes with the place and the time.",
        "I count requests and free cars for each area every minute. The offer is saved, and holds for 5 minutes.",
        "In those 5 minutes, we sometimes lose money. And at the border of two areas, the price can jump. So neighbors are averaged.",
        "If the city sets the price, or for an ambulance, there's no factor. Then a waiting list decides, and it has to be fair."
      ],
      real: { t: "Uber writes that it measures supply and demand in hexagons, to work out higher prices when demand is high.", u: "https://www.uber.com/us/en/blog/h3/" } }
  ],

  /* ---------- 4. Break ---------- */
  breaks: [
    { id: "late", t: "Theo says yes, but it arrives after 11 seconds", red: ["hold", "match"],
      go: [{ m: "match>hold:Hold Theo for Mia, 10 seconds", c: "The offer goes out." },
        { m: "theo>gate:Yes, sent from a tunnel", c: "It's stuck on the way." },
        { m: "hold!:The 10 seconds are over", c: "Theo is free again." },
        { m: "match>hold:Hold Lea for Mia, 10 seconds", c: "The next driver is asked." },
        { m: "gate>match:Theo says yes", c: "The old yes arrives." },
        { m: "match!x:Now two cars for Mia?", c: "Both have said yes." }],
      ask: "Theo taps yes after eight seconds. But his phone is in a tunnel, and the yes arrives after eleven. By then, Lea has the offer, and she says yes, too. Two cars would be on the way to Mia. How do you prevent that?",
      a: ["What counts is the ride, and not the hold. It takes Theo in one step, and only if two things are true: it has no driver yet, and he's on no other ride. So Lea and Theo can both say yes, and exactly one of them gets in. The other one hears it right away.",
          "The second check is easy to forget. When the hold ended, Theo was free for others, and may have said yes to Jon. Without the check, two people would wait for one car. The rides of a city are in one database, and it refuses a second open ride for the same driver. So if a hold gets lost, the worst thing is an offer too many.",
          "For Theo, it's about being honest. As long as his yes isn't confirmed, his app shows 'being sent', and doesn't start the route. Then he sees: Lea was faster. If this happens to somebody often, the ten seconds are too short for that city."],
      line: "The hold only saves useless offers. Who drives whom is decided at the ride, in one step." },
    { id: "stadium", t: "The concert is over, and 20,000 people want a car", red: ["match", "near"],
      go: [{ m: "mia>ride:20,000 people ask within five minutes", c: "The concert is over." },
        { m: "ride>match:All of them are in area 63", c: "One matcher gets everything." },
        { m: "match!:Compares everybody with everybody", c: "Too much work." },
        { m: "match!x:3 seconds aren't enough", c: "Rounds pile up." },
        { m: "ride!:The rest of that part waits", c: "People two streets away too." }],
      ask: "20,000 people leave a stadium and open the app within five minutes. All are in the same area. The matcher for this part of the city no longer gets done. What happens to people two streets away, and what do you do?",
      a: ["The city is split into parts, so only this one gets slow. But people two streets away are in the same part. So such a place gets a matcher of its own. For concerts we know that the day before, and otherwise it's split when the work takes longer than two of the three seconds.",
          "Comparing 20,000 people with 500 cars doesn't help, because only 500 can win. So it works like a waiting line: the first 1,000 are looked at, the others see their place in the line and an honest time. Nobody has to tap again and again.",
          "And the pickup itself is the problem. 500 cars can't stop in front of one gate. So people are sent to five meeting points, and drivers wait at a parking lot. There, the next car gets the next person. That isn't software, but it helps the most."],
      line: "If 20,000 want 500 cars, a line is more honest than a search." },
    { id: "ghost", t: "Theo is shown as free, but he went home an hour ago", red: ["near"],
      go: [{ m: "theo!:The app is closed", c: "No goodbye was sent." },
        { m: "near!:Still listed in area 27", c: "Nothing removed him." },
        { m: "match>gate:Offer for Theo", c: "A ghost is picked." },
        { m: "gate!x:Nobody answers", c: "The phone is off." },
        { m: "mia!:Waits 10 seconds more", c: "For each ghost." }],
      ask: "Theo's phone was switched off without saying goodbye. In the area list, he's still free. Mia's ride is offered to him, and then to two others like him. How do such ghosts get out of the list?",
      a: ["Each entry has the time of its last position. Whoever hasn't been heard from for 30 seconds is skipped by the search, and removed a little later. A phone can't be relied on to say goodbye, so silence has to mean something.",
          "There's a second kind of ghost. Theo drives from area 27 to 28, and the message to remove him from 27 gets lost. Then he's in two areas. So it's not the list that decides where he is, but his own entry. The search looks there before it offers him, and tidies up what's wrong.",
          "And I'd count how many offers get no answer at all. If it's normally 3 in 100, and suddenly 20, the ghosts are ours: a stuck stream or a machine with old data. That's easier to see there than anywhere else."],
      line: "Silence has to end by itself. Nobody will tell you." },
    { id: "region", t: "The whole data center is gone, with 60,000 people in cars", red: ["ride", "trips", "gate"],
      go: [{ m: "trips!x:The database is gone", c: "With the whole data center." },
        { m: "gate!x:The connections are gone", c: "No app gets through." },
        { m: "theo!:Theo keeps driving", c: "The route is on his phone." },
        { m: "theo>gate:Arrived, saved on the phone", c: "Sent when someone answers again." },
        { m: "gate>ride:Here's the ride I was on", c: "The phones help to rebuild." }],
      ask: "A data center that serves 60 cities goes down. 60,000 people are in a car right now, and thousands wait at the roadside. What do they notice, and how do you go on?",
      a: ["Whoever is in a car goes on driving. The route is on Theo's phone, and he can finish without us. His app keeps what happened, with times, and sends it when somebody answers again.",
          "Another data center takes over the cities. Drivers are back there within seconds, because their apps connect again and send their position. The rides are the important part. Each step is copied there before we answer. A ride has only a few, so that isn't too slow. Only if the link between the two is down do we go on without it, and then the last steps can be missing. And only one may decide for a city. If the old one comes back, it has to catch up first.",
          "Then the phones help. Theo's and Mia's apps each know the ride, its last step and the price. So the new data center waits half a minute for them before it looks for any drivers. Otherwise Mia could get a second car, only because Theo's yes is missing. If it's behind, it takes the later step, if both phones agree. If they don't, a person looks at it, and until then Mia pays the lower amount."],
      line: "The car keeps driving. So the phones have to know enough to finish." }
  ],

  /* ---------- 5. Follow-ups ---------- */
  pushes: [
    { id: "cancel", q: "Mia taps 'cancel' in the same second that Theo says yes. What happens?",
      weak: "We delete the ride, and tell Theo.",
      strong: "Both are only requests to the ride, and it takes one after the other. If the cancel is first, Theo's yes gets 'too late'. If the yes is first, the ride is 'on the way', and she may still cancel. Then Theo is free in the same step, and his app hears it at once. After two minutes she pays a small fee for his way. If Theo cancels, the ride goes back to 'asked', keeps its price, and counts as one that has waited long. Each offer has its own number, and a cancelled one no longer counts. So an old yes from Theo can't bring him back." },
    { id: "yelp", q: "Now design Yelp: find good restaurants nearby. What stays the same, and what doesn't?",
      weak: "It's the same. Restaurants instead of drivers.",
      strong: "The map with small areas stays. Nearly everything else turns around. Restaurants don't move, so there are hardly any writes, and a thousand reads for each. So they're in a database with a map index, with copies for reading, and popular areas in a cache for minutes. There's no one who has to win, so no holds. The hard part is the order. People don't want the closest, they want a good one that's open and fits 'vegan'. So a search first finds a few hundred candidates by area and words. Then a second step sorts them by distance, stars and what this person likes. " },
    { id: "stars", q: "For Yelp: a new place has one review with five stars. Another has 800 with 4.6. Which comes first?",
      weak: "The one with five stars, because it's higher.",
      strong: "The one with 800. A single review says very little. So each place starts with a few invented reviews of the average, say ten with 3.7 stars. The new one then has 3.8, and the old one still 4.6. With every real review, the invented ones count for less. New places would never get a chance that way, so now and then one of them is shown on purpose. But fakes are the real problem: many reviews in one day from new accounts are held back until somebody has looked." },
    { id: "eta", q: "The app says '4 minutes'. How does it know?",
      weak: "Distance divided by the average speed.",
      strong: "The map is a network of streets, and each piece has a time. The shortest way through it can be found quickly, if you've worked out the large roads beforehand. The times come from our own cars: a million of them drive around and show how fast each street is right now. Where nobody drives, last week at the same hour helps. A model then corrects what the map doesn't know, such as finding a parking spot at the station. People forgive 6 minutes that turn out to be 5, but not the other way round. So I'd say the slightly longer time." },
    { id: "share", q: "Now strangers may share a car. What changes?",
      weak: "The matcher puts two riders into one car.",
      strong: "Until now, a car was free or taken. Now it has seats and a plan: get Mia, get Jon, drop off Mia, drop off Jon. A new rider can be put in at any place in that plan, and for each I have to work out how much later the others arrive. So the matcher doesn't look for the closest car, but for the smallest detour. Each rider gets a promise, such as at most eight minutes longer, and a plan that breaks it isn't allowed. The hold is now for a seat. And waiting ten seconds longer is worth it, because more rides fit together." },
    { id: "fraud", q: "Some drivers fake their position, to be first in line at the airport. How do you notice?",
      weak: "We trust the position from the phone.",
      strong: "One position says nothing, but a row of them does. Nobody drives 30 kilometers in 4 seconds. A real phone shakes a little, even when it's parked, and a fake one stands perfectly still. Then I'd compare: does the phone see the mobile network that belongs there, and do riders get in where he says he is? None of that is proof. So it gives points, and with many points, he first loses only his place in the line, and gets a message. A person decides before somebody is blocked, because it's their income. And the check runs beside the stream, so finding a car doesn't get slower." },
    { id: "cities", q: "How would you spread this over the world?",
      weak: "One large system with copies everywhere.",
      strong: "By city, because a ride hardly ever leaves one. Each city belongs to one data center, and everything about its rides is there: positions, matcher, holds, rides. So nothing has to be agreed on across an ocean. A second one gets copies, and takes over if the first fails. A driver also belongs to one city at a time. If Theo crosses the border, the old city lets him go before the new one takes him, and never during a ride. Otherwise both could promise him. Accounts and payment are small, change rarely, and are copied everywhere. If Mia lands in Lisbon, her app asks which data center is responsible." },
    { id: "test", q: "You want to change how the matcher chooses. How do you find out if it's better?",
      weak: "Half of the riders get the new one, and we compare.",
      strong: "That goes wrong here, because both halves share the same cars. If the new way takes the good ones, the old one looks worse than it was. So I'd switch the whole city: one hour the old way, one hour the new way, in random order, for two weeks. Then I'd compare hours with hours. Before that, I'd replay last month's requests in a simulation. It doesn't know how people react, but it finds the bad ideas. I'd look at waiting time, cancelled rides and what drivers earn in an hour. And not only at the average: if people at the edge of the city wait longer, it isn't better." },
    { id: "simple", q: "You have two weeks and two engineers, and one city with 500 drivers. What do you ship?",
      weak: "The same with fewer machines.",
      strong: "One FastAPI service and one Postgres. 500 drivers every 4 seconds are 125 writes a second. That's no problem, and the map extension PostGIS finds the closest ones. No areas, no stream, no matcher that collects. The closest free driver gets the offer. For that, one SQL statement changes him from free to asked, only if he was free, and with a time when it ends. The ride has its fixed steps from the first day, because you can't add that later. The app asks every four seconds instead of an open connection. When ten rides a minute compete for the same cars, I'd start collecting." }
  ],

  /* ---------- questions people ask ---------- */
  faq: {
    watch: [
      ["What is a hexagon grid?", "The map cut into six-sided areas, each with a number. All six neighbours of an area are equally far away."],
      ["What is a stream?", "A list of messages that's only added to, and read in order by others."],
      ["What is a state machine?", "A thing with a fixed set of steps, where only certain steps may follow each other."]
    ],
    clarify: [
      ["Which question matters most here?", "Whether two riders may get one driver. It forces one single step where exactly one ride wins."]
    ],
    size: [
      ["Why don't the rides matter much for load?", "There are a few hundred rides a second, but a quarter of a million positions."]
    ],
    decide: [
      ["Why hold a driver and also check at the ride?", "The hold avoids useless offers. The check at the ride is what makes sure only one ride wins."]
    ],
    break: [
      ["Which failure should I mention first?", "A late yes. It shows that a timeout isn't a decision, and the ride has to check again."]
    ],
    mock: [
      ["What's a good first sentence?", "For example: \"The load is in driver positions, and the hard part is giving each driver to exactly one rider.\""]
    ],
    recall: [
      ["What should I remember if I remember only three things?", "Index by map cell. Keep positions in memory. Decide the winner at the ride, in one step."]
    ]
  }
});
