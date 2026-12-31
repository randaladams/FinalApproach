'use strict';
// Airports, weather, time of day and achievement definitions.

FA.AIRPORTS = [
  {
    id: 'greenfield', name: 'Greenfield Regional', biome: 'plains', difficulty: 1, seed: 1101, ox: 0, oz: 0, R: 20000, fuel: true,
    desc: 'Long runway on open farmland. The easiest place to learn takeoffs and landings.',
    runways: [
      { name: 'Greenfield', x: 0, z: 0, hdg: 90, len: 1600, wid: 30, elev: 250, surface: 'asphalt', main: true },
      { name: 'Miller Farm Strip', x: 2600, z: -3600, hdg: 20, len: 560, wid: 20, elev: 'auto', surface: 'grass' }
    ],
    town: { x: -2600, z: 2400 }
  },
  {
    id: 'pineridge', name: 'Pine Ridge Valley', biome: 'mountains', difficulty: 3, seed: 2202, ox: -45000, oz: -30000, R: 24000, fuel: true,
    desc: 'Runway in a narrow valley with peaks on both sides. Approach along the valley and watch the downdrafts.',
    runways: [
      { name: 'Pine Ridge', x: 0, z: 0, hdg: 90, len: 1500, wid: 30, elev: 650, surface: 'asphalt', main: true },
      { name: 'Cedar Creek Strip', x: -1500, z: -5600, hdg: 0, len: 520, wid: 20, elev: 'auto', surface: 'grass' }
    ],
    valleys: [[[-10000, 0], [-4000, 300], [0, 0], [4000, -250], [10000, 200]], [[-1500, 0], [-1500, -3000], [-1500, -7500], [-1500, -10500]]],
    town: { x: 3600, z: -150 }
  },
  {
    id: 'coralkey', name: 'Coral Key', biome: 'island', difficulty: 2, seed: 3303, ox: 46000, oz: 42000, R: 16000, fuel: true,
    desc: 'Island runway surrounded by ocean. Land short of the water, and expect sea breezes.',
    runways: [
      { name: 'Coral Key', x: 0, z: 0, hdg: 120, len: 1400, wid: 30, elev: 6, surface: 'asphalt', main: true },
      { name: 'Pelican Cay Strip', x: 4300, z: 3100, hdg: 60, len: 480, wid: 18, elev: 5, surface: 'grass' }
    ],
    islands: [[0, 0, 2700, 1150, 120], [4300, 3100, 900, 520, 60], [-3800, -2600, 900, 700, 90], [2400, -4200, 600, 450, 40], [-5200, 3600, 700, 600, 70]],
    town: { x: -900, z: -900 }
  },
  {
    id: 'redmesa', name: 'Red Mesa', biome: 'desert', difficulty: 2, seed: 4404, ox: -44000, oz: 40000, R: 22000, fuel: true,
    desc: 'High desert at 4,300 ft. Thin air means longer takeoff runs. Mesas rise all around.',
    runways: [
      { name: 'Red Mesa', x: 0, z: 0, hdg: 160, len: 1800, wid: 30, elev: 1300, surface: 'asphalt', main: true },
      { name: 'Coyote Wash Strip', x: -4500, z: 2600, hdg: 70, len: 600, wid: 20, elev: 'auto', surface: 'grass' }
    ],
    town: { x: 2600, z: 1800 }
  },
  {
    id: 'glacier', name: 'Glacier Point', biome: 'arctic', difficulty: 4, seed: 5505, ox: 40000, oz: -46000, R: 24000, fuel: true,
    desc: 'Snow-covered fjord with towering peaks. Short runway, cold air and tricky winds.',
    runways: [
      { name: 'Glacier Point', x: 0, z: 0, hdg: 40, len: 1300, wid: 30, elev: 120, surface: 'asphalt', main: true },
      { name: 'Ice Field Strip', x: 3600, z: -3200, hdg: 47, len: 600, wid: 22, elev: 'auto', surface: 'snow' }
    ],
    valleys: [[[-7000, 8340], [0, 0], [7000, -8340]], [[0, 0], [1800, -1700], [3600, -3200], [5200, -4600], [8600, -7800]]],
    town: { x: -1700, z: 900 }
  }
];

// Roads you can land on in an emergency (world coordinates, meters; x east, z south)
FA.ROADS = [
  { name: 'Highway 9', pts: [[6000, 5500], [14000, 11500], [22000, 16000], [30000, 24500], [35500, 31000]] },
  { name: 'Desert Route 66', pts: [[-28000, 20000], [-36000, 29000], [-50500, 35500], [-57000, 46000], [-60000, 58000]] },
  { name: 'Mountain Pass Road', pts: [[-66000, -28500], [-58000, -29000], [-52600, -29300]] }
];

