// The recommended way to bring down each site, step by step, and one special challenge per site.
// t: tool, y: height on the piece, gap: least distance between charges, f: which pieces, d: delay in seconds.
const abs = Math.abs, H = Math.hypot;
const col0 = (c) => c.kind === 'col' && c.floor === 0;
export const PLANS = {
  station: [
    { say: 'Cut the two steel posts that hold up the canopy.', t: 'cut', y: 1.2, gap: 1.5, f: (c) => c.kind === 'col' },
    { say: 'Now the brick walls of the shop. Hit them low and all the way round.', t: 'drill', y: 1.2, gap: 2.6, f: (c) => (c.kind === 'wall' || c.kind === 'inner') && c.bb[1] < 1.3, d: () => 0.4 }],
  stack: [{ say: 'Charge only the side facing the red lane. The back stays whole, so the chimney tips over like a tree.', t: 'drill', y: 1.2, gap: 0.9, f: (c) => c.floor < 2 && c.com[0] > -0.3 }],
  tenement: [
    { say: 'Start with the inside walls on the ground floor. The middle has to drop first.', t: 'drill', y: 1.2, gap: 1.9, f: (c) => c.kind === 'inner' && c.floor === 0 && c.bb[1] < 1.4 && c.bb[4] > 1 },
    { say: 'Then the outer walls, a moment later, so everything folds inwards.', t: 'drill', y: 1.2, gap: 1.9, f: (c) => c.kind === 'wall' && c.floor === 0 && c.bb[1] < 1.4 && c.bb[4] > 1, d: (c) => 0.35 + abs(c.com[0]) * 0.05 }],
  tower: [{ say: 'Cut the three legs on the meadow side and the pipe in the middle. The tank then falls away from the houses.', t: 'cut', y: 1.5, gap: 1, f: (c) => (c.kind === 'col' && c.floor === 0 && c.com[2] > -1 && c.com[1] < 3) || (c.kind === 'riser' && c.bb[1] < 1.5) }],
  garage: [{ say: 'Every deck hangs on these columns. Charge the ground floor, one row after another.', t: 'drill', y: 1.4, gap: 1, f: (c) => (c.kind === 'col' || c.kind === 'core') && c.floor === 0, d: (c) => (c.gx || 0) * 0.25 }],
  silos: [
    { say: 'Break the front row of silos at the base.', t: 'drill', y: 1.4, gap: 1.2, f: (c) => c.kind === 'silo' && c.floor === 0 && c.gz === 1 },
    { say: 'Then the back row, half a second later, so it leans onto the front.', t: 'drill', y: 1.4, gap: 1.2, f: (c) => c.kind === 'silo' && c.floor === 0 && c.gz === 0 && c.com[2] > -4, d: () => 0.5 }],
  viaduct: [{ say: 'Three columns per pier, seven piers. Charge them all and the deck unzips from one end.', t: 'drill', y: 2, gap: 1, f: (c) => c.kind === 'col' && c.com[1] < 4, d: (c) => c.gx * 0.3 }],
  block17: [
    { say: 'The walls between the flats carry the weight. Charge them on the ground floor.', t: 'drill', y: 1.4, gap: 1.9, f: (c) => c.kind === 'cross' && c.floor === 0, d: (c) => abs(c.gx - 3) * 0.2 },
    { say: 'Do the same two floors up, so the block breaks in the middle too.', t: 'drill', y: 7, gap: 1.9, f: (c) => c.kind === 'cross' && c.floor === 2, d: (c) => 0.2 + abs(c.gx - 3) * 0.2 }],
  meridian: [
    { say: 'Ground floor first: the core in the middle and every column.', t: 'drill', y: 2, gap: 1.6, f: (c) => (c.kind === 'col' || c.kind === 'core') && c.floor === 0, d: (c) => H(c.com[0], c.com[2]) * 0.03 },
    { say: 'Second floor, same again.', t: 'drill', y: 6.5, gap: 1.6, f: (c) => (c.kind === 'col' || c.kind === 'core') && c.floor === 1, d: (c) => 0.1 + H(c.com[0], c.com[2]) * 0.03 },
    { say: 'And halfway up, so the tower breaks into stories on the way down.', t: 'drill', y: 24.5, gap: 1.6, f: (c) => (c.kind === 'col' || c.kind === 'core') && c.floor === 6, d: (c) => 0.6 + H(c.com[0], c.com[2]) * 0.03 }],
  starlite: [
    { say: 'Ground floor columns, left to right.', t: 'drill', y: 1.8, gap: 1, f: col0, d: (c) => (c.gx || 0) * 0.33 },
    { say: 'The floor above, on the same rhythm.', t: 'drill', y: 6.5, gap: 1, f: (c) => c.kind === 'col' && c.floor === 1, d: (c) => (c.gx || 0) * 0.33 },
    { say: 'Fifth floor too. That gives you the wave.', t: 'drill', y: 18.4, gap: 1, f: (c) => c.kind === 'col' && c.floor === 5, d: (c) => 0.15 + (c.gx || 0) * 0.33 }],
  cooling: [{ say: 'Shoot the leaning legs on this side and sweep round. The open shell twists and tears itself apart.', t: 'drill', y: 1.6, gap: 0.7, f: (c) => c.kind === 'col' && c.com[0] > -6, d: (c) => abs(c.com[2]) * 0.015 }],
  riverside: [
    { say: 'Both stacks first. Charge the side facing the boiler house so they fall onto it.', t: 'drill', y: 1.4, gap: 0.9, f: (c) => c.kind === 'stack' && c.floor < 2 && c.com[2] > -20.2 },
    { say: 'Then cut the steel frame while the stacks are in the air.', t: 'cut', y: 1.5, gap: 1, f: col0, d: (c) => 2.5 + c.gz * 0.2 }],
  light: [{ say: 'Charge the side facing the red lane, two rings high. The light will lie down along the headland.', t: 'drill', y: 1.2, gap: 0.9, f: (c) => c.kind === 'stack' && c.floor < 2 && c.com[0] > -0.4 }],
  stand: [
    { say: 'The big concrete fins hold the seats. Charge them low, from left to right.', t: 'drill', y: 1.3, gap: 2.4, f: (c) => c.kind === 'fin' && c.bb[1] < 1.4, d: (c) => c.gx * 0.2 },
    { say: 'Cut the steel posts at the back and the roof comes down with it.', t: 'cut', y: 1.5, gap: 1, f: (c) => c.kind === 'col' && c.com[1] < 5, d: (c) => 0.3 + c.gx * 0.2 }],
  mast: [{ say: 'Two legs on the clearing side. Cut them and gravity does the rest.', t: 'cut', y: 2, gap: 1, f: (c) => c.kind === 'col' && c.floor === 0 && c.com[0] > 0 }],
  motel: [{ say: 'Ground floor walls, end to end. The rooms upstairs drop straight down.', t: 'drill', y: 1.2, gap: 2.5, f: (c) => (c.kind === 'wall' || c.kind === 'inner' || c.kind === 'col') && c.floor === 0 && c.bb[1] < 1.3, d: (c) => (c.com[0] + 18) * 0.03 },
    { say: 'And the tall road sign on its post.', t: 'drill', y: 1.2, gap: 1, f: (c) => c.kind === 'post' && c.bb[1] < 1, d: () => 0.6 }],
  court: [
    { say: 'Inside walls first. They stand right under the clock tower.', t: 'drill', y: 1.4, gap: 2, f: (c) => c.kind === 'inner' && c.floor === 0 && c.bb[1] < 1.5 },
    { say: 'Outer walls and the porch, half a second later.', t: 'drill', y: 1.4, gap: 2.2, f: (c) => (c.kind === 'wall' || c.kind === 'col') && c.floor === 0 && c.bb[1] < 1.5, d: () => 0.5 }],
  gantry: [{ say: 'Cut all four legs. The two on the water side go a little later, so the boom drops onto the quay.', t: 'cut', y: 1.8, gap: 1.2, f: (c) => c.kind === 'col' && c.floor === 0, d: (c) => (c.com[2] > 0 ? 0.35 : 0) }],
  wheel: [
    { say: 'Cut the two legs at the back. The wheel leans away from the street.', t: 'cut', y: 1.6, gap: 1.2, f: (c) => c.kind === 'col' && c.com[1] < 4.5 && c.com[2] < 0 },
    { say: 'Cut the same two legs again, halfway up. With nothing left at the back it has to fall that way.', t: 'cut', y: 10.5, gap: 1.2, f: (c) => c.kind === 'col' && c.com[2] < 0 && c.bb[1] < 10.5 && c.bb[4] > 10.5 },
    { say: 'Then the two in front, a second later, and the whole wheel lies down.', t: 'cut', y: 1.6, gap: 1.2, f: (c) => c.kind === 'col' && c.com[1] < 4.5 && c.com[2] > 0, d: () => 1.2 }],
  twins: [
    { say: 'Left tower, ground floor columns.', t: 'drill', y: 1.6, gap: 1, f: (c) => col0(c) && c.com[0] < 0, d: (c) => c.gx * 0.15 },
    { say: 'Right tower, ground floor columns, two seconds later.', t: 'drill', y: 1.6, gap: 1, f: (c) => col0(c) && c.com[0] > 0, d: (c) => 2 + c.gx * 0.15 },
    { say: 'Fourth floor of both, so they break up as they fall.', t: 'drill', y: 11, gap: 1, f: (c) => c.kind === 'col' && c.floor === 3, d: (c) => (c.com[0] > 0 ? 2.2 : 0.2) + c.gx * 0.15 }],
  dam: [{ say: 'Block charges along the foot of the wall, middle first. Then watch the river come back.', t: 'heavy', y: 2, gap: 3, f: (c) => c.kind === 'dam' && c.floor < 2 && abs(c.com[0]) < 14, d: (c) => abs(c.com[0]) * 0.03 }],
  mill: [
    { say: 'The timber floors hang on the inside walls. Charge those on the ground floor.', t: 'drill', y: 1.3, gap: 2.6, f: (c) => c.kind === 'inner' && c.floor === 0 && c.bb[1] < 1.5, d: (c) => (c.com[0] + 22) * 0.03 },
    { say: 'Then the long brick walls, working along the street.', t: 'drill', y: 1.3, gap: 2.4, f: (c) => c.kind === 'wall' && c.floor === 0 && c.bb[1] < 1.4, d: (c) => 0.3 + (c.com[0] + 22) * 0.03 }],
  rialto: [{ say: 'Ground floor walls, front to back. The sign comes down last.', t: 'drill', y: 1.5, gap: 2.4, f: (c) => (c.kind === 'wall' || c.kind === 'inner') && c.floor === 0 && c.bb[1] < 1.6, d: (c) => (13 - c.com[2]) * 0.03 }],
  skyline: [
    { say: 'Ground floor: the concrete core and every column.', t: 'drill', y: 2, gap: 1.6, f: (c) => (c.kind === 'col' || c.kind === 'core') && c.floor === 0, d: (c) => H(c.com[0], c.com[2]) * 0.03 },
    { say: 'Second floor, the same again.', t: 'drill', y: 7, gap: 1.6, f: (c) => (c.kind === 'col' || c.kind === 'core') && c.floor === 1, d: (c) => 0.1 + H(c.com[0], c.com[2]) * 0.03 },
    { say: 'Ninth floor, to break its back.', t: 'drill', y: 33, gap: 1.6, f: (c) => (c.kind === 'col' || c.kind === 'core') && c.floor === 8, d: (c) => 0.8 + H(c.com[0], c.com[2]) * 0.03 }],
};
// max: most charges allowed, only: tools allowed, secs: machine time allowed, need: share to bring down
export const CHALLENGES = {
  station: ['Breaker only', 'No explosives. Take the shop apart by hand in two minutes.', { only: ['dig'], secs: 120, need: 0.6 }], stack: ['Five shots', 'Fell the chimney with five charges.', { max: 5 }], tenement: ['Ball game', 'Wreck half of it with the ball in three minutes.', { only: ['crane'], secs: 180, need: 0.5 }], tower: ['Three cuts', 'Three cutting charges. That is all you get.', { max: 3 }],
  garage: ['Eleven columns', 'Pancake four decks with eleven charges.', { max: 11 }], silos: ['Big bangs', 'Block charges only, and just six of them.', { only: ['heavy'], max: 6 }], viaduct: ['Domino', 'Drop most of the deck with ten charges.', { max: 10, need: 0.6 }], block17: ['Eighteen', 'Bring the block down with eighteen charges.', { max: 18 }],
  meridian: ['Thirty', 'Thirty charges for fourteen storeys.', { max: 30 }], starlite: ['Half price', 'Roll the hotel over with thirty charges.', { max: 30 }], cooling: ['A dozen legs', 'Twelve charges against eighty-four metres.', { max: 12 }], riverside: ['Just the stacks', 'Twelve charges. Let the chimneys do the work.', { max: 12, need: 0.4 }],
  light: ['Four shots', 'Four charges to put the light out.', { max: 4 }], stand: ['Dozer day', 'Bulldozer only. Three minutes to flatten a third of it.', { only: ['dozer'], secs: 180, need: 0.33 }], mast: ['One leg', 'A single cutting charge.', { max: 1 }], motel: ['Check-out time', 'Bulldozer only, three minutes, half the motel.', { only: ['dozer'], secs: 180, need: 0.5 }],
  court: ['Order in the court', 'Fourteen charges for all that stone.', { max: 14 }], gantry: ['Three legs', 'Three cuts to drop the crane.', { max: 3 }], wheel: ['Let it roll', 'Two cutting charges.', { max: 2 }], twins: ['Two for one', 'Both towers with twenty-four charges.', { max: 24 }],
  dam: ['Three plugs', 'Breach the dam with three block charges.', { only: ['heavy'], max: 3, need: 0.12 }], mill: ['Line up', 'Line charges only, ten of them. Half the mill is enough.', { only: ['line'], max: 10, need: 0.5 }], rialto: ['Final curtain', 'Twelve charges, any kind.', { max: 12 }], skyline: ['Forty', 'Forty charges for ninety metres.', { max: 40 }],
};
