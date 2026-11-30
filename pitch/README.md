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
- **Chrome removed:** the `CONTINUITY AI / FUTURE OF WORK` footer and `02 / 09` page counters. Every slide keeps its original section heading as the main title, with the claim as a cyan subtitle.
- **Type:** body text is 18–20pt (was 9–11pt), captions 14pt, titles 40pt.
- **Slide 2:** kept descriptive. It has the original intro sentence, the full survey wording under each stat, and the four business consequences in a 2 × 2 grid.
- **Slide 4:** the six-step loop is named by verb (capture → … → verify), replacing the footer chain.
- **Slide 6:** the retrain loop is drawn as an arrow from "Gaps remain" back into step 05.
- **Slide 7:** the container box around the architecture (cards inside a card) is gone. Six controls are now four.
- **Slide 8:** kept as in the original. It has all eight rows, the Tacivo note, the differentiation statement and the footnote, with body text at 16pt.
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
  `!!actor-step01`–`!!actor-step06` let the loop cards on slide 4 expand into slides 5 and 6.
- **Fresh content:** shapes without a `!!` name fade in and out. That's the behavior Morph gives to unmatched shapes.

| # | Slide | Transition | Duration | What moves |
|---|---|---|---|---|
| 1 | Title | Fade | 0.5s | Opening |
| 2 | Problem | Morph | 1.0s | Hero title shrinks to the heading; blobs slide off-edge; orb settles in the corner |
| 3 | Existing tools | Morph | 0.8s | Heading text morphs in place |
| 4 | Solution loop | Morph | 0.8s | Heading morphs; loop cards fade in |
| 5 | Capture 01–03 | Morph | 1.0s | Cards 01–03 grow into full-width rows; 04–06 fade |
| 6 | Transfer + verify 04–06 | Morph | 1.0s | Cards 04–06 return as a flow; 01–03 fade |
| 7 | Privacy | Morph | 0.8s | Heading morphs |
| 8 | Differentiation | Morph | 0.8s | Heading morphs |
| 9 | Live demo | Morph | 1.2s | Blobs and orbs glide back in from the edges; heading grows to the hero |

Each transition is written as `mc:AlternateContent` with a Fade fallback. PowerPoint 2019+/365 plays the Morph.
Older PowerPoint, Keynote and Google Slides fall back to the fade.
