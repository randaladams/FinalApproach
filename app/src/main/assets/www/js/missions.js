'use strict';
// Missions: multi-leg flights between airports, with pickups, drop-offs and fuel stops.
// Airports by index: 0 Greenfield, 1 Pine Ridge, 2 Coral Key, 3 Red Mesa, 4 Glacier Point.
// A leg is done when you land at its airport (and runway, if given) and come to a stop.

FA.MISSIONS = [
  {
    id: 'commuter', title: 'Morning Commuter', type: 'Passenger', icon: 'plane', difficulty: 1,
    challenge: 'Your first trip between airports: 29 NM from flat farmland into Pine Ridge\'s mountain valley. Climb well above the ridges before you leave, start down early, and keep turns gentle because passengers rate comfort.',
    brief: 'Dr. Maya Patel is running late for a conference at Pine Ridge Valley. Get her there on time, and keep it smooth: she is a nervous flyer.',
    start: { ap: 0, runway: 0 }, wx: 0, tm: 0, fuel: 1, comfort: true,
    legs: [{ ap: 1, task: 'Fly Dr. Patel to Pine Ridge', done: 'Dr. Patel thanks you and hurries off to her conference.' }]
  },
  {
    id: 'kidney', title: 'Organ Express', type: 'Medical', icon: 'target', difficulty: 3, timeLimit: 70 * 60,
    challenge: 'A race against a 70-minute clock over 81 NM. The second leg is 48 NM over water and mountains to Glacier Point, so top up at Coral Key while you\'re there. Use 2x or 4x on the long stretches.',
    brief: 'A donor kidney is waiting at Coral Key. A patient at Glacier Point hospital needs it within 70 minutes. Pick it up, refuel at Coral Key, and race north. Every minute counts.',
    start: { ap: 0, runway: 0 }, wx: 1, tm: 0, fuel: 1,
    legs: [
      { ap: 2, task: 'Pick up the donor kidney at Coral Key', done: 'The cooler is loaded and strapped in. Refuel and go!' },
      { ap: 4, task: 'Deliver the kidney to Glacier Point', done: 'The surgical team takes the cooler at a run. You just saved a life.' }
    ]
  },
  {
    id: 'mailrun', title: 'Island Mail Run', type: 'Cargo', icon: 'land', difficulty: 2,
    challenge: 'Gusty winds, and Pelican Cay Strip is the smallest in the game: 480 m long, 18 m wide, surrounded by water. Come in slow with full flaps, touch down right at the start and brake hard.',
    brief: 'The weekly mail for Pelican Cay is late, and the islanders are waiting. Hop over to the grass strip, drop the sacks, and come back to Coral Key. Breezy today.',
    start: { ap: 2, runway: 0 }, wx: 2, tm: 0, fuel: 1,
    legs: [
      { ap: 2, runway: 1, task: 'Deliver the mail to Pelican Cay Strip', done: 'Mail sacks unloaded. A kid waves at you from the beach.' },
      { ap: 2, runway: 0, task: 'Return to Coral Key', done: 'Back home. Nice island hopping.' }
    ]
  },
  {
    id: 'supplies', title: 'Desert Supply Drop', type: 'Cargo', icon: 'drop', difficulty: 2,
    challenge: 'Low sunset light makes the desert hard to read, with mesas rising all around. Coyote Wash Strip is a 600 m grass strip in the open desert, so find it on the map before you get close.',
    brief: 'The survey team camped at Coyote Wash is running low on water. Fly out with supplies at sunset and get back to Red Mesa before dark.',
    start: { ap: 3, runway: 0 }, wx: 0, tm: 1, fuel: 1,
    legs: [
      { ap: 3, runway: 1, task: 'Deliver water to Coyote Wash Strip', done: 'The survey team cheers. Fresh water at last.' },
      { ap: 3, runway: 0, task: 'Return to Red Mesa', done: 'Home before dark. Well done.' }
    ]
  },
  {
    id: 'storm', title: 'Storm Runners', type: 'Charter', icon: 'bolt', difficulty: 4,
    challenge: 'A thunderstorm the whole way: heavy rain, lightning, turbulence and poor visibility over 38 NM of mountains, with passengers rating comfort. Fly by the instruments, keep turns shallow and expect gusts on final.',
    brief: 'Two storm chasers want a ride from Pine Ridge to Red Mesa, right through the thunderstorm they are studying. Hang on, it will be bumpy.',
    start: { ap: 1, runway: 0 }, wx: 6, tm: 0, fuel: 1, comfort: true,
    legs: [{ ap: 3, task: 'Fly the storm chasers to Red Mesa', done: 'The chasers are thrilled. They got amazing footage.' }]
  },
  {
    id: 'nightfreight', title: 'Night Freight', type: 'Cargo', icon: 'moon', difficulty: 3,
    challenge: 'Night flying: the ground is dark, so use the runway lights and glide-path guides. The heavy load burns fuel 25% faster, so you must refuel at Greenfield before the 33 NM leg to Coral Key.',
    brief: 'Overnight parcels from Red Mesa need to reach Coral Key by morning. It is too far on one tank, so stop for fuel at Greenfield on the way. The load is heavy tonight, so you burn fuel faster.',
    start: { ap: 3, runway: 0 }, wx: 0, tm: 2, fuel: 1, burn: 1.25,
    legs: [
      { ap: 0, task: 'Refuel at Greenfield', done: 'Fuel truck on the way. Grab a coffee.' },
      { ap: 2, task: 'Deliver the freight to Coral Key', done: 'Parcels delivered before sunrise.' }
    ]
  },
  {
    id: 'rescue', title: 'Glacier Rescue', type: 'Medical', icon: 'snow', difficulty: 4, timeLimit: 18 * 60,
    challenge: 'Only 18 minutes, with falling snow, poor visibility and mountains on every side. The Ice Field Strip is a 600 m snow strip. Fly straight there, land the first time and get back fast.',
    brief: 'A skier is hurt near the Ice Field. Fly the medic out to the snow strip, pick up the patient and get back to Glacier Point within 18 minutes. It is snowing.',
    start: { ap: 4, runway: 0 }, wx: 5, tm: 0, fuel: 1,
    legs: [
      { ap: 4, runway: 1, task: 'Pick up the injured skier at Ice Field Strip', done: 'Patient loaded and wrapped in blankets.' },
      { ap: 4, runway: 0, task: 'Bring the patient back to Glacier Point', done: 'The ambulance is waiting. The skier will be fine.' }
    ]
  },
  {
    id: 'pies', title: 'Pie Delivery', type: 'Cargo', icon: 'star', difficulty: 2,
    challenge: 'Grass strip to grass strip: 560 m Miller Farm to 520 m Cedar Creek, with comfort rated. Cedar Creek sits low in a mountain valley, so plan the descent early and land short and soft.',
    brief: 'Farmer Miller baked forty pies for the Pine Ridge county fair. Fly them from Miller Farm Strip to Cedar Creek Strip. Gentle landings, or they will be pancakes.',
    start: { ap: 0, runway: 1 }, wx: 1, tm: 0, fuel: 1, comfort: true,
    legs: [{ ap: 1, runway: 1, task: 'Deliver the pies to Cedar Creek Strip', done: 'Forty pies, all in one piece. The fair is saved.' }]
  },
  {
    id: 'grandtour', title: 'Grand Tour', type: 'Sightseeing', icon: 'globe', difficulty: 5,
    challenge: 'The longest mission: all five airports, about 200 NM, across farmland, mountains, desert, ocean and arctic. Two legs are nearly 50 NM each, so refuel at every stop, and keep it smooth because passengers rate comfort.',
    brief: 'A travel writer wants to see every airport in the region in one trip. Land at all five and bring her home to Greenfield. Plan your fuel stops.',
    start: { ap: 0, runway: 0 }, wx: 0, tm: 0, fuel: 1, comfort: true,
    legs: [
      { ap: 1, task: 'Visit Pine Ridge Valley', done: 'She loves the mountain views.' },
      { ap: 3, task: 'Visit Red Mesa', done: 'Photos of the mesas, check.' },
      { ap: 2, task: 'Visit Coral Key', done: 'A quick swim, then back aboard.' },
      { ap: 4, task: 'Visit Glacier Point', done: 'Brr! She bought a sweater.' },
      { ap: 0, task: 'Bring her home to Greenfield', done: 'What a trip. She says it will be her best article yet.' }
    ]
  },
  {
    id: 'firstsolo', title: 'First Solo', type: 'Training', icon: 'star', difficulty: 1,
    challenge: 'The easiest flight in the game: calm air and a long runway. Take off, fly a gentle lap, line up with the arrow and land. Good practice for the basics.',
    brief: 'Your instructor is stepping out. Take off from Greenfield, fly a lap around the farms, and land back on the main runway. Calm skies, no rush.',
    start: { ap: 0, runway: 0 }, wx: 0, tm: 0, fuel: 1,
    legs: [{ ap: 0, runway: 0, task: 'Fly a lap and land back at Greenfield', done: 'Your instructor is grinning ear to ear. Welcome to the club.' }]
  },
  {
    id: 'eggs', title: 'Farm Fresh Eggs', type: 'Cargo', icon: 'sun', difficulty: 1,
    challenge: 'Easy flying, but Miller Farm Strip is short grass (560 m). Come in slow with full flaps and touch down near the start. Smooth landings keep the eggs in one piece, because comfort counts.',
    brief: 'The diner at Greenfield ran out of eggs. Hop over to Miller Farm Strip, pick up two crates, and bring them back. Easy on the landings.',
    start: { ap: 0, runway: 0 }, wx: 0, tm: 0, fuel: 1, comfort: true,
    legs: [
      { ap: 0, runway: 1, task: 'Pick up the eggs at Miller Farm Strip', done: 'Two crates of eggs, strapped in with lots of padding.' },
      { ap: 0, runway: 0, task: 'Bring the eggs back to Greenfield', done: 'Breakfast is served. Not a single cracked egg.' }
    ]
  },
  {
    id: 'cocoa', title: 'Hot Cocoa Run', type: 'Cargo', icon: 'snow', difficulty: 2,
    challenge: 'Clear skies, but the arctic peaks around Glacier Point are tall. Climb before you turn, and watch the terrain on the way down to the 600 m snow strip at Ice Field.',
    brief: 'The ski patrol at Ice Field Strip is out of hot cocoa, and morale is dropping fast. Fly a load up from Glacier Point and come back.',
    start: { ap: 4, runway: 0 }, wx: 0, tm: 0, fuel: 1,
    legs: [
      { ap: 4, runway: 1, task: 'Deliver the cocoa to Ice Field Strip', done: 'The ski patrol cheers. Marshmallows for everyone.' },
      { ap: 4, runway: 0, task: 'Return to Glacier Point', done: 'Home again, smelling faintly of chocolate.' }
    ]
  },
  {
    id: 'honeymoon', title: 'Honeymoon Hop', type: 'Passenger', icon: 'sun', difficulty: 2,
    challenge: '33 NM at sunset with comfort rated: no steep turns, gentle climbs and descents. Coral Key is on an island, so the final approach is over water with the sun low in your eyes.',
    brief: 'Newlyweds want to watch the sunset from the air on the way to Coral Key. Keep it smooth and romantic. No steep turns.',
    start: { ap: 0, runway: 0 }, wx: 0, tm: 1, fuel: 1, comfort: true,
    legs: [{ ap: 2, task: 'Fly the newlyweds to Coral Key', done: 'They say it was the best sunset of their lives.' }]
  },
  {
    id: 'vet', title: 'Flying Vet', type: 'Medical', icon: 'tree', difficulty: 2,
    challenge: 'Cloudy skies in the mountains. Cedar Creek Strip is short (520 m) and tucked in a valley between hills, so set up a steady descent early and use full flaps.',
    brief: 'A prize cow at Cedar Creek is having trouble calving. Fly Dr. Ruiz the vet out from Pine Ridge, then bring her home.',
    start: { ap: 1, runway: 0 }, wx: 1, tm: 0, fuel: 1,
    legs: [
      { ap: 1, runway: 1, task: 'Fly the vet to Cedar Creek Strip', done: 'Twins! Mother and calves are doing great.' },
      { ap: 1, runway: 0, task: 'Bring Dr. Ruiz home to Pine Ridge', done: 'She is already asleep in the back seat.' }
    ]
  },
  {
    id: 'band', title: 'Band on Tour', type: 'Charter', icon: 'wind', difficulty: 3,
    challenge: 'Gusty wind for all 32 NM with passengers rating comfort. Red Mesa\'s long 1,800 m runway helps, but expect to be pushed sideways on final: keep the arrow lined up and let it settle.',
    brief: 'A country band has a show tonight at Red Mesa, and the guitars are in the back. Gusty winds today. Keep it smooth so nobody loses their hat.',
    start: { ap: 0, runway: 0 }, wx: 2, tm: 0, fuel: 1, comfort: true,
    legs: [{ ap: 3, task: 'Fly the band to Red Mesa', done: 'They are dedicating a song to their pilot tonight.' }]
  },
  {
    id: 'parts', title: 'Spare Parts', type: 'Cargo', icon: 'drop', difficulty: 3, timeLimit: 45 * 60,
    failText: 'Out of time. The tractor plant had to stop the line for the day.',
    challenge: 'Rain and low visibility out of the mountains, with 45 minutes to fly 33 NM. There\'s time if you fly direct and use 2x or 4x on the way. Watch for the runway late in the rain.',
    brief: 'The tractor plant at Greenfield is down until a spare part arrives from Glacier Point. It is raining, and every minute counts. You have 45 minutes.',
    start: { ap: 4, runway: 0 }, wx: 3, tm: 0, fuel: 1,
    legs: [{ ap: 0, task: 'Rush the part to Greenfield', done: 'The plant roars back to life. The foreman owes you lunch.' }]
  },
  {
    id: 'peasoup', title: 'Pea Soup Doctor', type: 'Medical', icon: 'fog', difficulty: 4, timeLimit: 50 * 60,
    failText: 'Out of time. The patient was driven to the city hospital instead.',
    challenge: 'Thick fog: you may not see Greenfield\'s runway until you\'re almost on it. Line up early, fly the glide-path lights and rings, and trust the instruments. 50 minutes for 33 NM.',
    brief: 'A heart specialist is needed at Greenfield right away. Fog has rolled in, so trust your instruments and the glide path. You have 50 minutes.',
    start: { ap: 2, runway: 0 }, wx: 4, tm: 0, fuel: 1,
    legs: [{ ap: 0, task: 'Fly the doctor to Greenfield through the fog', done: 'The doctor runs for the ambulance. Fantastic flying in that soup.' }]
  },
  {
    id: 'coastpeaks', title: 'Coast to Peaks', type: 'Cargo', icon: 'moon', difficulty: 5,
    challenge: 'The hardest mission: night and cloud, a heavy load that burns fuel 25% faster, a fuel stop at Greenfield, then mountains in the dark on the way into Pine Ridge. Plan your climb and descent carefully.',
    brief: 'Fresh fish from Coral Key for a fancy restaurant in Pine Ridge, delivered overnight. A long dark haul with a fuel stop at Greenfield. Mountains at the end. The ice chests are heavy, so you burn fuel faster.',
    start: { ap: 2, runway: 0 }, wx: 1, tm: 2, fuel: 1, burn: 1.25,
    legs: [
      { ap: 0, task: 'Refuel at Greenfield', done: 'Fuel truck on the way. The fish are still on ice.' },
      { ap: 1, task: 'Deliver the fish to Pine Ridge', done: 'The chef is thrilled. Tonight\'s special is on you.' }
    ]
  },
  {
    id: 'touchgo', title: 'Touch-and-Go School', type: 'Training', icon: 'loop', difficulty: 1,
    challenge: 'Easy flying, lots of practice: three landings in a row without stopping. Touch down, keep rolling, add full throttle and climb away. Then a final full-stop landing. Calm air and a long runway.',
    brief: 'Your instructor wants to see three touch-and-gos at Greenfield: land, keep rolling, power up and take off again. Then bring it in for a full stop.',
    start: { ap: 0, runway: 0 }, wx: 0, tm: 0, fuel: 1,
    legs: [
      { type: 'touchgo', ap: 0, runway: 0, count: 3, task: 'Do 3 touch-and-gos at Greenfield', done: 'Three for three. Your instructor gives a thumbs up.' },
      { ap: 0, runway: 0, task: 'Land and stop at Greenfield', done: 'Smooth work. You are signed off on touch-and-gos.' }
    ]
  },
  {
    id: 'photos', title: 'Peak Photographer', type: 'Sightseeing', icon: 'snow', difficulty: 2,
    challenge: 'Fly through a ring beside each of three peaks around Glacier Point, all about 6,000 ft up. Keep under 110 kt at each ring or the photo comes out blurry and you have to come around again. Climb early: the mountains are tall.',
    brief: 'A magazine photographer wants shots of the three tallest peaks around Glacier Point. Fly through the ring beside each peak, nice and steady, then bring her home.',
    start: { ap: 4, runway: 0 }, wx: 0, tm: 0, fuel: 1,
    legs: [
      { type: 'photo', maxKt: 110, points: [
          { name: 'North Spire', peak: [39250, -41500] },
          { name: 'East Horn', peak: [51500, -44250] },
          { name: 'South Dome', peak: [39500, -50250] }],
        task: 'Fly through the ring at each peak', done: 'Three perfect shots. The cover is going to look amazing.' },
      { ap: 4, runway: 0, task: 'Land back at Glacier Point', done: 'The photographer is already picking her favorite.' }
    ]
  },
  {
    id: 'highway', title: 'Highway Hero', type: 'Emergency', icon: 'road', difficulty: 3,
    challenge: 'You start in the air and the engine quits a few seconds later, with no airport in reach. Hold about 65 kt to glide, hold Menu to open the map, and land on Highway 9 below. Line up along the road and touch down softly.',
    brief: 'A ferry flight over the farmland at 3,000 ft. Something does not sound right with the engine. If it quits, Highway 9 is just below you.',
    start: { ap: 0, air: { x: 21740, z: 12412, agl: 915, hdg: 119, kt: 95 } }, engineFailAfter: 6, wx: 0, tm: 0, fuel: 1,
    legs: [
      { type: 'road', road: 'Highway 9', task: 'Glide down and land on Highway 9', done: 'Traffic stopped to cheer. Not a scratch on the plane.' }
    ]
  },
  {
    id: 'search', title: 'Lost at Sea', type: 'Rescue', icon: 'drop', difficulty: 3,
    challenge: 'The boat is somewhere in a 3 km search area over open water, and you will only spot it below 1,500 ft and within about half a mile. Fly a search pattern back and forth, then circle the boat once. Watch your height over the water, then fly back to Coral Key.',
    brief: 'A fishing boat lost its engine off Coral Key and is drifting. Search the area to the southeast, find the boat, circle it so the coast guard can see where it is, then come home.',
    start: { ap: 2, runway: 0 }, wx: 1, tm: 0, fuel: 1,
    legs: [
      { type: 'search', area: [54660, 47000], radius: 3000, task: 'Find the boat and circle it', done: 'The coast guard has them. Everyone is safe.' },
      { ap: 2, runway: 0, task: 'Return to Coral Key', done: 'The fishermen are buying you dinner tonight.' }
    ]
  },
  {
    id: 'striphop', title: 'Strip Hopper', type: 'Cargo', icon: 'land', difficulty: 4,
    challenge: 'Four short grass strips in four different landscapes: farmland, a mountain valley, the desert and a tiny island strip. Every landing is a short-field landing. Grass strips have no fuel, so plan to stop at a main runway to refuel between them.',
    brief: 'The country mail run: drop a sack at every grass strip in the region, then finish at Coral Key. Short strips, long legs, and no fuel on the grass.',
    start: { ap: 0, runway: 0 }, wx: 0, tm: 0, fuel: 1,
    legs: [
      { ap: 0, runway: 1, task: 'Deliver mail to Miller Farm Strip', done: 'Mrs. Miller waves from the porch.' },
      { ap: 1, runway: 1, task: 'Deliver mail to Cedar Creek Strip', done: 'The ranger station has its mail.' },
      { ap: 3, runway: 1, task: 'Deliver mail to Coyote Wash Strip', done: 'Delivered to the trading post.' },
      { ap: 2, runway: 1, task: 'Deliver mail to Pelican Cay Strip', done: 'The island post office says thanks.' },
      { ap: 2, runway: 0, task: 'Finish at Coral Key', done: 'Every strip in the region got its mail today.' }
    ]
  }
];

