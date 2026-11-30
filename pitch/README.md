# Pitch deck

Hackathon pitch for Continuity AI (Future of Work track). ~2.5 min of slides, then the live demo.

| Path | What |
|---|---|
| `src/slides.cleaned.md` | All slide copy, speaker notes and transitions. Edit here. |
| `src/theme.json` | Colors, type sizes, canvas. |
| `src/assets/` | Blob art from the original Slidesgo template (credited on the last slide). |
| `scripts/build_pptx.py` | Builds the deck and injects native PowerPoint transitions. |
| `dist/presentation.pptx` | Built deck. |

```bash
pip install python-pptx pyyaml lxml
python pitch/scripts/build_pptx.py          # build
python pitch/scripts/build_pptx.py --check  # copy checks only
```

The build fails if a slide title runs over 40 characters or a banned filler word
(leverage, seamless, robust…) shows up on a slide. CI (`.github/workflows/build-deck.yml`)
runs it on every push under `pitch/` and uploads the `.pptx` as an artifact.

Export a PDF for organizers as `Continuity_AI_Final_Pitch.pdf` before sharing the repo.

## What changed from the original deck

- **Copy:** cut word count roughly in half. Titles are short claims ("Storing knowledge isn't transferring it"). Card text is one fragment each.
- **Chrome removed:** section labels (except the rubric headings on slides 2–4), the `CONTINUITY AI / FUTURE OF WORK` footer, `02 / 09` page counters, and corner blobs on content slides. Blobs stay on the title and demo slides.
- **Type:** body text is 18–20pt (was 9–11pt), captions 14pt, titles 40pt.
- **Slide 2:** four cost bullets are now one line under the stats.
- **Slide 4:** the six-step loop is named by verb (capture → … → verify), replacing the footer chain.
- **Slide 6:** the retrain loop is drawn as an arrow from "Gaps remain" back into step 05.
- **Slide 7:** the container box around the architecture (cards inside a card) is gone. Six controls are now four.
- **Slide 8:** cut to the four rows where we differ. Rows all three tools share are dropped and called out in the caption.
- **Kept on purpose:** every metric, the APQC source, "Proposed" / "Not confirmed" hedges and the Tacivo credit. Judges will ask.
- **Moved to notes:** the security disclaimer, the full stack list, and the URLs.

## Transitions

| # | Slide | Layout | Transition | Duration | Why |
|---|---|---|---|---|---|
| 1 | Title | Title | Fade | 0.5s | Quiet open |
| 2 | Problem | Big number | Push ↑ | 0.6s | New section |
| 3 | Existing tools | Comparison | Fade | 0.4s | Same argument continues |
| 4 | Solution loop | Card grid | Push ← | 0.6s | New section |
| 5 | Capture (01–03) | Rows | Morph | 1.0s | Cards 01–03 expand out of the loop |
| 6 | Transfer + verify (04–06) | Flow | Morph | 1.0s | Cards 04–06 return as a flow |
| 7 | Privacy | Split | Fade | 0.4s | Content to content |
| 8 | Differentiation | Comparison | Fade | 0.4s | Content to content |
| 9 | Live demo | Title | Push ↑ | 0.6s | Hand-off to demo |

Morph pairs shapes by name: step cards are named `!!s01`–`!!s06`, titles `!!title`.
Each transition is written as `mc:AlternateContent`. PowerPoint 2019+/365 plays the
Morph and exact durations. Older viewers fall back to Fade (for Morph) or the same effect
without the custom duration. Keynote and Google Slides import Fade and Push.
They don't support Morph, so slides 5–6 cut or fade there.
