// Ready-made heads to start from, and small drawings of each curl pattern.
import type { Style, Size } from './hair-model.ts';
import type { Part } from './parting.ts';

/** The ten Monk Skin Tone colours by Dr Ellis Monk with Google, CC BY 4.0. They name the ten tones; living() and light.json decide what is drawn. */
export const SKINS = ['#f6ede4', '#f3e7db', '#f7ead0', '#eadaba', '#d7bd96', '#a07e56', '#825c43', '#604134', '#3a312a', '#292420'];
export const HAIRS_NAMED: [string, string][] = [['#15100e', 'Black'], ['#2b1a13', 'Darkest brown'], ['#4a2c1b', 'Brown'], ['#7a4a28', 'Light brown'], ['#7c2f17', 'Auburn'], ['#b9854a', 'Blonde'], ['#7b1f3a', 'Burgundy']];

export const SHIRTS: [string, string][] = [['#5c6263', 'Slate'], ['#f4f1ec', 'White'], ['#1c1b20', 'Black'], ['#1f3f7a', 'Navy'], ['#b3202c', 'Red'], ['#e8b42c', 'Mustard'], ['#2f6b4a', 'Green'], ['#6d3b7d', 'Purple'], ['#e39aa6', 'Pink'], ['#c46a35', 'Rust']];

export interface Start { name: string; type: string; cut: string; style: Style; skin: number; hair: number; part: Part; length?: number; size?: Size; added?: number }
export const LOOKS: Record<string, Start> = {
  afro: { name: 'Rounded afro', type: '4C', cut: 'round', style: 'loose', skin: 8, hair: 0, part: 'out' },
  washgo: { name: 'Wash and go', type: '3C', cut: 'layers', style: 'loose', skin: 6, hair: 1, part: 'middle' },
  braids: { name: 'Box braids', type: '4B', cut: 'one', style: 'braids', skin: 7, hair: 0, part: 'middle', length: 24, size: 'm', added: 18 },
  taper: { name: 'Tapered top', type: '4A', cut: 'taper', style: 'loose', skin: 7, hair: 1, part: 'out' },
  bob: { name: 'Curly bob', type: '3A', cut: 'curlyBob', style: 'loose', skin: 5, hair: 2, part: 'left' },
  locs: { name: 'Shoulder locs', type: '4C', cut: 'one', style: 'locs', skin: 8, hair: 1, part: 'middle', length: 34, size: 'm' },
  puff: { name: 'High puff', type: '4A', cut: 'one', style: 'puff', skin: 6, hair: 0, part: 'middle', length: 26 },
  waves: { name: 'Long waves', type: '2B', cut: 'layers', style: 'loose', skin: 4, hair: 2, part: 'middle' },
};

/** A few strands drawn to be told apart at a glance. The turns are not to scale. */
export function curlDrawing(index: number): string {
  const turns = [1, 1.4, 1.9, 2.6, 3.4, 4.6, 6, 8, 10.5][index], wide = [4, 5, 6, 7, 6.4, 5.4, 4.4, 3.4, 2.6][index], loop = [0, 0, 0.1, 0.55, 0.8, 0.85, 0.8, 0.5, 0.15][index];
  const strand = (x: number, start: number) => {
    let d = ''; for (let i = 0; i <= 150; i++) { const t = i / 150, a = t * turns * Math.PI * 2 + start, fade = Math.min(1, t * 5 + 0.25); d += `${i ? 'L' : 'M'}${(x + Math.sin(a) * wide * fade).toFixed(1)} ${(4 + t * 40 - Math.cos(a) * wide * loop * fade * 0.8).toFixed(1)}`; } return `<path d="${d}"/>`;
  };
  const gap = wide * 2 + 4.5, n = index < 5 ? 3 : 4;
  return `<svg viewBox="0 0 64 50" aria-hidden="true">${Array.from({ length: n }, (_, i) => strand(32 + (i - (n - 1) / 2) * Math.min(gap, 17), i * 0.7)).join('')}</svg>`;
}
