'use strict';
// Every phrase the tower can say. tools/make_voice.py records each one (plus digits and numbers)
// into js/radio_audio.js. If you change or add a phrase here, re-run that tool.
// Part of the optional tower radio feature (see radio.js).
FA.RADIO_PHRASES = {
  // welcome on the main menu (played clean, not through the radio filter)
  app_first: 'Hi there, and welcome to Final Approach! New here? How to Fly in the menu covers the basics.',
  app_morning: 'Good morning, and welcome to Final Approach.', app_afternoon: 'Good afternoon, and welcome to Final Approach.',
  app_evening: 'Good evening, and welcome to Final Approach.', app_late: 'Burning the midnight oil? Welcome to Final Approach.',
  app_tail_1: 'Grab a seat, the sky is waiting.', app_tail_2: 'Clear skies and soft landings.', app_tail_3: 'Ready when you are, captain.',
  // call sign and towers
  cs: 'Skylark two four,', cs_end: 'Skylark two four.', cs_q: 'Skylark two four!',
  t_greenfield: 'Greenfield Regional Tower,', t_pineridge: 'Pine Ridge Tower,', t_coralkey: 'Coral Key Tower,', t_redmesa: 'Red Mesa Tower,', t_glacier: 'Glacier Point Tower,',
  w_greenfield: 'Welcome to Greenfield.', w_pineridge: 'Welcome to Pine Ridge.', w_coralkey: 'Welcome to Coral Key.', w_redmesa: 'Welcome to Red Mesa.', w_glacier: 'Welcome to Glacier Point.',
  s_miller: 'Miller Farm Strip', s_cedar: 'Cedar Creek Strip', s_pelican: 'Pelican Cay Strip', s_coyote: 'Coyote Wash Strip', s_icefield: 'Ice Field Strip',
  // greetings
  g_day1: 'good afternoon.', g_day2: 'hey there.', g_day3: 'good day.',
  g_eve1: 'good evening.', g_eve2: 'evening, nice evening for it.',
  g_night1: 'good evening, night owl.', g_night2: 'evening, late one tonight.',
  welcome: 'welcome!',
  // building blocks
  wind: 'Wind', at: 'at', gusting: 'gusting', calm: 'Winds are calm.',
  runway: 'Runway', runway_l: 'runway', cl_takeoff: 'cleared for takeoff.', cl_land: 'cleared to land.',
  onfinal: 'I have you on a', seeyou: 'I see you on about a', mile_final: 'mile final.',
  is_about: 'is about', miles_to_the: 'miles to the', shout: 'Give us a shout on final.',
  dir_0: 'north.', dir_1: 'northeast.', dir_2: 'east.', dir_3: 'southeast.', dir_4: 'south.', dir_5: 'southwest.', dir_6: 'west.', dir_7: 'northwest.',
  xw_1: 'Heads up, about', xw_2: 'knots of crosswind from the', left: 'left.', right: 'right.',
  // weather
  wx_clear_1: 'Beautiful day for flying.', wx_clear_2: 'Clear skies all the way out.', wx_clear_3: 'Smooth air today, enjoy it.',
  wx_cloudy_1: 'Some clouds around, nothing to worry about.', wx_cloudy_2: 'Few clouds out there, ceilings are high.',
  wx_windy_1: "It's gusty today, so stay on your toes.", wx_windy_2: 'Breezy one today, expect some bumps.',
  wx_rain_1: 'Bit wet out there. The runway is damp, so give yourself extra room to stop.', wx_rain_2: 'Light rain on the field, runway is wet.',
  wx_fog_1: 'Visibility is poor in the fog. Trust your instruments and the glide path lights.', wx_fog_2: 'Pretty foggy out there. The approach lights are on for you.',
  wx_snow_1: 'Snow is coming down. The runway was plowed, but braking will be slippery.', wx_snow_2: 'Snowing on the field, take it easy on the brakes.',
  wx_storm_1: 'Heads up, thunderstorms in the area. Expect turbulence.', wx_storm_2: "We've got storms around the field, so it'll be bumpy. Hang in there.",
  night_lights: 'Runway lights are up for you.',
  // flight events
  to_1: 'Nice takeoff,', to_1b: 'The sky is all yours.', to_2: 'looking good. Enjoy the flight, and come back and see us.', to_3: 'Smooth departure,', to_3b: 'Have fun up there.',
  gear_nag: 'friendly reminder, your wheels are still hanging out. Play Pause tucks them away.',
  high_alt: "you're getting up there. Nice view?",
  high_1: "You're looking a little high,", high_1b: 'Ease off the power.', high_2: 'Bit high on the glide path there. Lower the nose a touch.',
  low_1: "you're getting low. Add some power.", low_2: 'Looking low,', low_2b: 'Bring it up a bit.',
  gear_short: 'check your wheels! Gear looks up from here.',
  stall: 'Watch your airspeed,',
  land_A1: 'Ooh, smooth! Nice landing,', land_A2: 'Wow, we barely saw you touch down. Beautiful.', land_A3: 'Textbook! Nice one,',
  land_B1: 'Nice job,', land_B2: 'Good landing,',
  land_C1: 'Down and safe.', land_C2: 'Solid arrival,',
  land_D1: "Well, you're down.", land_D2: 'Firm one there. Everybody still has their teeth?',
  land_F1: 'That one rattled the windows up here.',
  rings_all: 'And right through every ring!',
  goaround_1: 'Going around, no problem. Come on back and try again.', goaround_2: 'Go around, no worries. Better safe than sorry.',
  circuit: 'Nice circuit! That is how the pros practice.',
  brake_1: 'Tap Select to brake when ready.', brake_2: "Brake when you're ready.", brake_3: 'Turn off when able.',
  offfield: "Uh, that's not exactly a runway. But we'll take it.",
  tng_1: 'Nice touch and go! Go around and try another.', tng_2: 'Touch and go, nice. Come on around for another one.',
  lowpass_1: 'Ha! Nice fly-by. The tower crew enjoyed that one.', lowpass_2: 'Whoa, low pass! You rattled the coffee cups up here.',
  far: "you're getting pretty far out. Turn back toward the field.",
  bolt_1: 'Lightning strike, about', bolt_2: 'miles out. Stay clear of that cell,', bolt_2s: 'mile out. Stay clear of that cell,',
  crash: 'Are you okay? Emergency crews are on their way.',
  // missions, fuel and emergencies
  m_Passenger: 'Got a passenger aboard today? Keep it smooth for them.', m_Medical: 'Medical flight, you have priority. The airspace is all yours.',
  m_Cargo: 'Cargo run today. Safe travels.', m_Charter: 'Hope your passengers brought their raincoats.', m_Sightseeing: 'Enjoy the sightseeing. The views are great today.', m_Training: 'First solo, huh? You will do great. We are all watching.',
  m_Rescue: 'Search and rescue today. Thanks for helping out. Fly low and keep your eyes peeled.',
  m_Emergency: 'Stay calm and fly the plane. You have got this.',
  // mission moments
  r_tg1: 'That is one. Nice work. Come around and do it again.', r_tg2: 'That is two. One more to go.', r_tg3: 'That is three! Bring it around for a full stop.',
  r_photo: 'Great shot! The photographer is thrilled.',
  r_spotted: 'We see them too! Circle the boat so the coast guard can find it.',
  r_circled: 'The coast guard is on the way. Great work. Head on home.',
  r_highway: 'We heard that engine quit. Stay calm and hold sixty five knots. Highway nine is right below you. Glide it in.',
  leg_1: 'Delivery confirmed. Nice work!', leg_2: 'All set here. You are good to go.', m_done: 'Mission accomplished! Great flying today.',
  m_kidney: 'The surgical team has it. You just saved a life.',
  fuel_1: 'Fuel truck is on the way. Sit tight.', fuel_2: 'Tanks are full. You are good to go.',
  low_fuel: 'you are getting low on fuel. Find a place to fill up.',
  engine_out: 'we see you lost your engine. Stay calm. Keep it around sixty five knots and pick a field or a road. You have got this.',
  engine_out_2: 'Nice and easy. Wings level, and slow it down right at the end.',
  road_landing: 'you landed on the highway? Well, that is one way to beat the traffic!',
  safe_down: 'Everyone okay? Great job getting it down.',
  hurry: 'the clock is ticking. Keep it moving.',
  handoff: 'Long way from home!',
  // small talk
  ch_plains_1: 'Crop duster working the fields to the north. He will stay low.', ch_plains_2: 'Fair warning, geese reported near the river this morning.', ch_plains_3: 'The diner on the field says the pie is fresh today.',
  ch_mountains_1: 'Expect downdrafts near the ridges. Keep your speed up.', ch_mountains_2: 'Pretty view of the peaks today, huh?', ch_mountains_3: 'Ranger station reports elk on the meadow. Stay above them.',
  ch_island_1: 'Seaplane traffic in the lagoon, no factor for you.', ch_island_2: 'Fishing boats heading out past the reef. Wave if you like.', ch_island_3: 'Sea breeze is picking up. Classic island afternoon.',
  ch_desert_1: 'High density altitude today, so expect a lazy climb.', ch_desert_2: 'Hot air balloons were up this morning, all landed now.', ch_desert_3: 'Watch for thermals over the mesas, they can toss you around.',
  ch_arctic_1: 'Ice Field strip was groomed this morning.', ch_arctic_2: 'Cold air means great performance. Enjoy it.', ch_arctic_3: 'Ski plane traffic on the glacier, no factor.',
  ch_gen_1: 'Traffic, a Cherokee doing pattern work. He has you in sight.', ch_gen_2: 'Radio check, loud and clear. Just making sure you are still with me.', ch_gen_3: 'Still with you. Shout if you need anything.',
  ch_storm: 'Another cell is building nearby. Keep clear of it.'
};

// Words for digits (read one by one, e.g. runway "two seven") and whole numbers (wind speed, miles).
FA.RADIO_DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'niner'];
FA.RADIO_MAXNUM = 60;
FA.radioNumberWords = function (n) {
  var ones = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty'];
  if (n < 20) return ones[n];
  return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '');
};
