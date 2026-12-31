"""Works out public/light.json: the skin tones that real faces match and the fabric maths for each room light.

    pip install colour-science pandas openpyxl scipy
    python scripts/build-light.py path/to/ISSA_17_Jan_2025_Yan_Lu.xlsx

The spreadsheet is the International Skin Spectra Archive (Lu et al. 2025), https://doi.org/10.6084/m9.figshare.28228571.v4
Its download page lists no licence, so it is NOT included in this project. The averaged results are, with the authors' permission.
"""
import json, sys, warnings
import numpy as np, pandas as pd, colour
from scipy.interpolate import PchipInterpolator
warnings.filterwarnings('ignore')

OBS = 'CIE 1931 2 Degree Standard Observer'
# FL11 is a modern three-colour office tube. The older cool white tube, FL2, turns skin much greener.
# CIE light, and brightness of the room in cd/m2. Brightness sets how fully eyes adjust and is ESTIMATED.
ROOMS = {'window': ('D65', 150), 'tubes': ('FL11', 60), 'lamp': ('A', 20)}
SHINE = 0.028  # light reflected off the surface before it reaches the skin's colour. ESTIMATED from a refractive index of 1.4
PEOPLE = 7     # spectra averaged for each tone
CLOSE = 3      # largest colour difference (CIE 2000) that counts as a match: slight, seen side by side
MONK = ['#f6ede4', '#f3e7db', '#f7ead0', '#eadaba', '#d7bd96', '#a07e56', '#825c43', '#604134', '#3a312a', '#292420']

def living(h):
    """The colour Curl Lab draws for a tone, the same as living() in src/main.ts. Real faces are matched to this."""
    r, g, b = colour.cctf_decoding(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255, function='sRGB')
    smooth = lambda x, a, z: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (z - a), 0, 1)); bright = lambda c: c @ [.2126, .7152, .0722]
    was = bright(np.array([r, g, b])); t = smooth(r, .05, .85); g = min(g, r / (2.15 - .78 * t)); b = min(b, g / (1.6 - .12 * t)); c = np.array([r, g, b])
    return c * min(1.25, was / bright(c), .92 / r) * (1 + 1.1 * (1 - smooth(r, .02, .13)))

def tables(light, waves):  # 5 nm or finer: tube lights have narrow spikes that 10 nm steps miss
    shape = colour.SpectralShape(waves[0], waves[-1], waves[1] - waves[0])
    I = colour.SDS_ILLUMINANTS[light].copy().align(shape).values; c = colour.MSDS_CMFS[OBS].copy().align(shape).values
    return I[:, None] * c / (I @ c[:, 1])

M16 = np.array([[.401288, .650173, -.051461], [-.250268, 1.204414, .045854], [-.002079, .048952, .953127]])
def adapted(white, ref, La):  # CAT16, partly adjusted as in CIECAM16
    D = 1 - np.exp(-(La + 42) / 92) / 3.6; a, r = M16 @ white, M16 @ ref
    return np.linalg.inv(M16) @ np.diag(D * r / a + 1 - D) @ M16

W = np.arange(400, 701, 5); W10 = np.arange(400, 701, 10); REF = tables('D65', W).sum(0); RGB = colour.RGB_COLOURSPACES['sRGB'].matrix_XYZ_to_RGB
lab = lambda X: colour.XYZ_to_Lab(X, colour.XYZ_to_xy(REF))
raw = pd.read_excel(sys.argv[1], sheet_name='ISSA', header=None); raw = raw[pd.to_numeric(raw[0], errors='coerce').notna()]
face = raw[raw[6].astype(str).str.strip().isin(['2', '3', '4', '6', '9'])]  # cheek, cheek bone, chin, forehead, nose
R = PchipInterpolator(W10, face.loc[:, 17:47].to_numpy(float) / 100, axis=1)(W); R = np.clip((R - SHINE) / (1 - SHINE), .001, 1)
LAB = lab(R @ tables('D65', W)); who = (face[1].astype(str) + '-' + face[2].astype(str)).to_numpy()

african = (face[3] == 'AF').to_numpy(); spectra, people = [], []
for i, h in enumerate(MONK):
    goal = lab(np.linalg.inv(RGB) @ living(h)); gap = colour.delta_E(LAB, np.tile(goal, (len(LAB), 1)), method='CIE 2000'); near = gap <= CLOSE
    n = len(set(who[near])); people.append([n, len(set(who[near & african]))])
    if n < PEOPLE: spectra.append(None); print(f'tone {i + 1}: no match, closest face is {gap.min():.1f} away. The app keeps its own colour.'); continue
    best, seen = [], set()
    for j in np.argsort(gap):  # one spectrum per person
        if who[j] not in seen: seen.add(who[j]); best.append(j)
        if len(best) == PEOPLE: break
    m = R[best].mean(0); spectra.append(m); off = float(colour.delta_E(lab(m @ tables('D65', W)), goal, method='CIE 2000')); print(f'tone {i + 1}: {n} people close, {people[-1][1]} African, average is {off:.2f} away')

out = {'about': 'Made by scripts/build-light.py. Linear sRGB as adjusted eyes see it.', 'people': people, 'rooms': {}}
BANDS = np.arange(380, 751, 10); F = np.arange(380, 751, 5); hat = np.clip(1 - np.abs(F[:, None] - BANDS[None]) / 10, 0, None)
REF_F = tables('D65', F).sum(0)
for name, (light, La) in ROOMS.items():
    t = tables(light, W); A = RGB @ adapted(t.sum(0), REF, La); tf = tables(light, F); B = RGB @ adapted(tf.sum(0), REF_F, La)
    fabric = B @ (hat.T @ tf).T
    out['rooms'][name] = {'white': (A @ t.sum(0)).round(4).tolist(), 'skin': [None if s is None else np.clip(A @ (s @ t), 0, None).round(4).tolist() for s in spectra], 'fabric': fabric.round(5).tolist()}
json.dump(out, open('public/light.json', 'w'), separators=(',', ':'))
