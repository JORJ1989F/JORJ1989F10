# Last Frost North

A realistic walking simulator of a 2,000-mile hike, south to north, from March 10 to September 25. Your feet, the weather and the sunrises carry the whole game.

- 40 stages in 10 regions, each with its own land, trees, weather, event and choice
- Every blister counts: each foot is tracked in six places, and you can take off your boots and look
- Storms you can see coming, and 40 sunrises placed by the real date and latitude
- Full hike, stage select, guided play, watch all, sunrise mode, every mile, trail boss
- Keyboard and mouse, controller or touch, ten cameras, 4K photos and MP4 video

Everything is made in code: land, trees, textures, animals, sound. Nothing is downloaded while you play. Open `index.html` from a web server, or through GitHub Pages.

| File | What it does |
| --- | --- |
| `js/stages.js` | The 10 regions and 40 stages: land, weather plan, trees, events |
| `js/terrain.js` | Mountains, the footpath, streams, lakes and distant ranges |
| `js/trees.js`, `js/cover.js` | Forest and forest floor |
| `js/sky.js`, `js/shade.js`, `js/post.js` | Sun, sky, clouds, light on every surface, camera |
| `js/weather.js`, `js/audio.js` | Rain, snow, lightning, and all sound |
| `js/body.js`, `js/props.js` | The hiker, gear, shelters, signs and animals |
| `js/game.js`, `js/ui.js`, `js/input.js`, `js/video.js` | The hike, menus, controls and video |

Uses [three.js](https://threejs.org) (MIT) and mp4-muxer (MIT). Lettering: National Park and Caveat (SIL Open Font License).

Produced by Jack Orville Rose Jr
