# Curl Lab

See how curly and coily hair behaves: length, shrinkage, cuts, growth, washing, humidity, heat, sleep and styles. Built for people whose hair most tools get wrong.

## Start it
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
| Style | Puffs, braids, twists, locs, knots, extensions, colour, light |
| Routine | Wash, products, drying, sleep, heat |
| Grow | Growth timeline and how long until a goal length |
| Sources | Where every number comes from, and which are guesses |

New here? **Start from a look** gives you eight ready-made heads to change.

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
- [THIRD_PARTY.md](THIRD_PARTY.md): code and models by others

Results are a guide, not medical advice. **No flat-iron temperature is shown to be safe.**

## For developers
`npm test` runs the checks, `npm run build` makes a version to host, and `npm run head` rebuilds the head model. `src/hair-model.ts` holds the hair science, `src/locks.ts` the physics, `src/strands.ts` the drawing and `src/view.ts` the camera. If hair changes how it looks, remake the small pictures with `node scripts/pictures.mjs`.
