# ADR 0003 — GoatCounter visit counter

- Status: Accepted (2026-12-19, Phase 6 step 1; owner picked “visit counter” from the income plan and
  approved the work in chat on 2026-12-19)
- Context: the owner wants the site to earn money one day (Phase 6 plan). Before spending effort on
  paid features we need to know how many people use the site and which characters they open.
  Analytics were removed in v1 (D1, the upstream Firebase counter). This ADR re-enables a counter in a
  narrow form (D26).

## Decision

1. **GoatCounter** (hosted, free for small non-commercial sites) via its script `https://gc.zgo.at/count.js`.
   No cookies, no personal data, no consent banner needed; open source.
2. **Off by default.** It only loads when the build has `VITE_GOATCOUNTER_URL`
   (`https://<code>.goatcounter.com/count`). The deploy workflow reads it from the repository
   variable `GOATCOUNTER_URL`. Local dev and `localhost` previews never count.
3. Hash links count as separate pages (`/Model-3d-viewer/#/hutao`), including character changes
   inside the app (`hashchange`), so the owner sees which characters are popular.
4. Code lives in `src/app/pageCounter.ts`; a blocked or failed script is ignored and never
   affects the viewer.

## Alternatives

- Upstream's Firebase counter: needs a Firebase project and SDK, sends more data.
- Cloudflare Web Analytics: needs the site behind Cloudflare or an account + token; similar.
- Plausible / Umami: paid or self-hosted.
- No counter: we could not judge whether income work is worth it.

## Consequences

- New network hosts: `gc.zgo.at` (script) and `<code>.goatcounter.com` (count requests), only when
  the variable is set (`AGENTS.md §2.3`, `§3.5` updated).
- The owner must create the free GoatCounter account (only they can) and set the repository variable.
