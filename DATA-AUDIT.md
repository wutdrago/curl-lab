# Data audit: every study behind Curl Lab

**31 December 2026.** The question: is the data sound, and did the authors, or this app, misread it?

## Verdict
- **No sign of fabricated data was found.** Crossref and PubMed show no retraction or correction notices for the 17 publications that could be looked up, including both heat studies. Four could not be checked that way: Micchelli 1968, Mamada 2007, Hahn 2015 and the 2021 bleaching study. The published figures that could be recalculated were consistent, apart from the counts noted under Essel 2019.
- **That is not proof.** None of these papers shares its raw data, and careful fabrication can pass checks like these.
- **Some authors overreached**, most clearly Lee 2011 and Gandhi 2018.
- **The most serious mistakes were this app's own.** Four sources had been misused. All are now fixed.
- **Most of the product data comes from companies selling related products.**

## Mistakes the app made (now fixed)
| What the app said | What the source says | Effect |
|---|---|---|
| Curl damage follows 358 kJ/mol, from "J. Cosmet. Sci. 58, 2007" | That energy is for dry hair **decomposing and losing mass** (pyrolysis), and it is in volume **72**, on bleached European hair | The curve was too steep and made moderate heat look too safe. Removed |
| 37.5% of **participants** lost their curl | 37.5% of **single fibres** moved to a straighter type. The error came from a Dyson web page, repeated without reading the paper | Reworded and recalibrated |
| Hair in water breaks down "near 150C" and a guessed 85C shift | Measured on Afro hair: 213C bone dry, 177C at 58% humidity, 164C at 97%. In water: 158C (Gandhi), 141C (bleaching study) | Guess replaced with the measured table |
| A PVP **gel** kept 28% of a curl; dated 1967 | It was a **hair spray** on European hair. Published in 1968 | Relabelled as an estimate for gel |
| Medium hair is 62 um, "the average for Afro hair" | 62 leaves out the crown. All five areas average 64.5 um | Now 64 |
| 3.79 GPa is "dry" hair | It was measured at 62% humidity, by a different method from the wet value | Moved to the right humidity |
| Iron moves at 4 cm/s | The studies used 1.5 to 2 cm/s | Now 2 cm/s |

## The conflict that matters most: heat on curly hair
| | Gandhi et al. 2018 | Dussaud et al. 2013 |
|---|---|---|
| Employer | ghd, which sells 185C stylers | Momentive, which sells silicones |
| Hair | Afro-textured, 6 heads, 12 tresses and 360 fibres per temperature | Naturally curly tresses; Afro hair for the breakdown table |
| Conditions | 50% humidity, 4 N grip, no washing between passes | 90% humidity between cycles, washed, about 100 g pull |
| Result | 50 passes at 185C: nothing detected. 220C: 37.5% of fibres straighter, 62% loss of protein structure signal | Lasting straightening after 25 passes at 154C, or 5 to 10 at 175C |
| Main weakness | Could not detect a shift under about 20%, so "unaffected" at 185C is **too strong** | Straightness judged from photos. Temperature read 1 cm above the iron |

Taken at face value they differ enormously. The app now shows both as a range: for 50 passes at 185C, **about 4% to nearly all of the curl**. No setting should be read as proven safe.

**Checks:** 37.5%, 9.2% and 25% match whole counts (135/360, 33/360, 3/12). Dussaud's equal results at 154C x5 and 144C x10 imply damage doubles about every 10C.
**Predictions not used in fitting:** 185C stays below Gandhi's detection limit; at 175C the higher model loses 96% in 10 passes (seen: clearly straighter); at 122C it loses 22% in 50 passes (seen: still curly).

