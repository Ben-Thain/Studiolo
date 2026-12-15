# Studiolo brand mark: tokens and rules

Units are Inter's 2048-unit em. The wordmark is Inter Medium (opsz 32), lowercase "studiolo", tracking -6 units (-0.3%), outlined to paths.

- Stem: 211 (Inter Medium l, i, d, h, u). Symbol stroke = stem; gap inside the symbol = stem; crown 190.
- Symbol: 1200 × 1514 (ascender 1490 + 24 round overshoot), feet flat on the baseline.
- **Gap token (symbol to wordmark):** 422 units = **2 stems = 0.206 em of the wordmark size** = 0.35 of the symbol width. Measured from the symbol's right edge to the ink of the s. It is baked into lockup.svg and into BrandMark, so it scales identically at every size.
- **Clear space:** 844 units (4 stems = 0.41 em, about half the symbol height) on every side of the lockup. Nothing else inside it.
- **Minimum sizes:**
  - Lockup: wordmark at 16 px or larger (symbol about 12 px tall). Default UI size is 18 px (sidebar, auth bar, 404).
  - Symbol alone at 32 px or smaller (tabs, credit, small slots): use the favicon cut (favicon.svg, 16 px grid, 2 px strokes). Above 32 px: the large cut (symbol.svg).
  - Drop the wordmark (symbol only) when the slot is narrower than 72 px or shorter than 16 px, or the name is already written beside it (credit: symbol + "Made with Studiolo").
- Colour: ink #0A0A0A on white, or white on ink. Never grey, except the live-site credit, which follows the credit text colour (#737373, ink on hover).