// vis = visibility (m), wind kt [min,max], gust kt, turb 0..1, clouds = puff clusters, layer = overcast height AGL
FA.WEATHER = [
  { id: 'clear', name: 'Clear', vis: 40000, wind: [0, 6], gust: 0, turb: 0.08, clouds: 10, layer: 0, precip: null },
  { id: 'cloudy', name: 'Cloudy', vis: 25000, wind: [5, 10], gust: 3, turb: 0.25, clouds: 45, layer: 0, precip: null },
  { id: 'windy', name: 'Gusty crosswind', vis: 30000, wind: [16, 22], gust: 9, turb: 0.6, clouds: 22, layer: 0, precip: null, cross: true },
  { id: 'rain', name: 'Rain', vis: 7000, wind: [8, 13], gust: 5, turb: 0.35, clouds: 14, layer: 600, precip: 'rain' },
  { id: 'fog', name: 'Fog', vis: 1100, wind: [0, 4], gust: 0, turb: 0.05, clouds: 0, layer: 250, precip: null },
  { id: 'snow', name: 'Snow', vis: 3500, wind: [6, 11], gust: 4, turb: 0.25, clouds: 10, layer: 700, precip: 'snow' },
  { id: 'storm', name: 'Thunderstorm', vis: 4000, wind: [17, 26], gust: 10, turb: 0.55, clouds: 20, layer: 480, precip: 'rain', lightning: true }
];

FA.TIMES = [
  { id: 'day', name: 'Day', sunElev: 48, sunAz: 150 },
  { id: 'sunset', name: 'Sunset', sunElev: 4, sunAz: 255 },
  { id: 'night', name: 'Night', sunElev: -25, sunAz: 300, moonElev: 35, moonAz: 120 }
];

FA.APPROACH_DIST = { close: 1852, mid: 3704, far: 7408 }; // 1, 2 and 4 nautical miles from the aiming point

FA.STARTS = [
  { id: 'runway', name: 'On the runway' },
  { id: 'final', name: 'Final approach' },
  { id: 'air', name: 'In the air' }
];

FA.ACH_CATS = ['All', 'Flying', 'Landings', 'Weather', 'Explorer', 'Missions'];

FA.ACHIEVEMENTS = [
  { id: 'first_flight', cat: 'Flying', name: 'First Flight', desc: 'Take off for the first time', icon: 'plane' },
  { id: 'high_flyer', cat: 'Flying', name: 'High Flyer', desc: 'Climb above 10,000 ft', icon: 'up' },
  { id: 'speed', cat: 'Flying', name: 'Need for Speed', desc: 'Reach 160 knots', icon: 'bolt' },
  { id: 'barrel_roll', cat: 'Flying', name: 'Barrel Roll', desc: 'Roll a full 360° (turn flight assist off)', icon: 'roll' },
  { id: 'loop', cat: 'Flying', name: 'Loop the Loop', desc: 'Fly a complete loop', icon: 'loop' },
  { id: 'stall_recovery', cat: 'Flying', name: 'Stall Recovery', desc: 'Recover from a stall above 500 ft', icon: 'warn' },
  { id: 'low_pass', cat: 'Flying', name: 'Buzz the Tower', desc: 'Fly over a runway below 50 ft at 80+ kt without touching', icon: 'bolt' },

  { id: 'wheels_down', cat: 'Landings', name: 'Wheels Down', desc: 'Complete your first landing', icon: 'land' },
  { id: 'butter', cat: 'Landings', name: 'Butter', desc: 'Touch down softer than 60 fpm', icon: 'star' },
  { id: 'smooth_operator', cat: 'Landings', name: 'Smooth Operator', desc: 'Three A-grade landings in a row', icon: 'star', target: 3 },
  { id: 'centerline', cat: 'Landings', name: 'Centerline Hero', desc: 'Touch down within 6 ft of the centerline', icon: 'target' },
  { id: 'on_numbers', cat: 'Landings', name: 'On the Numbers', desc: 'Touch down within 100 ft of the aiming point', icon: 'target' },
  { id: 'touch_go', cat: 'Landings', name: 'Touch and Go', desc: 'Land and take off again without stopping', icon: 'loop' },
  { id: 'full_stop', cat: 'Landings', name: 'Full Stop', desc: 'Land and stop on the runway', icon: 'stop' },
  { id: 'go_around', cat: 'Landings', name: 'Go Around', desc: 'Abort a landing below 200 ft and climb back above 500 ft', icon: 'up' },
  { id: 'circuit', cat: 'Landings', name: 'Round Trip', desc: 'Touch and go, fly back around and land on the same runway', icon: 'loop' },

  { id: 'rain', cat: 'Weather', name: 'Singing in the Rain', desc: 'Land safely in rain', icon: 'drop' },
  { id: 'crosswind', cat: 'Weather', name: 'Crosswind Champion', desc: 'Land with a 10+ kt crosswind', icon: 'wind' },
  { id: 'snow', cat: 'Weather', name: 'Snow Bird', desc: 'Land safely in snow', icon: 'snow' },
  { id: 'fog', cat: 'Weather', name: 'Pea Soup', desc: 'Land in fog', icon: 'fog' },
  { id: 'storm', cat: 'Weather', name: 'Storm Chaser', desc: 'Land in a thunderstorm', icon: 'bolt' },
  { id: 'night', cat: 'Weather', name: 'Night Owl', desc: 'Land at night', icon: 'moon' },
  { id: 'sunset', cat: 'Weather', name: 'Golden Hour', desc: 'Land at sunset', icon: 'sun' },

  { id: 'globetrotter', cat: 'Explorer', name: 'Globetrotter', desc: 'Land at all five airports', icon: 'globe', target: 5 },
  { id: 'bush_pilot', cat: 'Explorer', name: 'Bush Pilot', desc: 'Land on a backcountry strip', icon: 'tree' },
  { id: 'hopper', cat: 'Explorer', name: 'Airport Hopper', desc: 'Take off from one runway and land on another', icon: 'globe' },
  { id: 'dead_stick', cat: 'Explorer', name: 'Dead Stick', desc: 'Land safely after an engine failure', icon: 'warn' },
  { id: 'highway', cat: 'Explorer', name: 'Highway Hero', desc: 'Land on a highway', icon: 'land' },
  { id: 'pit_stop', cat: 'Explorer', name: 'Pit Stop', desc: 'Refuel at an airport and keep flying', icon: 'drop' },

  { id: 'mission_first', cat: 'Missions', name: 'First Assignment', desc: 'Complete any mission', icon: 'star' },
  { id: 'lifesaver', cat: 'Missions', name: 'Lifesaver', desc: 'Deliver the donor kidney in time', icon: 'target' },
  { id: 'grand_tour', cat: 'Missions', name: 'Grand Tour', desc: 'Complete the Grand Tour of all five airports', icon: 'globe' },
  { id: 'frequent_flyer', cat: 'Missions', name: 'Frequent Flyer', desc: 'Complete five different missions', icon: 'plane', target: 5 },
  { id: 'all_missions', cat: 'Missions', name: 'Chief Pilot', desc: 'Complete every mission', icon: 'star' }
];

