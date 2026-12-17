# NYROS — Fortune Realm

Original free, mobile-first festival arcade game for friends. Guest-first play, six equally likely symbols, lifetime leaderboard, achievements and virtual points. No deposits, real-money purchases, trading or cashout.

## Stack
Next.js 16 App Router, React, TypeScript, CSS and canvas animation, Web Audio, Neon PostgreSQL and managed Better Auth. Vercel Node functions in Singapore. Original game art in public/art; no third-party game assets or clips.

## Setup
1. Connect this repository to its dedicated Vercel project and Neon database.
2. Configure DATABASE_URL, NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET in Vercel. Never commit actual keys.
3. Apply db/001_initial.sql through db/008_realms.sql sequentially on an isolated test branch first, then to the intended database before release.
4. npm ci; npm test; npm run typecheck; npm run build.

## Festival edition (v0.3)
The server draws each spin independently; each request has a unique ID. On the center line, the probabilities are 120/216 no match, 90/216 exactly two and 6/216 triple. Pair = 25 points. The base triple paytable appears in the game. Start with 12 spins; the bank regenerates one every 3 minutes to 12. Bonus rewards may raise the bank to 24. Consecutive matching results increase base-point awards up to 3x. Triple wins and new achievements can earn spins. Points alone buy spin packs or a single-use Lucky Charm with disclosed odds. A daily blessing grants spins or points. Spending does not reduce lifetime rank. No cash value.

The server validates earned profile cosmetics and featured achievements. Players select stock avatars or optionally upload a small, bounded raster photo; photos are private by default and names are anonymous in ranking until opted in. Guests can play on a random HttpOnly cookie, stored hashed. Signed-in users claim progress using a verified session. The public profile API never includes auth subjects, credentials or guest token hashes.

Original synthesized effects, optional ambient sound, and device-voice announcer use Web Audio; no external audio licenses. Animation preferences and mute/volume choices are retained. The web app manifest supports home-screen installation; gameplay remains online-only. Static assets may be cached, not player data or API responses.

## Release checks
Unit tests cover all center outcomes, scoring, audio and photo validation. Database integration tests exercise spin-bank behavior on an isolated branch. Cross-device iOS/Android audio, home-screen installation, gallery/camera and accessibility UAT remain necessary before broader distribution. Rate limiting, moderation and account recovery are future hardening considerations.

### Festival sound & ceremony art (v0.3.1)
Original ElevenLabs recordings for four strike tiers, two combo tiers, and four achievement cues are bundled in /public/audio. Audio is played with Web Audio through the existing volume limiter; missing cues use optional device speech. There are no live ElevenLabs calls or keys. The audio manifest identifies source generations. Ambient music is an original sparse, gentle pentatonic phrase. Settings offers a celebration preview that awards no points and consumes no spins. God STY holds a blank original banner with dynamic live text.

## Journey to a billion (v0.4)
Virtual stakes are optional and always default to zero. Wager options: 100, 1,000, 10,000, 100,000, 1M, and 10M virtual points, subject to available wallet balance. A no-match loses the stake, a pair returns it, and triples return the stated multiple (4/6/12/20/30/40×) of the stake. The free base score, including combo, is separate. Rank never includes returned wager principal or daily gifts; strictly virtual, no monetary value. Exact gross stake expected return: 202/216 = 93.52% before the free base score. Lucky charms apply only to free spins. A single daily blessing grants either 12 spins (when there is space) or 1,000 points, with a shared server-side rolling 24-hour cooldown. One billion lifetime points completes the journey and unlocks the final cosmetics. New profile avatars and backgrounds are earned through wins, achievements, and milestones.

The original ambient theme "Nyros at Dusk" uses the repeating six-note G–A–C–A–G–E motif with soft mallet harmonics and warm bass. It does not reuse another song or require generated music credits.

## Realms (v0.5)
Lifetime points unlock the nine realm stages. The ordinary base match score is multiplied by the realm and combo, with the original stake odds and returns unchanged. Shop prices and the daily point blessing scale with the same realm multiplier. The +12-spin blessing stays fixed. Claiming one daily option blocks the other for 24 hours. Forty-six achievements preserve the original IDs and rename their display labels; historical milestones are recognized without duplicate bonus spins. The nine new cosmetic sets each unlock from a lifetime-point milestone and contain a profile landscape, a themed Nyros portrait, and a distinct frame silhouette.

Leaderboard updates every 10 seconds while open and every 30 seconds elsewhere while visible. It uses ranked earned lifetime score, not spendable balances or gifted points. Ranked avatar images are versioned URLs, only for publicly selected photos; new profile photo saves publish immediately. Existing private photos remain private until explicitly saved again. The asset atlas was generated in the built-in image generator; nine panoramas are extracted from it. Portraits reuse original Nyros artwork on themed realm scenes because the new portrait atlas generation hit the limit.

### 0.6.0 — Courtyard edition
Original moonlit courtyard and transparent jade spin control, locally hosted OFL Manrope/Eczar/Barlow typography, square reel symbols, responsive single-viewport game canvas with safe-area insets, restyled controls and modal panels. Rules and install guide remain in Settings. No economy, account or database changes.
