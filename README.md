# J@ck's Projects: the finished library

Every game and app, in three views, and a floor for every game:

- **Arcade**: a 3D hall with a machine for every game and a desk for every app. Walk up and play.
- **Steam**: banners, screenshots and a list down the side. The site opens here.
- **Shelf**: every one as a box on a shelf.

Each game and app has five tags, such as RPG, RTS, Rally Racing, Wrestling, 3D, 2D or Pixel Art. Click a tag to see everything else that has it. In the arcade, a glowing marker floats over each matching machine.

## What is on show

`picks/games.json` lists the games and apps that stand on the shelves, and every plush game joins them by itself. Everything else is
in one category called **Other**, which is hidden until you press **Show Other**, pick Other in the category menu, or search for
something in it. To show one more game, add its id to that list.

Games open in a new tab (`picks/play.html`), and the library stays where it was. Play time is still counted.

`make.py` copies the views from JORJ1989F and would undo this, so do not run it without putting the `picks` parts back.

## Turn the site on

1. Open **Settings**, then **Pages** in this repository.
2. Under **Branch**, choose **main** and **/ (root)**, then **Save**.
3. After a few minutes it is at https://jorj1989f.github.io/JORJ1989F10/

## Where the games are

The games are in nine repos, [JORJ1989F01](https://github.com/JORJ1989F/JORJ1989F01) to [JORJ1989F09](https://github.com/JORJ1989F/JORJ1989F09), because together they are about 7 GB and each repo should stay under 1 GB. This site opens them from there, so all nine need their Pages switched on too. `games.json` says which repo each game is in. Lodgepole has its own, [JORJ1989F11](https://github.com/JORJ1989F/JORJ1989F11), Green Hill Beta is in [JORJ1989F33](https://github.com/JORJ1989F/JORJ1989F33), SimPack is in [JORJ1989F37](https://github.com/JORJ1989F/JORJ1989F37), Game Dev Studio is in [JORJ1989F44](https://github.com/JORJ1989F/JORJ1989F44), Force Majeure is in [JORJ1989F21](https://github.com/JORJ1989F/JORJ1989F21), Alien Abduction Simulator is in [JORJ1989F38](https://github.com/JORJ1989F/JORJ1989F38), Merry Manor is in [JORJ1989F35](https://github.com/JORJ1989F/JORJ1989F35), Unidentified: Test Flight and Hard Tide are in [JORJ1989F36](https://github.com/JORJ1989F/JORJ1989F36), and Shadowskim is in [JORJ1989F41](https://github.com/JORJ1989F/JORJ1989F41), which is also the home of Headcam Simulators and Gatepost 83: they are played from inside Shadowskim now, so they have no entry of their own. Woodshop 500 is right here, in `games/woodshop-500/`. So are seven Betas, each in its own folder in `games/`: Acceptable Losses, Chonk & Slim, Plush Valley, PlaySomething!, Seamrippers, Seamrippers 1B and Plush Bedlam '99.

Every game has one copy only. When the same game turned up in two repos, the most complete copy was kept and anything only the other copy had was added to it first (December 30, 2026). Apex Rally Beta is in JORJ1989F32, Green Hill Beta in JORJ1989F33 and Force Majeure in JORJ1989F21.

A game that has moved to a new repo has a `before` in both lists, naming the repo it came from. Until the new repo's Pages are switched on, the game opens from the old one.

This site works by itself. It has its own copy of the library, the instruction books and the DOS prompt (`dos/`). When [JORJ1989F](https://github.com/JORJ1989F/JORJ1989F), the front door, is up as well, its list is read first, so games added there show up here by themselves. Saves, favorites and play time are shared between them.

`python3 make.py ../JORJ1989F` refreshes the library, the DOS prompt and the list from a copy of that repository.

## The floors

`floors/` is a lift through the library with a floor for every game: 196 from the list, and the 8 remasters in JORJ1989F14 to JORJ1989F20 that are not on it yet (`floors/extra.json`). Each floor holds that game's poster, screenshots, box art, how to play, its story, the back of the box, the boxed copy under glass, a trophy, the instruction book open at its first pages, a collector's figure, pin badges and the disc, bunting with its tags, and a machine to play it on. Its mascot walks the floor in threes and waves when you come near.

- Ride with ▲ and ▼ (or Page Up and Page Down), or press F to pick a floor by name. `floors/#apex-rally` opens one game's floor.
- The mascots are the arcade's own cut-outs from each game (`library/arcade/assets/cast.webp`). A game without one uses the game it was made from, or a cut-out in `floors/art/`.
- It lives outside `library/`, so `make.py` leaves it alone and puts its link back in every view.

## Plush Games

Every game with plush toys as its characters is behind one entry, **Plush Games**. Opening it shows only those games, in whichever view you are in: Steam, Shelf, Arcade or Floors. **All games** goes back. The games themselves stay in their own repos.

- `plush/games.json` lists them. A game with the tag `Plush` joins by itself.
- `plush/plush.js` does the sorting, right after `library/live.js`. `make.py` puts it back when the library is refreshed.

## Downloads and the old sites

- `downloads/` is a page with the Windows programs, phone projects and books. The files are on the `downloads` branches of JORJ1989F14, JORJ1989F15 and JORJ1989F45.
- The old site jackrose2029/bk is kept whole on the `old-bk` branch of JORJ1989F16. Its leftover data, and the old pages of JackRoseJr/start, are on the `old-bk-data` branch of JORJ1989F17.

## Speed

Every game in JORJ1989F01 to JORJ1989F09, and JORJ1989F11 to JORJ1989F13, was patched to load faster. What was done to each one, with times before and after, is in the `SPEED.md` file of its repo.

- `library/warm.js` starts a game's downloads when you point at its Play button.
- `speed/repatch.mjs` puts the patches back after a game has been built again: `node speed/repatch.mjs ../JORJ1989F07/games/first-loaf`

## Characters that stand out

`games/shared/pop.js` in each games repo gives whatever moves more light, more color and a thin dark edge, and sets the scenery back a little. A new game gets it with `<script src="../shared/pop.js"></script>` as the first script in its page. The top of the file lists the settings.

## Originals and remasters

A game whose line in `library/games.json` has `"remadeAs": "the-new-id"` is put away in every view, because its remastered version is there. "Show originals" brings them back.

Produced by Jack Orville Rose Jr

## The play box, 4K and the F10 menu

Every game page here loads `games/shared/screen.js` first. It starts the game in a box half as wide and half as high as the screen, sets the picture to 4K detail (full screen is 3840 x 2160, the box is its share of that), and lowers the detail by itself if a game runs slow. Phones and tablets fill the screen and keep the game's own detail.

On a phone, every game page with a controller layout loads `games/shared/phonepad.js` first of all. The game then fills the whole screen and see-through controls float over it: a D-pad, a diamond of four buttons (A B X Y, or the four shapes), L, R, L2 and R2. They fade while you play, they step aside for menus, and anything of the game's own that sits under them is moved clear. The small button with three lines switches the controller off for one game or for all of them; a tab on the edge of the screen switches it on again. On a computer or a tablet the file does nothing. Each repo's copy holds the layouts of its own games; all of them together are in `picks/phonepad.js` in JORJ1989F10, which also adds the controls to games in repos that do not have the file yet.

**Big picture** (fills the window) and **Full screen** are buttons under the box, in the top right corner when there is no box, and Alt+Enter works everywhere. A game with its own box tells `screen.js` about it through `window.Box` (`set()` with either `third` or `mode`).

Press F10, or the button under the box, for the options menu (`games/shared/options.js`): more than 200 settings that work in every game. They cover game speed (slow motion to 8x, pause, frame by frame), shaders and filters (2x to 12x upscaling, SuperEagle, 2xSaI, xBR, CRT screens, palettes, art styles; `games/shared/shaders.js`), world mods for 3D games, sound, key and controller remapping, turbo, on-screen readouts, pictures, video recording and presets. Everything starts as the game was made.

Save states are in the same menu: they keep the game's saved progress in slots in your browser, and can be exported to a file and imported again, for one game or for all of them. Loading one restarts the game from that progress.

**Controllers.** `screen.js` tidies up every controller before a game sees it: the one you pick up becomes player 1, unplugging and plugging back in keeps its place, older USB pads and Nintendo and Sony layouts get the standard buttons, and a drifting stick is steadied. Press both sticks in and hold for the options menu, hold Start for the pause menu, and hold View then press Start to go back to the library.

Games whose menus were made for a mouse use `games/shared/hubpad.js`, set up with attributes on its script tag. `data-menus="#title,#pause"` says what counts as a menu: while one shows, the D-pad moves, A chooses, B goes back and the game gets nothing. `data-start="#play"` names the button that lights up first. Games with no controller code add `data-keys="0:Space,2:KeyE"`, `data-press`, `data-move`, `data-look` and `data-help`. Buttons painted on a canvas are listed with `window.PAD_SPOTS`. Everything is explained at the top of that file.

Adding a game: put `<script src="../shared/screen.js" data-game="folder-name"></script>` straight after `<head>`.