// ---- version shown on the main menu, plus what changed in each build (newest first)
FA.version = function () {
  var v = '';
  try { if (window.AndroidBridge && AndroidBridge.version) v = AndroidBridge.version(); } catch (e) {}
  return v || 'dev';
};
FA.buildOf = function (v) { var m = /\.(\d+)$/.exec(v || ''); return m ? +m[1] : 0; };
FA.CHANGES = [
  { build: 25, items: ['Holding climb no longer stalls: it climbs at the best speed', 'More engine power: cruise throttle climbs about 500 ft a minute', 'Fuel tank 50% bigger'] },
  { build: 24, items: ['Settings > Check for updates: finds and installs new versions from GitHub'] },
  { build: 23, items: ['5 new missions (23 total): Touch-and-Go School, Peak Photographer, Highway Hero, Lost at Sea, Strip Hopper', 'Auto-flare now helps with engine-out landings too', 'New tower calls for the new missions'] },
  { build: 22, items: ['Look left and right out the side windows (tap Menu)', 'Every mission now explains its challenge'] },
  { build: 21, items: ['Fixed: turns stuck near 10° when flying slow or low', 'Each tap of Left / Right now banks 4° right away', 'Holding the other way levels out, then keeps turning'] },
  { build: 20, items: ['Map: hold the Menu button (or Map in the pause menu)', 'Nearest airports, strips and highways, with glide range', 'Pick a place on the map and the arrow guides you there'] },
  { build: 19, items: ['Go back 2 minutes after any crash, not just on missions'] },
  { build: 18, items: ['Smoother turns: the bank stays when you let go', 'Turns hold your altitude; easy 2-minute turns', 'No takeoff radio calls after going back 2 minutes'] },
  { build: 17, items: ['Go back 2 minutes after a crash on a mission (1 star max)', 'Flight speed only stops for ground within 2 NM', 'Every mission starts with a full tank', 'Louder thunder', 'Confirm before quitting or exiting', 'Version number and this list'] },
  { build: 16, items: ['Landing fix: no more bouncing after touchdown', 'Steadier 2x / 4x flight speed', '9 new missions (18 total)'] },
  { build: 15, items: ['Warnings moved to the lower right', 'More fuel on missions', 'Flight speed watches the terrain ahead'] }
];
