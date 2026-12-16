# Optional rich lyrics

Prism can fetch an exact NetEase song ID from **amll-dev/amll-ttml-db**, using the repository's public TTML endpoint. The database publishes CC0-1.0; its license is saved beside this notice as `THIRD-PARTY-LYRICS-CC0.txt`.

The original TTML is retained, including contributor metadata. The reference file used during this change credits **Y-CIAO** (GitHub contributor ID 132769718), NetEase song ID 1824927085.

Only the numeric public song ID is sent to the repository. Account cookies are not forwarded. Missing files, timeouts, oversized or malformed documents fall back to the existing NetEase lyrics. This source does not guarantee coverage of every song or recording version.

The cache holds at most 500,000 text characters in total and 64 entries including negative results. It does not download the full database. No AMLL rendering library or fonts were added; Prism retains its existing Motion renderer.

Implementation follows the project's documented TTML fields for timed spans, `ttm:agent`, `x-bg`, and `x-translation`. This notice describes the optional lyric data source; it does not claim that Prism uses Apple's private rendering implementation.
