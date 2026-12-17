# NYROS — Fortune Realm

Original free, mobile-first festival arcade game for friends. Guest-first play, six equally likely symbols, lifetime leaderboard, achievements and virtual points. No deposits, wagers, real-money purchases, trading or cashout.

## Stack
Next.js 16 App Router, React, TypeScript, CSS and canvas animation, Web Audio, Neon PostgreSQL and managed Better Auth. Vercel Node functions in Singapore. Original game art in public/art; no third-party game assets or clips.

## Setup
1. Connect this repository to its dedicated Vercel project and Neon database.
2. Configure DATABASE_URL, NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET in Vercel. Never commit actual keys.
3. Apply db/001_initial.sql through db/005_profiles.sql sequentially on an isolated test branch first, then to the intended database before release.
4. npm ci; npm test; npm run typecheck; npm run build.

## Festival edition (v0.3)
The server draws each spin independently; each request has a unique ID. On the center line, the probabilities are 120/216 no match, 90/216 exactly two and 6/216 triple. Pair = 25 points. The base triple paytable appears in the game. Start with 12 spins; the bank regenerates one every 3 minutes to 12. Bonus rewards may raise the bank to 24. Consecutive matching results increase base-point awards up to 3x. Triple wins and new achievements can earn spins. Points alone buy spin packs or a single-use Lucky Charm with disclosed odds. A free daily refill is available when empty. Spending does not reduce lifetime rank. No cash value.

The server validates earned profile cosmetics and featured achievements. Players select stock avatars or optionally upload a small, bounded raster photo; photos are private by default and names are anonymous in ranking until opted in. Guests can play on a random HttpOnly cookie, stored hashed. Signed-in users claim progress using a verified session. The public profile API never includes auth subjects, credentials or guest token hashes.

Original synthesized effects, optional ambient sound, and device-voice announcer use Web Audio; no external audio licenses. Animation preferences and mute/volume choices are retained. The web app manifest supports home-screen installation; gameplay remains online-only. Static assets may be cached, not player data or API responses.

## Release checks
Unit tests cover all center outcomes, scoring, audio and photo validation. Database integration tests exercise spin-bank behavior on an isolated branch. Cross-device iOS/Android audio, home-screen installation, gallery/camera and accessibility UAT remain necessary before broader distribution. Rate limiting, moderation and account recovery are future hardening considerations.

### Festival sound & ceremony art (v0.3.1)
Original ElevenLabs recordings for four strike tiers, two combo tiers, and four achievement cues are bundled in /public/audio. Audio is played with Web Audio through the existing volume limiter; missing cues use optional device speech. There are no live ElevenLabs calls or keys. The audio manifest identifies source generations. Ambient music is an original sparse, gentle pentatonic phrase. Settings offers a celebration preview that awards no points and consumes no spins. God STY holds a blank original banner with dynamic live text.
