# Curl Lab

**See your curls cut, styled, washed or grown out, before you do any of it.**

### [Open Curl Lab in your browser](https://wutdrago.github.io/curl-lab/)
Free, with nothing to install and no account.

![Five heads made in Curl Lab: a rounded afro, box braids, a wash and go, shoulder locs and a high puff](docs/banner.webp)

## Mission
> The goal of this simulation is to help minorities who are underrepresented have a way to smartly visualize their hair and their routine.

## What it is
Curl Lab is a free 3D hair simulator that runs in your browser. You choose a curl pattern from 2A to 4C, a length, a cut and a style, and it works out how that hair hangs, shrinks, dries, frizzes and grows. Several hundred locks move with real physics, using published hair measurements where they exist. Where they don't, the app uses estimates and marks them **est.**

![The Curl Lab screen: a 3D head with curly hair, view controls below it, and pictures of eight ways to wear it on the right](docs/app.jpg)

**The same 30 cm of hair on five curl patterns.** The tighter the curl, the more length it hides. The shrinkage shown is an estimate.

![30 cm of hair shown as 2B, 3B, 3C, 4A and 4C, looking shorter as the curls get tighter](docs/shrinkage.webp)

**A taper growing out over two years,** with each shape named along the way.

![A tapered 4B cut at 0, 6, 12, 18 and 24 months of growth](docs/growth.webp)

## Run it on your own computer
You need [Node.js](https://nodejs.org) 22.18 or newer.

```powershell
git clone https://github.com/wutdrago/curl-lab.git
```
```powershell
cd curl-lab
```
```powershell
npm install
```
```powershell
npm run dev
```
Then open http://localhost:5188. Your settings and any photo stay on your device.

## Find your way round
| Tab | What it does |
|---|---|
| Hair | Curl type, length, thickness, hairline, thinning, mixed patterns, matching your own hair |
| Cut | Ready-made cuts, length by area, round trim, saved looks |
| Style | Puffs, braids, twists, locs, knots, extensions, colour, shirts, room light |
| Routine | Wash, products, drying, sleep, heat |
| Grow | Growth timeline and how long until a goal length |
| Sources | Where every number comes from, and which are guesses |

New here? **Start from a look** gives you eight ready-made heads to change.

## See your skin and shirts in any light
In the **Style** tab, slide from a morning window to office tubes to a warm lamp. Wear two shirts half and half, or compare both in all three rooms.

The five deeper skin tones follow real measured faces. The five lighter ones are chosen by eye, because no measured face was close. Data is thinnest for the very deepest tone, and its African group is 147 people, all measured in the UK. Shirt colours are estimates.

## Move the view
The bar under the head has every tool. Click a side, edge or corner of the cube to jump to that view, or drag the cube to turn.

| To | Keep centred on | Keep centred off |
|---|---|---|
| Turn | Drag: turns around the middle | Drag: turns around the spot you grab |
| Pan | Not available | Right-drag, middle-drag, or the Pan tool |
| Zoom | Scroll: towards the middle | Scroll: towards the cursor |
| Centre on a spot | | Double-click it |

**Fit** shows all of the hair and the house button goes back to the start. On a touch screen, pinch to zoom and use two fingers to pan. With the keyboard, use the arrows, plus and minus, and Home. While a hair tool is on, right-drag turns the head.

## Read before trusting a number
- [DATA-AUDIT.md](DATA-AUDIT.md): how good each study is, and mistakes that were fixed
- [RESEARCH.md](RESEARCH.md): what people asked for

Results are a guide, not medical advice. **No flat-iron temperature is shown to be safe.**

## For developers
Every change to `main` is tested and then published to the site. `npm test` runs the checks, `npm run build` makes a version to host, and `npm run head` rebuilds the head model. `src/hair-model.ts` holds the hair science, `src/locks.ts` the physics, `src/strands.ts` the drawing, `src/view.ts` the camera and `src/light.ts` skin and shirts in each light. `scripts/build-light.py` remakes `public/light.json`. If hair changes how it looks, remake the small pictures with `node scripts/pictures.mjs`.

## Credits and licence
Made by [wutdrago](https://github.com/wutdrago). [CREDITS.md](CREDITS.md) lists every paper and project behind it.

The code is under the [MIT License](LICENSE). Work by others keeps its own licence, as listed in the credits.
