# Drop Day

A realistic 3D demolition simulator that runs in the browser. 124 sites, sixteen tools, contracts, challenges and free demolition, a step-by-step guide, a Watch all mode that plays every site in order, and replays that save as MP4 video with sound.

Produced by Jack Orville Rose Jr

## Play

Open https://jorj1989f.github.io/JORJ1989F10/games/drop-day/ or find it in the library. To run it on a computer, start a local web server in this folder, for example `python -m http.server`, and open the address it prints. Opening `index.html` by double-click will not work.

Press **Start here**, click the glowing rings to place the charges, then press **FIRE**. **Show me** plays the recommended plan for a site.

The game opens in a window a bit over a third of the screen, which keeps the graphics card cool. The buttons under it, or Settings, make it bigger.

## Watch all, and MP4 video

**Watch all** on the title screen plays all 124 sites one after another, each with its recommended plan. Space pauses, the left and right arrows skip, Esc stops. It carries on where you left off. A narrator tells the story of each building; the Voice button turns him off.

**Make the film** saves all of it, narrated, as one MP4. Allow about as long as the film lasts, roughly 48 minutes, and leave the game open.

**Save MP4** is on the result card, in the replay bar and in the Watch all bar. Pick 1080p, 1440p or 4K, 30 or 60 frames a second, and for a replay the speed and camera. The game draws every picture at full size, so a slow computer takes longer but the film stays smooth. It needs Chrome, Edge or the Windows version.

## Controllers

Xbox, PlayStation and Switch controllers work in every menu and with every tool, and the prompts on screen match the controller. Press any button to start using it.

## Files

- `index.html`: page and interface
- `js/game.js`: game flow, tools, input, scoring, replay
- `js/sites.js`, `js/sites2.js`: sites 1 to 24
- `js/sites3.js`: sites 25 to 124, one line each
- `js/forms.js`, `js/forms2.js`: the kinds of structure those are made from
- `js/recipes.js`: how each kind is brought down, and how much room it needs
- `js/places.js`: neighbours and scenery
- `js/tuned.js`: limits measured by playing every site
- `art/sites.webp`: pictures for the site list
- `js/plans.js`, `js/guide.js`: the recommended plan for each site, the glowing targets and the challenges
- `js/sim.js`, `js/stress.js`: collapse physics and load solver
- `js/powers.js`, `js/machines.js`: free-play powers, crane, bulldozer and breaker
- `js/render.js`, `js/fx.js`, `js/textures.js`, `js/materials.js`: graphics
- `js/pad.js`: controllers
- `voice/`: the narrator, one recording per site in a single file (made with Kokoro, Apache 2.0)
- `js/show.js`: Watch all and the video screens
- `js/film.js`, `js/lib/mp4-muxer.js`: writing MP4 files (mp4-muxer by Vanilagy, MIT licence)
- `js/audio.js`: every sound, and the sound track of a video
