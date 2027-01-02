/* The survey notebook: the story so far, the next job, goals and a daily task. Reads the saves only (the game is shipped as a compiled bundle). */
import { fieldbook } from '/JORJ1989F03/games/shared/fieldbook.js';

const JOBS = [['hatchet', 'Find something sharp in the wreck'], ['gather', 'Gather 12 sticks and 4 stones'], ['fire', 'Build a campfire'], ['shelter', 'Build a shelter: roof, walls and a bed'], ['storm', 'Sleep through the first storm'], ['moved', 'Find what changed in the night'], ['battery', 'Find a battery for the radio'], ['tidecut', 'Search Tide Cut'],
  ['cabin', 'Find Reeve’s cabin in Pine Wood'], ['bench', 'Build a workbench'], ['tower', 'Sight the wood from the fire tower'], ['changed', 'Sleep at home'], ['rootcellar', 'Search the Root Cellar'],
  ['grapnel', 'Make a rope and hook'], ['ropestair', 'Climb the Rope Stair'], ['gallery', 'Search the Long Gallery'], ['hut', 'Call Dell from the weather hut'], ['dripstair', 'Climb down the Drip Stair'],
  ['cold', 'Make a fur coat and iron cleats'], ['mast', 'Reach the Relay Nine mast'], ['whiteout', 'Live through the whiteout'], ['underice', 'Go under the ice'],
  ['hallopen', 'Fit the five joints'], ['rooms', 'Walk the rooms that shift'], ['choice', 'Decide what the notice says'], ['door', 'Go through the door they left']];
const fill = s => ({ goals: s.goals || {}, day: s.day || 1, stats: s.stats || {} });
const done = s => JOBS.filter(j => s.goals[j[0]]).length;
const joints = s => ['tidecut', 'rootcellar', 'gallery', 'dripstair', 'underice'].filter(k => s.goals[k]).length;

fieldbook({
  id: 'walls', title: 'Survey notebook',
  load: read => { const all = ['auto', 's1', 's2', 's3'].map(k => read('wtm_' + k)).filter(x => x && x.st).sort((a, b) => (b.at || 0) - (a.at || 0)); return all.length ? { ...fill(all[0].st), live: true } : fill({}); },
  onMenu: () => !!document.getElementById('menu')?.children.length && document.getElementById('menu').getClientRects().length > 0,
  notes: [
    [s => true, 'Ashore', 'A wreck on the tide line, a radio that needs power, and a map that will not stay true.'],
    [s => s.goals.moved, 'One wall', 'It is not where you left it.'],
    [s => s.goals.cabin, 'Reeve’s cabin', 'Someone was here before you.'],
    [s => s.goals.changed, 'Seen to', 'Anything left loose gets tidied. Something is keeping house.'],
    [s => s.goals.hut, 'Dell answers', 'You raised Dell from the weather hut, and heard the rest of it.'],
    [s => s.goals.mast, 'Relay Nine', 'The mast on the bare hill.'],
    [s => s.goals.hallopen, 'Five joints', 'They fit.'],
    [s => s.goals.door, 'The door they left', 'You went through it.']
  ],
  next: s => {
    const j = JOBS.find(x => !s.goals[x[0]]);
    return [j ? 'Next: ' + j[1] + '.' : 'The notice is decided and the door is behind you.',
      'Day ' + s.day + '. Before dark: fire fed and a roof overhead. Anything left loose will be seen to.'];
  },
  goals: s => [
    { t: 'Finish the survey', need: JOBS.length, have: done(s) },
    { t: 'Recover the five joints', need: 5, have: joints(s) },
    { t: 'Reach day 10', need: 10, have: Math.min(10, s.day) }
  ],
  daily: [['Finish 2 more jobs', done, 2], ['Live 2 more days', s => s.day, 2]],
  cast: [['You.', 'The one who has to measure a place that moves.'], ['Dell.', 'A voice on the radio, and the one who packed your things.'], ['Reeve.', 'Came before. Left a cabin and what he found.']]
});
