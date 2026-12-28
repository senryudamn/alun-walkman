# ALUN Design & Architecture Specification

> **Identity:** ALUN — Tactile Acoustic Music Player  
> **Inspiration:** Japanese hi-fi cassette/vinyl decks, Braun/Dieter Rams industrial dials, and editorial print liner notes.  
> **Dial:** `ENERGY 2 / RHYTHM 3 / MOTION 2`

## Color System (Verified WCAG AA)

### Studio Slate (Default Dark Mode)
Legitimate creative/audio tool reason: low ambient glare for long listening sessions while keeping album sleeves and acoustic waveforms legible.
- Base: `#141517`
- Surface: `#1C1E22`
- Elevated: `#24272C`
- Hairline border: `#31353C`
- Ink primary: `#F2EFE9` (15.92:1 on base)
- Ink secondary: `#B5B1A8` (7.80:1 on surface)
- Accent (single): `#D86A3B` (5.26:1 with base)

### Paper Press (Light Mode)
Full working daylight counterpart modeled after cotton record sleeves and printed liner sheets.
- Base: `#F2EEE6`
- Surface: `#FAF7F2`
- Elevated: `#E8E2D7`
- Hairline border: `#CBC3B5`
- Ink primary: `#1B1A18` (15.03:1 on base)
- Ink secondary: `#59554E` (6.93:1 on surface)
- Accent (single): `#B84C22` (4.80:1 with light ink)

## Typography
- **Display / Track Titles / Active Lyric:** `Fraunces` (optical serif for warmth and album-sleeve character)
- **UI / Controls / Body:** `DM Sans` (clean humanist-geometric readability at compact sizes)
- **Timecodes / Frequencies / Room Codes:** `IBM Plex Mono` (`tabular-nums` prevents jitter during playback)

## Architecture Decisions (One-line Reasons)
- **Why not generic Spotify/Material clone?** A tactile deck split (left listening stage + right crate/lyrics/DSP/room drawer) makes playback controls and live audio analysis the primary focal point.
- **Why custom vector icons instead of Lucide?** Sharp geometric 1.75px square-cap tape-transport glyphs match the industrial hi-fi hardware motif.
- **Why zero glassmorphism/glow sprawl?** Only the active platter indicator and focus rings carry the accent color; surfaces stay matte and separated by crisp 1px hairlines.
- **Why Web Audio procedural tape tracks built-in?** First launch works instantaneously offline with real FFT spectrum, EQ filtering, and lyrics sync before the user imports local files or searches online.
- **Why dual backend (`server/` Node + `server-rust/` Axum blueprint)?** Node v26 runs immediately on the user's machine with zero setup; the Rust crate mirrors Metrolist's `metroserver` pattern and compiles when Rust is installed.
