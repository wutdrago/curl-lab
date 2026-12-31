# Third-party work used in Curl Lab

## Curly-Cue (MIT)
Wu, Shi, Darke, Kim. "Curly-Cue: Geometric Methods for Highly Coiled Hair", SIGGRAPH Asia 2024.
https://www.cs.yale.edu/homes/wu-haomiao/publication/curlyCue.html
The wisp construction (and the idea of filling between simulated guide locks) in `src/strands.ts` is adapted from its `wispify.py`, rewritten for the GPU.

    MIT License. Copyright (c) 2024 Alvin
    Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
    associated documentation files (the "Software"), to deal in the Software without restriction, including
    without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
    following conditions: The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.
    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
    LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
    EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
    IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
    THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## MakeHuman assets (CC0 1.0)
Base mesh, head-shape targets and eyelash guides, https://github.com/makehumancommunity/makehuman
Converted to `public/head.json` by `scripts/build-head.mjs`. No MakeHuman program code is used.

## Monk Skin Tone scale (CC BY 4.0)
The ten skin tone swatches in `src/looks.ts`, by Dr Ellis Monk with Google, https://skintone.google. Values and licence were read from Wikipedia, because Google's page did not load. The app warms them when lighting the face.

## Nunito (SIL Open Font License 1.1)
The typeface, bundled through `@fontsource-variable/nunito`. https://github.com/googlefonts/nunito

## three.js (MIT)
https://github.com/mrdoob/three.js
