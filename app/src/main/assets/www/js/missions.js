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
  }
];

(function () {
  var G = FA.Game.prototype;

  G.startMission = function (m) {
    this.startFlight({ ap: m.start.ap, runway: m.start.runway, wx: m.wx, tm: m.tm, start: 'runway', fuel: 1 });
    this.plane.burn = m.burn || 1;
    this.mission = { def: m, leg: 0, t0: this.time, comfort: 100, grades: [], done: false, rewound: 0 };
    this.setLeg();
    var L = m.legs[0];
    this.say(m.title, L.task + '. Take off when ready.', 8);
  };

  G.setLeg = function () {
    var M = this.mission, L = M.def.legs[M.leg], ap = this.world.airports[L.ap];
    this.destAp = ap; this.destRw = L.runway !== undefined ? ap.runways[L.runway] : null;
    this.preferRw = this.destRw || ap.runways[0];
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
      airTime: this.airTime, leg: M ? M.leg : 0, comfort: M ? M.comfort : 0, grades: M ? M.grades.slice() : [], canRefuel: !!f.canRefuel, everAirborne: f.everAirborne });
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
    if (M) { M.leg = snap.leg; M.comfort = snap.comfort; M.grades = snap.grades.slice(); M.done = false; M.rewound++; this.setLeg(); }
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
    var here = L.stopRw && !L.stopRw.road ? L.stopRw : null;
    var atLeg = here && here.airport === this.destAp && (!this.destRw || here === this.destRw);
    if (this.engineOut) { this.missionFail('Emergency landing after the engine quit. The mission is over, but everyone walked away safely.', true); return; }
    if (!here) { this.missionFail(L.road ? 'You landed on ' + L.runwayName + '. Safe, but the mission is over.' : 'You landed away from an airport. Safe, but the mission is over.', true); return; }
    if (atLeg) {
      this.toast('Leg ' + (M.leg + 1) + ' complete', leg.done, 'land');
      this.missionLegT = this.time;
      M.leg++;
      if (M.leg >= M.def.legs.length) { this.missionComplete(); return; }
      this.setLeg();
      this.say('Next: ' + M.def.legs[M.leg].task, (here.airport.fuel ? 'Stay stopped to refuel, then ' : '') + 'take off when ready.', 8);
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