(function () {
  var G = FA.Game.prototype;

  G.startMission = function (m) {
    var A = m.start.air;
    this.startFlight({ ap: m.start.ap, runway: m.start.runway || 0, wx: m.wx, tm: m.tm, start: A ? 'air' : 'runway', fuel: 1 });
    if (A) { // mission that starts in the air at a set spot
      var P = this.plane, gh = this.world.groundAt(A.x, A.z);
      P.reset({ pos: [A.x, gh + A.agl, A.z], hdg: A.hdg, speed: A.kt / 1.944, gear: false, throttle: 0.65 });
      this.world.tiles.prebuild({ pos: P.pos, f: P.f }, 12000);
    }
    this.plane.burn = m.burn || 1;
    this.mission = { def: m, leg: 0, t0: this.time, comfort: 100, grades: [], done: false, rewound: 0, ls: null };
    this.setLeg();
    var L = m.legs[0];
    this.say(m.title, L.task + (A ? '.' : '. Take off when ready.'), 8);
  };

  // where a photo ring goes: beside the peak, toward the airport, at summit height
  function photoPoint(W, pt, ap) {
    var px = pt.peak[0], pz = pt.peak[1], dx = ap.x - px, dz = ap.z - pz, d = Math.hypot(dx, dz) || 1;
    var x = px + dx / d * 650, z = pz + dz / d * 650, y = Math.max(W.heightAt(px, pz) + 40, W.groundAt(x, z) + 180);
    return { x: x, z: z, y: y, r: 70, name: pt.name };
  }

  G.setLeg = function () {
    var M = this.mission, L = M.def.legs[M.leg], W = this.world;
    var ap = L.ap !== undefined ? W.airports[L.ap] : null;
    this.destAp = ap; this.destRw = ap && L.runway !== undefined ? ap.runways[L.runway] : null;
    this.preferRw = this.destRw || (ap && ap.runways[0]);
    if (!M.ls || M.ls.leg !== M.leg) { // fresh state for this leg (kept when going back 2 minutes)
      var ls = M.ls = { leg: M.leg };
      if (L.type === 'touchgo') ls.n = 0;
      if (L.type === 'photo') { ls.i = 0; ls.armed = true; var home = W.airports[M.def.start.ap]; ls.pts = L.points.map(function (pt) { return photoPoint(W, pt, home); }); }
      if (L.type === 'search') {
        var bx, bz, tries = 0; // the boat drifts somewhere in the search area, on open water
        do { var a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * L.radius * 0.8; bx = L.area[0] + Math.cos(a) * r; bz = L.area[1] + Math.sin(a) * r; tries++; }
        while (W.heightAt(bx, bz) > W.water - 3 && tries < 50);
        ls.boat = [bx, bz]; ls.spotted = false; ls.turn = 0; ls.prevHdg = null; ls.hiWarn = 0;
      }
    }
    if (L.type === 'road' && !this.divert) { // point the arrow at the nearest stretch of the highway
      var near = FA.Map.places(this).filter(function (p) { return p.kind === 'Highway' && (!L.road || p.name === L.road); })[0];
      if (near) { this.setDivert(near); this.toasts = []; }
    }
    this.marksT = -1;
  };

  // the waypoint the mission card points at for legs that aren't a landing
  G.missionWaypoint = function () {
    var M = this.mission; if (!M || M.done) return null;
    var L = M.def.legs[M.leg], ls = M.ls; if (!ls) return null;
    if (L.type === 'photo' && ls.pts[ls.i]) { var q = ls.pts[ls.i]; return { x: q.x, z: q.z, y: q.y, name: q.name + ' ring', sub: 'photo ' + (ls.i + 1) + ' of ' + ls.pts.length + ' · ' + Math.round(q.y * 3.281 / 100) * 100 + ' ft' }; }
    if (L.type === 'search') {
      if (!ls.spotted) return { x: L.area[0], z: L.area[1], name: 'Search area', sub: 'search below 1,500 ft', r: L.radius };
      return { x: ls.boat[0], z: ls.boat[1], name: 'The boat', sub: 'circled ' + Math.min(100, Math.round(Math.abs(ls.turn) / 3.3)) + '%' };
    }
    return null;
  };

  // finish the current leg and move on
  G.advanceLeg = function (msg) {
    var M = this.mission, leg = M.def.legs[M.leg];
    this.toast('Leg ' + (M.leg + 1) + ' complete', leg.done, 'land');
    this.missionLegT = this.time;
    M.leg++;
    if (M.leg >= M.def.legs.length) { this.missionComplete(); return; }
    this.setLeg();
    this.say('Next: ' + M.def.legs[M.leg].task, msg || 'Take off when ready.', 8);
  };

  // a touch-and-go just happened (called from the landing code)
  G.missionTouchGo = function (landing) {
    var M = this.mission; if (!M || M.done) return;
    var L = M.def.legs[M.leg];
    if (L.type !== 'touchgo' || !landing || landing.rw !== this.destRw) return;
    M.ls.n++;
    if (landing.grade) M.grades.push(landing.grade);
    if (FA.radio) FA.radio.post(['cs', 'r_tg' + Math.min(3, M.ls.n)]);
    if (M.ls.n >= L.count) this.advanceLeg('Come around and land for a full stop.');
    else this.say('Touch-and-go ' + M.ls.n + ' of ' + L.count, 'Climb out, come around and do it again.', 5);
  };

  // markers in the world for the current leg: a photo ring that faces you, or the drifting boat
  G.missionMarks = function () {
    var M = this.mission, P = this.plane, W = this.world, R = this.R;
    if (!M || M.done || !M.ls) { if (this.marksOn) { R.setMarks(null, null); this.marksOn = false; } return; }
    var L = M.def.legs[M.leg], ls = M.ls;
    if (L.type !== 'photo' && L.type !== 'search') { if (this.marksOn) { R.setMarks(null, null); this.marksOn = false; } return; }
    if (this.marksT >= 0 && this.time - this.marksT < 0.5) return;
    this.marksT = this.time; this.marksOn = true;
    var un = new FA.MeshBuilder(), lit = new FA.MeshBuilder(), up = [0, 1, 0];
    if (L.type === 'photo') {
      ls.pts.forEach(function (q, k) {
        if (k < ls.i) return;
        var dx = q.x - P.pos[0], dz = q.z - P.pos[2], d = Math.hypot(dx, dz) || 1, right = [-dz / d, 0, dx / d];
        var col = k === ls.i ? [1.0, 0.78, 0.30] : [0.36, 0.84, 0.94], Rr = q.r, w = 5, N = 32;
        for (var j = 0; j < N; j++) {
          var a0 = j / N * Math.PI * 2, a1 = (j + 1) / N * Math.PI * 2;
          var Pt = function (a, rad) { return V.add([q.x, q.y, q.z], V.add(V.scale(right, Math.cos(a) * rad), V.scale(up, Math.sin(a) * rad))); };
          un.quad(Pt(a0, Rr - w), Pt(a1, Rr - w), Pt(a1, Rr), Pt(a0, Rr), col);
        }
      });
    } else if (ls.boat) {
      var bx = ls.boat[0], bz = ls.boat[1], y = W.water, rot = 0.6, k2 = 1.8, cs = Math.cos(rot), sn = Math.sin(rot);
      lit.box(bx, y - 1, bz, 11 * k2, 2.0 * k2, 3.6 * k2, rot, [0.92, 0.93, 0.95], [0.75, 0.55, 0.35]);                       // hull with a wooden deck
      lit.box(bx - cs * 1.5 * k2, y + 2.2, bz - sn * 1.5 * k2, 3.6 * k2, 2.2 * k2, 2.6 * k2, rot, [0.25, 0.45, 0.75]);         // cabin
      lit.box(bx + cs * 3.2 * k2, y + 2.2, bz + sn * 3.2 * k2, 1.4 * k2, 0.5 * k2, 1.4 * k2, rot, [1.0, 0.45, 0.1]);           // orange life raft
      // bright green sea-dye patch around the boat, so it can be spotted from the air
      var N = 24, c0 = [bx, y + 0.25, bz], dye = [0.32, 0.88, 0.6];
      for (var j = 0; j < N; j++) {
        var a0 = j / N * Math.PI * 2, a1 = (j + 1) / N * Math.PI * 2, r0 = 70 + 9 * Math.sin(a0 * 3) + 6 * Math.sin(a0 * 5 + 1), r1 = 70 + 9 * Math.sin(a1 * 3) + 6 * Math.sin(a1 * 5 + 1);
        un.tri(c0, [bx + Math.cos(a1) * r1, y + 0.25, bz + Math.sin(a1) * r1], [bx + Math.cos(a0) * r0, y + 0.25, bz + Math.sin(a0) * r0], dye, [0, 1, 0]);
      }
    }
    R.setMarks(un.array(), lit.array());
  };

  G.missionTimeLeft = function () {
    var M = this.mission;
    return M && M.def.timeLimit ? M.def.timeLimit - (this.time - M.t0) : null;
  };

  // called every frame while flying
  G.missionTick = function (dt) {
    var M = this.mission, P = this.plane;
    if (!M || M.done) return;
    // passenger comfort: steep banks, hard pulls, stalls and big descents upset passengers
    if (M.def.comfort && !P.onGround) {
      var e = P.euler(), bank = Math.abs(e.bank) / FA.DEG, vs = P.vel[1] * FA.FPM;
      if (bank > 40) M.comfort -= dt * 2.5;
      if (P.stalled) M.comfort -= dt * 6;
      if (vs < -1800) M.comfort -= dt * 2;
      if (Math.abs(P.q) > 0.45) M.comfort -= dt * 3;
      M.comfort = Math.max(0, M.comfort);
    }
    // scripted engine failure (Highway Hero)
    if (M.def.engineFailAfter && !this.engineOut && this.time - M.t0 > M.def.engineFailAfter) {
      this.failEngine('mission');
      if (FA.radio) FA.radio.post(['cs', 'r_highway']);
    }
    var L = M.def.legs[M.leg], ls = M.ls, kt = P.ias * FA.KT;
    if (L.type === 'photo' && ls && ls.pts[ls.i]) {
      var q = ls.pts[ls.i], dh = Math.hypot(q.x - P.pos[0], q.z - P.pos[2]), dv = Math.abs(P.pos[1] - q.y);
      if (dh > 400) ls.armed = true;
      if (ls.armed && dh < q.r + 25 && dv < q.r) {
        ls.armed = false;
        if (kt > L.maxKt) this.say('Too fast: the photo is blurry', 'Slow below ' + L.maxKt + ' kt and come around through the ring again.', 6);
        else {
          ls.i++; this.A.tone(1250, 0.12, 0.05, 'sine');
          if (FA.radio) FA.radio.post(['cs', 'r_photo']);
          if (ls.i >= ls.pts.length) this.advanceLeg('Head back and land.');
          else this.toast('Photo of ' + q.name, 'Great shot! Next: ' + ls.pts[ls.i].name + '.', 'star');
          this.marksT = -1;
        }
      }
    }
    if (L.type === 'search' && ls && ls.boat && !P.onGround) {
      var db = Math.hypot(ls.boat[0] - P.pos[0], ls.boat[1] - P.pos[2]);
      if (!ls.spotted) {
        if (db < 950 && P.agl < 460) {
          ls.spotted = true; this.marksT = -1;
          this.say('Boat spotted!', 'Circle it once so the coast guard can see where it is.', 7);
          if (FA.radio) FA.radio.post(['cs', 'r_spotted']);
        } else if (db < 1500 && P.agl >= 460 && this.time - ls.hiWarn > 25) { ls.hiWarn = this.time; this.say('Too high to spot anything', 'Come down below 1,500 ft to search.', 5); }
      } else if (db < 2200) {
        var h = P.euler().hdg;
        if (ls.prevHdg !== null) ls.turn += FA.wrapAngle((h - ls.prevHdg) * FA.DEG) / FA.DEG;
        ls.prevHdg = h;
        if (Math.abs(ls.turn) >= 330) { if (FA.radio) FA.radio.post(['cs', 'r_circled']); this.advanceLeg('Fly back to Coral Key.'); }
      } else ls.prevHdg = null;
    }
    this.missionMarks();
    var left = this.missionTimeLeft();
    if (left !== null && left <= 0) this.missionFail(M.def.failText || ('Out of time. ' + (M.def.id === 'kidney' ? 'The hospital had to find another donor.' : 'The patient was flown out by helicopter instead.')));
  };

  // ---- rewind: a snapshot every 10 s so any crash can go back about 2 minutes (missions then earn 1 star max)
  function clonePlane(P) {
    var o = {};
    for (var k in P) {
      if (!P.hasOwnProperty(k)) continue;
      var v = P[k];
      if (v === null || typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') o[k] = v;
      else if (Array.isArray(v)) o[k] = v.slice();
    }
    return o;
  }
  G.missionSnap = function () {
    var M = this.mission, f = this.flight;
    if ((M && M.done) || f.crashed || this.mode !== 'flight') return;
    var S = this.snaps || (this.snaps = []), last = S[S.length - 1];
    if (last && this.time - last.t < 10) return;
    S.push({ t: this.time, plane: clonePlane(this.plane), engineOut: this.engineOut ? JSON.parse(JSON.stringify(this.engineOut)) : null,
      airTime: this.airTime, ls: M && M.ls ? JSON.parse(JSON.stringify(M.ls)) : null, leg: M ? M.leg : 0, comfort: M ? M.comfort : 0, grades: M ? M.grades.slice() : [], canRefuel: !!f.canRefuel, everAirborne: f.everAirborne });
    if (S.length > 20) S.shift();
  };
  G.canRewind = function () { return !!(this.snaps && this.snaps.length); };
  G.rewind = function (secs) {
    var M = this.mission, P = this.plane, now = this.time, SN = this.snaps, snap = SN[0];
    for (var i = SN.length - 1; i >= 0; i--) if (SN[i].t <= now - secs) { snap = SN[i]; break; }
    this.snaps = SN.filter(function (x) { return x.t <= snap.t; });
    var sp = snap.plane;
    for (var k in sp) P[k] = Array.isArray(sp[k]) ? sp[k].slice() : sp[k];
    P.crashed = false; P.turnHold = null;
    this.engineOut = snap.engineOut ? JSON.parse(JSON.stringify(snap.engineOut)) : null;
    this.airTime = snap.airTime; this.time = snap.t;
    if (M) { M.leg = snap.leg; M.ls = snap.ls ? JSON.parse(JSON.stringify(snap.ls)) : null; M.comfort = snap.comfort; M.grades = snap.grades.slice(); M.done = false; M.rewound++; this.divert = null; this.setLeg(); }
    this.flight = {
      startedOnGround: P.onGround, airborneSince: P.onGround ? null : 0, liftoffRunway: null,
      everAirborne: snap.everAirborne, firstFlightDone: true, landing: null, rollout: null, stoppedT: 0,
      rollAcc: 0, rollIdle: 0, loop: { stage: 0, t: 0 }, stall: null, lowPass: null, callouts: {}, lastTouch: -10,
      crashed: false, crashT: 0, reportShown: false, canRefuel: snap.canRefuel, earned: [], resumed: true
    };
    this.world.tiles.prebuild({ pos: P.pos, f: P.f }, 12000);
    this.ctl.pitch = 0; this.ctl.roll = 0; this.keys = {}; this.selectDown = null;
    this.simSpeed = 1; this.camSmooth = null; this.smoke = []; this.shake = 0; this.refuel = null; this.rings = null;
    this.aheadT = 0; this.speedClearAt = 0;
    this.active = true; this.mode = 'flight'; this.toasts = []; this.messages = [];
    var back = Math.round((now - snap.t) / 60 * 2) / 2;
    this.say(back >= 0.5 ? 'Back ' + back + (back === 1 ? ' minute' : ' minutes') : 'Back to the start', M ? 'You can still finish, but this mission now earns 1 star at most.' : 'Take two. You\'ve got this.', 7);
    if (FA.radio && FA.radio.reset) FA.radio.reset();
  };

  // the plane came to a stop after a landing
  G.missionStop = function (L) {
    var M = this.mission, leg = M.def.legs[M.leg], W = this.world, P = this.plane;
    if (L.onRunway && L.grade) {
      M.grades.push(L.grade);
      if (M.def.comfort && L.fpm > 400) M.comfort = Math.max(0, M.comfort - 15);
    }
    if (leg.type === 'road') {
      if (L.road && (!leg.road || L.runwayName === leg.road || (L.stopRw && L.stopRw.name === leg.road))) { this.advanceLeg(); return; }
      this.missionFail(L.road ? 'You landed on ' + L.runwayName + '. Safe, but this mission needed Highway 9.' : 'You landed safely, but not on Highway 9. Try again: hold Menu for the map.', true);
      return;
    }
    var here = L.stopRw && !L.stopRw.road ? L.stopRw : null;
    // stopped just beside the strip or runway you were heading for (on the grass next to it): close enough
    if (this.destRw && here !== this.destRw) {
      var lc = W.local(this.destRw, P.pos[0], P.pos[2]);
      if (Math.abs(lc.across) < this.destRw.wid / 2 + 25 && Math.abs(lc.along) < this.destRw.len / 2 + 60) here = this.destRw;
    }
    var atLeg = here && here.airport === this.destAp && (!this.destRw || here === this.destRw);
    if (this.engineOut) { this.missionFail('Emergency landing after the engine quit. The mission is over, but everyone walked away safely.', true); return; }
    if (!here) { this.missionFail(L.road ? 'You landed on ' + L.runwayName + '. Safe, but the mission is over.' : 'You landed away from an airport. Safe, but the mission is over.', true); return; }
    if (leg.type === 'touchgo' || leg.type === 'photo' || leg.type === 'search') {
      var more = leg.type === 'touchgo' ? 'That was a full stop. Take off and do ' + (leg.count - M.ls.n) + ' more touch-and-go' + (leg.count - M.ls.n > 1 ? 's' : '') + ': keep rolling and add power.' : 'Take off when ready: ' + leg.task.toLowerCase() + '.';
      this.say(here.airport.name, (here.airport.fuel ? 'Stay stopped to refuel. ' : '') + more, 7);
    } else if (atLeg) {
      this.advanceLeg((here.airport.fuel ? 'Stay stopped to refuel, then ' : '') + 'take off when ready.');
    } else {
      this.say(here.airport.name, (here.airport.fuel ? 'Stay stopped to refuel. ' : '') + 'Your destination is ' + this.destAp.name + '.', 6);
    }
    this.mode = 'flight';
  };

  G.missionComplete = function () {
    var M = this.mission, S = FA.Save.data, m = M.def;
    M.done = true;
    var mins = (this.time - M.t0) / 60;
    var gp = { A: 3, B: 2.5, C: 2, D: 1.5, F: 1 }, avg = M.grades.length ? M.grades.reduce(function (s, g) { return s + (gp[g] || 1); }, 0) / M.grades.length : 2;
    var stars = Math.max(1, Math.min(3, Math.round(avg - (m.comfort && M.comfort < 60 ? 1 : 0))));
    if (M.rewound) stars = 1;
    var prev = S.missions[m.id] || {};
    S.missions[m.id] = { done: true, stars: Math.max(prev.stars || 0, stars), best: prev.best ? Math.min(prev.best, mins) : mins };
    FA.Save.save();
    this.award('mission_first');
    if (m.id === 'kidney') this.award('lifesaver');
    if (m.id === 'grandtour') this.award('grand_tour');
    var n = Object.keys(S.missions).filter(function (k) { return S.missions[k].done; }).length;
    if (n >= 5) this.award('frequent_flyer');
    if (n >= FA.MISSIONS.length) this.award('all_missions');
    this.missionDoneT = this.time;
    this.mode = 'report';
    if (this.onMission) this.onMission({ ok: true, rewound: M.rewound, def: m, stars: stars, mins: mins, comfort: m.comfort ? Math.round(M.comfort) : null, grades: M.grades, earned: (this.flight.earned || []).slice() });
  };

  G.missionFail = function (why, safe) {
    var M = this.mission;
    if (!M || M.done) return;
    M.done = true;
    this.mode = 'report';
    if (this.onMission) this.onMission({ ok: false, def: M.def, reason: why, safe: !!safe, earned: (this.flight.earned || []).slice() });
  };

  FA.missionsDone = function () {
    var S = FA.Save.data.missions; return FA.MISSIONS.filter(function (m) { return S[m.id] && S[m.id].done; }).length;
  };
})();
