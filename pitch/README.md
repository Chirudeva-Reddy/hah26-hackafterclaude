# Pitch deck

Hackathon pitch for Continuity AI (Future of Work track).
**Final PDF: [`Continuity_AI_Final_Pitch.pdf`](Continuity_AI_Final_Pitch.pdf).**

Built to the Hack After Hours pitch guide: 5 minutes live, then 3 minutes of questions.

| Segment | Slides | Time |
|---|---|---|
| Problem | 1 Title · 2 Problem Statement · 3 Existing Solutions | ~40 s |
| Solution | 4 Proposed Solution · 5 Capture · 6 Transfer & Verify · 7 Architecture · 8 Comparison | ~55 s |
| AI / data | 9 AI & Data Component: four parts, how each was tested, 13 passing tests | ~45 s |
| Impact | 10 Impact & Next Steps: who benefits, what we build next, success measures | ~30 s |
| Demo | 11 Live demo (Maya → Leo on-call handoff) | ~2 min |
| Q&A | 12 Thank you / team | 3 min of questions |

Speaker-note times add up to 4:55. If running long, click through slides 5–8 quickly.

| Path | What |
|---|---|
| `src/slides.cleaned.md` | All slide copy, speaker notes and transitions. Edit here. |
| `src/theme.json` | Colors, type sizes, canvas. |
| `src/assets/` | Blob art from the original Slidesgo template (credited on the Q&A slide, 12, and in the root README). |
| `scripts/build_pptx.py` | Builds the deck and injects native PowerPoint transitions. |
| `dist/presentation.pptx` | Built deck (present from this for Morph). |

```bash
pip install python-pptx pyyaml lxml
python pitch/scripts/build_pptx.py          # build
python pitch/scripts/build_pptx.py --check  # copy checks only
```

The build fails if a slide title runs over 40 characters or a banned filler word
(leverage, seamless, robust…) shows up on a slide. CI (`.github/workflows/build-deck.yml`)
runs it on every push under `pitch/` and uploads the `.pptx` as an artifact.

After a rebuild, re-export the PDF from PowerPoint to `pitch/Continuity_AI_Final_Pitch.pdf`.

## What changed from the original deck

- **Copy:** cut word count roughly in half. Titles are short claims ("Storing knowledge isn't transferring it"). Card text is one fragment each.
- **Chrome removed:** the `CONTINUITY AI / FUTURE OF WORK` footer and `02 / 09` page counters. Every slide keeps its original section heading as the main title, with the claim as a cyan subtitle.
- **Type:** body text is 18–20pt (was 9–11pt), captions 14pt, titles 40pt.
- **Slide 2:** kept descriptive. It has the original intro sentence, the full survey wording under each stat, and the four business consequences in a 2 × 2 grid.
- **Slide 4:** the six-step loop is named by verb (capture → … → verify), replacing the footer chain.
- **Slide 6:** the retrain loop is drawn as an arrow from "Gaps remain" back into step 05.
- **AI and Impact slides (9–10):** new. The guide makes the AI component 25% of the score and asks for impact and next steps. Content comes from the project README.
- **Architecture (slide 7):** now shows what the prototype actually runs: offline rules, NetworkX, FAISS, React + FastAPI + SQLite, optional Gemini. A self-hosted LLM is listed as a pilot item, not as built.
- **Comparison (slide 8):** kept as in the original. It has all eight rows, the Tacivo note, the differentiation statement and the footnote, with body text at 16pt.
- **Kept on purpose:** every metric, the APQC source, "Proposed" / "Not confirmed" hedges and the Tacivo credit. Judges will ask.
- **Moved to notes:** the security disclaimer, the full stack list, and the URLs.

## Transitions (Morph throughout)

Every slide after the title uses PowerPoint **Morph**, following the
[morph-ppt](https://github.com/gerald-ica/opencode-config-snapshot/tree/HEAD/opencode/skills/morph-ppt) method:

- **Scene actors:** the four blob/orb images exist on every slide as `!!scene-blob-a`, `!!scene-blob-b`,
  `!!scene-orb-corner` and `!!scene-orb-b`. On content slides they're ghosted just past a slide edge
  instead of deleted, so Morph slides them out and back in rather than popping them.
  Ghost moves stay beyond a single edge, so nothing visibly crosses the content area.
- **Content actors:** `!!actor-title` and `!!actor-kicker` carry the heading from slide to slide.
  `!!actor-step01`–`!!actor-step06` carry the loop cards from slide 4 into slides 5 and 6.
- **Fresh content:** shapes without a `!!` name fade in and out. That's the behavior Morph gives to unmatched shapes.

| # | Slide | Transition | Duration | What moves |
|---|---|---|---|---|
| 1 | Title | Fade | 0.5s | Opening |
| 2 | Problem Statement | Morph | 1.0s | Hero title shrinks to the heading; blobs slide off-edge |
| 3 | Existing Solutions | Morph | 0.8s | Heading morphs in place |
| 4 | Proposed Solution | Morph | 0.8s | Heading morphs; loop cards fade in |
| 5 | Capture 01–03 | Morph | 1.0s | Loop cards 01–03 grow into full-width rows |
| 6 | Transfer & Verify 04–06 | Morph | 1.0s | Cards 04–06 return as a flow |
| 7 | Architecture | Morph | 0.8s | Heading morphs |
| 8 | Comparison | Morph | 0.8s | Heading morphs |
| 9 | AI & Data | Morph | 1.0s | Heading morphs |
| 10 | Impact & Next Steps | Morph | 0.8s | Heading morphs |
| 11 | Live demo | Morph | 1.2s | Blobs and orbs glide in from the edges; heading grows to the hero |
| 12 | Thank you / Q&A | Morph | 1.0s | Hero text morphs; art stays |

Content slides next to a full-art slide park the art on ghost positions that sit on its path, so it glides straight in and out.

Each transition is written as `mc:AlternateContent` with a Fade fallback. PowerPoint 2019+/365 plays the Morph.
Older PowerPoint, Keynote and Google Slides fall back to the fade.
