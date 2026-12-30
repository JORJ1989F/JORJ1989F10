// Detail levels. The game picks one on first run and can change it at any time.
const base = { drops: 90000, variants: 2, card: 512, ground: 1024, bark: 512, impW: 176, cap0: 60, cap1: 420, farA: 420, farR: 190, shadowR: 58 };
export const QUALITY = {
  low: { name: 'Low', ...base, drops: 40000, variants: 1, card: 256, ground: 512, bark: 256, impW: 64, farA: 260, farR: 120, mirror: 0, grid: 96, cell: .2, r0: 12, r1: 44, dens: .55, cover: .3, rocks: .5, shadow: 1536, shadowR: 42, panoW: 1024, cloudSteps: 10, skyFrames: 48, ao: 0, shaft: 0, shBlk: 0, shTaps: 7, shLeaf: 4, msaa: 2, px: .75 },
  medium: { name: 'Medium', ...base, card: 512, impW: 112, mirror: .4, grid: 112, cell: .16, r0: 18, r1: 62, dens: .75, cover: .6, rocks: .8, shadow: 2048, shadowR: 50, panoW: 1536, cloudSteps: 16, skyFrames: 48, ao: 6, shaft: 8, shBlk: 6, shTaps: 14, shLeaf: 6, msaa: 2, px: 1 },
  high: { name: 'High', ...base, mirror: .5, grid: 128, cell: .125, r0: 26, r1: 82, dens: 1, cover: 1, rocks: 1, shadow: 3072, panoW: 2048, cloudSteps: 24, skyFrames: 64, ao: 9, shaft: 14, shBlk: 8, shTaps: 20, shLeaf: 8, msaa: 4, px: 1.25 },
  ultra: { name: '4K Ultra', ...base, card: 1024, ground: 2048, bark: 1024, impW: 224, cap0: 110, cap1: 700, mirror: .75, grid: 160, cell: .1, r0: 36, r1: 105, dens: 1.15, cover: 1.6, rocks: 1.2, shadow: 4096, shadowR: 64, panoW: 3072, cloudSteps: 32, skyFrames: 72, ao: 14, shaft: 24, shBlk: 10, shTaps: 30, shLeaf: 10, msaa: 4, px: 2, fourK: true },
};
