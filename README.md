# NYROS — Fortune Realm

Original free, mobile-first fantasy arcade game. Ten-turn rounds, six equally likely symbols, points-only rewards, guest-first play, artifact collection and private friend rooms. No money, wagers, purchases, or cashout.

## Stack
Next.js 16 App Router, React, TypeScript, CSS animation, Neon PostgreSQL and Managed Better Auth. Original art in public/art. Vercel Node functions in Singapore.

## Setup
1. Connect this repository to the existing Fortune Realm Vercel project and its dedicated Neon database.
2. Confirm DATABASE_URL, NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET in the deployment environment. Never commit actual keys.
3. Apply db/001_initial.sql and db/002_functions.sql to a fresh development branch first, then to the isolated live database before a release.
4. npm ci; npm test; npm run typecheck; npm run build.

The game engine calculates and stores each spin atomically using a server-generated outcome and unique request ID. The client can only request a turn, not choose a result. A guest cookie is random, HttpOnly, and stored hashed. Signed-in users claim their guest progress only after proven session authentication. The current game is an MVP; rate limiting, account recovery, accessibility/performance UAT, and full cross-device testing are required before wider release.

The center-line probabilities are 120/216 no match, 90/216 exactly two, 6/216 triple. Exact pair = 25 points. Triple rewards as indicated by the Rules panel.

All app-specific credentials live in Vercel environment variables. Use the provided .env.example for key names only.

### Festival upgrade (v0.2)
Apply `db/003_festival.sql` after the first two migrations. The free arcade uses a five-second server-enforced cooldown, ten base turns and at most two bonus turns earned by triple matches. Global rankings expose only anonymous aliases unless a player opts into sharing their in-game display name. Achievements derive from persisted spins and rounds. Original synthesized effects, optional device-voice announcer, and procedural canvas fireworks require no external sound downloads.
