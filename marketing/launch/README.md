# "Meet HireLens"

A 35-second launch film, 1920×1080 and 1080×1920. It follows the scenes, cuts and motion of
Roshan Studio's heyclicky concept reel, with HireLens's words, screens, logo,
colours, coach orb, sky, sound and voice. None of the reel's own material is in it.

| File | What it is |
| --- | --- |
| `film.html` | Open with `#play` at the end of the address to watch it in a browser |
| `art.js` | Everything drawn: words, app windows, icons, faces |
| `film.js` | The motion. Every frame is worked out from the time alone |
| `film-vertical.html`, `vertical.js`, `vertical.css`, `vertical-windows.js` | The 9:16 version: same clock and motion, its own layout |
| `art/` | The skies and wallpapers, and the shaders that drew them (`?w=1800&h=3200` for the vertical ones) |
| `employers.mjs` → `employers.js` | The landing page's employer tiles, read from `hero-playful.tsx` |
| `voice.json` | What the narrator says (Fenrir, Kokoro) |
| `sound.py` | Narration + effects, no music (`--music` adds the original score) |
| `render.mjs` | Makes the MP4 (about 5 minutes) |

```sh
LIB=~/lemo-opuscar
$LIB/.venv/Scripts/python -I $LIB/core/tts/tts.py marketing/launch/voice.json marketing/out/launch/vo
$LIB/.venv/Scripts/python -I marketing/launch/sound.py marketing/out/launch/vo marketing/out/launch/meet-hirelens.wav
node marketing/launch/render.mjs marketing/out/launch/meet-hirelens.wav
VERTICAL=1 node marketing/launch/render.mjs marketing/out/launch/meet-hirelens.wav
```

The figures in the X-Ray window (72%, 7 points, 2/3/4/4 of 13, AWS worth 2) are the
app's own, from the public example. The CV line and its rewrite are the engine's.
The opening shows the landing page's ten employer tiles, at Maria's request (2026-11-24), with the
page's own note that they are not customers or partners. `../PLAYBOOK.md` otherwise says never to use
employer logos; `*-no-logos.mp4` are earlier renders without
them (they still have the stickers, folders and other props, since removed). Nothing says HireLens gets you hired.