## The other sources
| Source | Read | Strength | Findings |
|---|---|---|---|
| Lee 2011, hair dryers | Full text | Weak | Number of tresses, blinding and test names not given. Damage judged by eye. **Its conclusion that a dryer at 15 cm "with continuous motion" beats air drying is not supported**: motion was never tested, and dryer-dried hair showed cracks that air-dried hair did not. Reports 4.6% water at 82% humidity, where other data give about 17%. App uses only the air temperatures |
| Miller 2014, curl shape | Text | Strong | 170 experiments and 11,110 simulations agree. **Silicone rods, not hair.** Energy model matches the app's |
| Bico 2004, wet clumping | Full text | Strong for its topic | **Plastic strips in silicone oil, no hair.** Supports the idea, not clump sizes |
| Gouws 2024, swelling | Full text | Good | Quotes 14% and 2% from 1947 and 1952 papers, which were not read |
| Mamada 2007, stiffness | Text | Fair | Both values are quoted from 1966 and 1978. Its own result is about 10 GPa. Sample size given as 38 in one place and 52 in another |
| Micchelli 1968, hair spray | Text | Good for its topic | At least 10 swatches per test. Employer sold a competing resin |
| Loussouarn 2001, growth | Abstract | Fair | 38 African adults, 256 +/- 44 um/day. L'Oreal |
| Leerunyakul 2020, growth | Part | Fair | Review. 280 +/- 50, without saying which study it came from |
| Birnbaum 2018, density | Full text | Good | 44 people of African descent, 148 to 160 per cm2. No industry funding |
| Essel 2019, thickness | Most | Weak | **Hair counts conflict**: 480 stated, 2,400 implied by the method, 250 in a table. Groups differ in age (15 v 26), so its finding that relaxed hair is 18% thicker may not be due to relaxers |
| Christian 2011, wet ironing | Abstract | Unclear | More structural damage in wet hair |
| Robbins 2012, humidity | Not read | Standard textbook | Table taken from a blog |
| Clairol patent 1979 | Relevant passage | Weak | 124.4% confirmed. Not peer reviewed, no sample size |
| AAD, braids | Page | Clinical advice | 6 to 8 weeks, no trial cited. Another review says 2 to 3 months for adults |
| Hahn 2015, Harper 2011 | Full text; abstract | Fair | The "little gain past 100C" figure is second-hand |

## Added later the same night
| Source | Read | Strength | Used for |
|---|---|---|---|
| Porter et al. 2009, curly hair from five countries | Full text | **Strong for this app**: 12,050 fibres, 244 people of African descent | Stiffness in air (2.67 to 3.15 GPa at 45% humidity) and how oval curly hair is (1.58 to 1.73). Replaces the 3.79 GPa figure below. One table is 3 people short for Kenya, unexplained. The authors' employer is not stated on the pages read |
| van den Berg et al. 2024, 3D scans of hair | Full text | Careful but tiny: **three donors** | Keeps curl sizes realistic: 20 to 30 mm for medium curl, 2 mm or less for high curl. University of Cape Town, publicly funded |
| Lab Muffin, porosity tests | Search summary | Expert blog | Reason for leaving porosity out |

## Skin and light, added the same day
| Source | Read | Strength | Findings |
|---|---|---|---|
| Lu et al. 2025, International Skin Spectra Archive | Full text and data | Strong for medium skin, **thin at the deepest end** | 15,256 measurements from 2,113 people, all with surface shine included. The paper lists 147 African participants, all measured in the UK; the file has 146 IDs. The authors say it lacks Africans living in Africa and people of mixed ethnicity. No record goes past 740 nm, although the columns run to 780 |

**Check:** our daylight colours match the authors' own for all 15,256 records (largest difference 0.17, CIE 2000).

| Tone | People close | Listed as African | Decision |
|---|---|---|---|
| 1 to 4 | 0, nearest is 12.4 away | 0 | Keep the colour chosen by eye |
| 5 | 0, nearest is 7.3 away | 0 | Keep the colour chosen by eye |
| 6 | 455 | 6 | Average of the seven closest people |
| 7 | 193 | 43 | Same |
| 8 | 76 | 68 | Same |
| 9 | 69 | 63 | Same |
| 10 | 21 | 21 | Same |

Close means a colour difference of 3 or less after taking off shine. Faces were matched to the colours the app already drew, so this shows that such people exist, **not** that each tone is the best choice for its swatch. The raw Monk swatches for 9 and 10 match almost nobody; the versions warmed by eye do.

**Known gap:** tones 1 to 4 draw the same colour, because the warming formula caps them.

**Still estimated:** the 2.8% shine, how fully eyes adjust, room brightness, fabric colour curves, and all shine and shadow on the 3D head.

**Not used:** friction figures for silk and satin (all from sellers), a "weight rule" for braids (no source), and typical shrinkage by type (hair-care sites only). Sleep effects are therefore pure estimates. A 2026 study that measured shrinkage in textured hair (Sorrells, doi 10.1111/ics.70096) could not be opened. **It is worth getting**, because shrinkage is this app's biggest remaining estimate.

## How much the remaining doubt changes the picture
Before Porter 2009 replaced it, stiffness was the largest physical doubt: using 10 GPa instead of 3.79 GPa changed the visible length of 28 cm hair from 24.5 to 20.4 cm for 2B, but only from 6.9 to 6.8 cm for 4C. For type 4, the estimate of how tightly coils pack matters far more, and **Match my own hair** replaces it.

## What this audit could not do
- See raw data, lab notes or most original figures.
- Read the 1947, 1952, 1966 and 1978 originals, the Robbins book, or the full text of several papers.
- Judge anyone's intent. A commercial interest is a reason for care, not evidence of wrongdoing.
