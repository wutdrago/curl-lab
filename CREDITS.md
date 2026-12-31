# Credits

Curl Lab is made by [wutdrago](https://github.com/wutdrago). It stands on the work of the people below. Being listed here does not mean they have seen or endorsed it, and any mistake in how their work is used is Curl Lab's own.

[DATA-AUDIT.md](DATA-AUDIT.md) says how strong each study is and who paid for it.

## Projects

| Project | By | Used for | Licence |
|---|---|---|---|
| [Curly-Cue](https://www.cs.yale.edu/homes/wu-haomiao/publication/curlyCue.html) | Haomiao Wu, Alvin Shi, A.M. Darke, Theodore Kim | How strands are built around each curl. Adapted from its `wispify.py` in `src/strands.ts` | MIT, [notice below](#curly-cue-licence) |
| [MakeHuman](https://github.com/makehumancommunity/makehuman) | MakeHuman community | The head, head shapes and eyelash guides, in `public/head.json`. No MakeHuman program code is used | CC0 1.0 |
| [three.js](https://github.com/mrdoob/three.js) | mrdoob and contributors | 3D drawing | MIT |
| [Monk Skin Tone scale](https://skintone.google) | Dr Ellis Monk, with Google | The idea and order of the ten skin tones. Tones 6 to 10 are drawn from measured skin, 1 to 5 by eye | CC BY 4.0 |
| [Nunito](https://github.com/googlefonts/nunito) | The Nunito Project Authors, packaged by Fontsource | The typeface | SIL OFL 1.1 |
| [Lucide](https://github.com/lucide-icons/lucide) | Lucide contributors | Several toolbar icons are based on its shapes | ISC |
| [Spectral.js](https://github.com/rvanwijnen/spectral.js) | Ronald van Wijnen | Estimating a full colour curve for a shirt | MIT |
| [Colour](https://github.com/colour-science/colour) | Colour Developers | Light spectra and colour maths, used once to make `public/light.json` | BSD 3-Clause |
| [Vite](https://github.com/vitejs/vite), [TypeScript](https://github.com/microsoft/TypeScript) | Their contributors | Building the app | MIT, Apache 2.0 |

The 2A to 4C names come from Andre Walker's hair typing system, as later extended by the natural hair community.

## Research behind the app

### Heat
- Gandhi AA, Kipling S, Wright L, Latham SG (2018). Curl Reversion and Damage: The Effect of Different Temperature Treatments on Hair. *Journal of Cosmetology & Trichology* 4(1). [doi:10.4172/2471-9323.1000129](https://doi.org/10.4172/2471-9323.1000129). **Lower damage estimate, and heat limits of wet hair.**
- Dussaud A, Rana B, Lam HT (2013). Progressive hair straightening using an automated flat iron: Function of silicones. *Journal of Cosmetic Science* 64(2). [Read it](https://library.scconline.org/v064n02/41). **Higher damage estimate, and heat limits by humidity.**
- Christian P, Winsey N, Whatmough M, Cornwell PA (2011). The effects of water on heat-styling damage. *Journal of Cosmetic Science* 62(1), 15-27. [PubMed](https://pubmed.ncbi.nlm.nih.gov/21443842/). **Ironing wet hair.**
- Harper D, Qi JC, Kaplan P (2011). Thermal styling: efficacy, convenience, damage tradeoffs. *Journal of Cosmetic Science* 62(2), 139-147. [PubMed](https://pubmed.ncbi.nlm.nih.gov/21635843/). **When heat styling starts to hold.**
- Hahn J, Dandridge T, Seshadri P, Marconnet A, Reid T (2015). Integrating Design Methodology, Thermal Sciences, and Customer Needs to Address Challenges in the Hair Care Industry. *ASME IDETC 2015*, volume 7. [doi:10.1115/detc2015-46551](https://doi.org/10.1115/detc2015-46551). **Quoted Harper's 100°C figure.**
- Lee Y, Kim YD, Hyun HJ, Pi LQ, Jin X, Lee WS (2011). Hair shaft damage from heat and drying time of hair dryer. *Annals of Dermatology* 23(4), 455-462. [doi:10.5021/ad.2011.23.4.455](https://doi.org/10.5021/ad.2011.23.4.455). **Air temperature from a dryer.**

### Curl shape, stiffness and movement
- Miller JT, Lazarus A, Audoly B, Reis PM (2014). Shapes of a Suspended Curly Hair. *Physical Review Letters* 112, 068103. [doi:10.1103/PhysRevLett.112.068103](https://doi.org/10.1103/PhysRevLett.112.068103). **How weight opens a curl.**
- Porter CE, Dixon F, Khine CC, Pistorio B, Bryant H, de la Mettrie R (2009). The behavior of hair from different countries. *Journal of Cosmetic Science* 60(2). [Read it](https://library.scconline.org/v060n02/13). **Stiffness and oval shape of curly hair.**
- van den Berg C, Khumalo NP, Ngoepe MN (2025, online 2024). Quantifying whole human hair scalp fibres of varying curl: A micro-computed tomographic study. *Journal of Microscopy* 297(2), 227-251. [doi:10.1111/jmi.13365](https://doi.org/10.1111/jmi.13365). **Realistic curl sizes.**
- Mamada A, Nakamura K (2007). A study of the volume and bounce decrease in hair with aging using bending elasticity measurements. *Journal of Cosmetic Science* 58(5), 485-494. [Read it](https://library.scconline.org/v058n05/6). **Stiffness of wet hair, quoting Rebenfeld (1966).**
- Müller M, Kim TY, Chentanez N (2012). Fast Simulation of Inextensible Hair and Fur. *VRIPHYS 2012*. [doi:10.2312/PE/vriphys/vriphys12/039-044](https://doi.org/10.2312/PE/vriphys/vriphys12/039-044). **Keeping moving hair from stretching.**
- Wu H, Shi A, Darke A, Kim T (2024). Curly-Cue: Geometric Methods for Highly Coiled Hair. *SIGGRAPH Asia 2024*. [doi:10.1145/3680528.3687641](https://doi.org/10.1145/3680528.3687641). **Building coiled strands.**

### Water, humidity and hold
- Robbins CR (2012). *Chemical and Physical Behavior of Human Hair*, 5th edition. Springer. [doi:10.1007/978-3-642-25611-0](https://doi.org/10.1007/978-3-642-25611-0). **Water in hair by humidity, read through [Lab Muffin](https://labmuffin.com/hair-frizz-science-water-hydrogen-bonds/) rather than the book itself.**
- Gouws XA, Mastnak A, Kreplak L, Rutenberg AD (2024). Anisotropic swelling due to hydration constrains anisotropic elasticity in biomaterial fibers. *Journal of the Mechanical Behavior of Biomedical Materials* 160, 106749. [doi:10.1016/j.jmbbm.2024.106749](https://doi.org/10.1016/j.jmbbm.2024.106749). **Swelling.**
- Stam PB, Kratz RF, White HJ (1952). The Swelling of Human Hair in Water and Water Vapor. *Textile Research Journal* 22(7), 448-465. [doi:10.1177/004051755202200702](https://doi.org/10.1177/004051755202200702). **The original swelling measurement, as quoted by Gouws.**
- Bico J, Roman B, Moulin L, Boudaoud A (2004). Elastocapillary coalescence in wet hair. *Nature* 432, 690. [doi:10.1038/432690a](https://doi.org/10.1038/432690a). **Why wet strands join up.**
- Micchelli AL, Koehler FT (1968). Polymer Properties Influencing Curl Retention at High Humidity. *Journal of the Society of Cosmetic Chemists* 19(13). [Read it](https://library.scconline.org/v019n13/47). **Hold fading in damp air.**
- Rosenberg IE, Ferguson JA, Loveless NP (1979). US patent 4,135,524, Clairol Inc. [Read it](https://patents.google.com/patent/US4135524A/en). **Water held after washing.**

### Growth, thickness and density
- Loussouarn G (2001). African hair growth parameters. *British Journal of Dermatology* 145(2), 294-297. [doi:10.1046/j.1365-2133.2001.04350.x](https://doi.org/10.1046/j.1365-2133.2001.04350.x). **Growth speed.**
- Leerunyakul K, Suchonwanit P (2020). Asian Hair: A Review of Structures, Properties, and Distinctive Disorders. *Clinical, Cosmetic and Investigational Dermatology* 13, 309-318. [doi:10.2147/CCID.S247390](https://doi.org/10.2147/CCID.S247390). **Growth speed.**
- Essel EA, Ahenkorah J, Blay RM, Adjenti SK, Adutwum-Ofosu KK, Hottor BA, Addai FK (2019). Microscopic Characteristics Of Scalp Hair Subjected To Cultural Styling Methods In Ghanaian African Females. *Clinical, Cosmetic and Investigational Dermatology* 12, 843-850. [doi:10.2147/CCID.S225627](https://doi.org/10.2147/CCID.S225627). **Strand thickness.**
- Birnbaum MR, McLellan BN, Shapiro J, Ye K, Reid SD (2018). Evaluation of Hair Density in Different Ethnicities in a Healthy American Population Using Quantitative Trichoscopic Analysis. *Skin Appendage Disorders* 4(4), 304-307. [doi:10.1159/000485522](https://doi.org/10.1159/000485522). **Number of hairs.**

### Skin and light
- Lu Y et al. (2025). The International Skin Spectra Archive (ISSA): a multicultural human skin phenotype and colour spectra collection. *Scientific Data* 12, 487. [doi:10.1038/s41597-025-04857-5](https://doi.org/10.1038/s41597-025-04857-5). [Data](https://doi.org/10.6084/m9.figshare.28228571.v4). **Skin tones 6 to 10, each averaged from seven people's face measurements.** The paper is CC BY 4.0. The data page lists no licence, so the colours worked out from it are used with the authors' permission (December 2026). The archive itself is not included here.
- International Commission on Illumination (CIE). Standard lights D65, FL11 and A, through the Colour library. **Morning window, office tubes and warm lamp.** The way eyes adjust follows the CIECAM16 colour model.
- Kim T, Rushmeier H, Dorsey J, Nowrouzezahrai D, Syed R, Jarosz W, Darke AM (2021). Countering Racial Bias in Computer Graphics Research. [arXiv:2103.15163](https://arxiv.org/abs/2103.15163). **Why the deepest tones are checked first.** No number comes from it.

### Hair care advice
- American Academy of Dermatology. [Hairstyles that pull can lead to hair loss](https://www.aad.org/public/diseases/hair-loss/causes/hairstyles). **How long to wear braids.**
- Lab Muffin Beauty Science. [Hair porosity tests are a lie](https://labmuffin.com/hair-porosity-tests-are-a-lie/). **Why porosity is left out.**

### Read or looked for, but no number in the app comes from it
- Characterization of Bleached Hair: Vibrational Spectroscopy, Thermal Analysis, and Determination of Equivalent Damage Factor (2021). *Journal of Cosmetic Science* 72(5). [Read it](https://library.scconline.org/v072n05/34). Used to cross-check heat limits. The library page does not list the authors.
- Mayo TT, Callender VD (2021). The art of prevention: It's too tight-Loosen up and let your hair down. *International Journal of Women's Dermatology* 7(2), 174-179. [doi:10.1016/j.ijwd.2021.01.019](https://doi.org/10.1016/j.ijwd.2021.01.019).
- Sorrells L, Senak L, Kang X, Abegunde A, Braxton M, Malinauskyte E (2026). Methods adapted to evaluate products for textured hair: Shine, curl shrinkage, flexibility and consumer-perceived hair porosity. *International Journal of Cosmetic Science* 48(S1). [doi:10.1111/ics.70096](https://doi.org/10.1111/ics.70096). **Could not be opened.** It measured shrinkage, so it is the paper most worth adding next.

## People who said what was missing
- Chen Y, Kemper J, Harpstead E, Higashi R, Uchidiuno J (2023). Designing Black Children in Video Games. *Interactions* 30(5), 54-56. [doi:10.1145/3610968](https://doi.org/10.1145/3610968). Thank you to the 42 students whose designs it reports.
- Interviews and first-person pieces in [Kotaku](https://kotaku.com/black-hair-games-character-creator-options-kinda-funny-1850170200), [HuffPost](https://www.huffpost.com/entry/costs-natural-black-hair_l_5e441e19c5b6d0ea3811b813) and [The Zoe Report](https://www.thezoereport.com/beauty/natural-hair-care-exhaustion).
- Posters in two ResetEra threads, from [2018](https://www.resetera.com/threads/black-history-month-2018-character-creators-with-ethnic-physical-options.20946/) and [2021](https://www.resetera.com/threads/how-character-customization-be-for-black-people-on-video-games-rdcworld1.480487/).

[RESEARCH.md](RESEARCH.md) lists what they asked for and what Curl Lab does about it.

## Curly-Cue licence

> MIT License. Copyright (c) 2024 Alvin
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
> associated documentation files (the "Software"), to deal in the Software without restriction, including
> without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
> following conditions: The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT
> LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO
> EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
> IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR
> THE USE OR OTHER DEALINGS IN THE SOFTWARE.
