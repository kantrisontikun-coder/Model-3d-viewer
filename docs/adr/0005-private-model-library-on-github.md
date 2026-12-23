# ADR 0005 — Private model library in the owner's GitHub repositories

- Status: Accepted (2026-12-23; owner chose it in the `/grill-me` planning rounds and approved creating
  the repositories and starting the work in chat)
- Context: the owner wants Honkai Impact 3rd and Ananta in the viewer “like phoshco”: many models at
  once, on phone and computer. Upstream has no list for these games (rechecked 2026-12-23), and the
  terms of the fan conversions forbid passing the files on. Phoshco's way (public GitHub Pages
  repositories) would publish them. The owner wants the models for themselves only.

## Decision

1. One **private GitHub repository per game** (`model-library-hi3`, `model-library-ananta`) in the
   owner's account holds the downloads. Nothing of it ever enters this repository (`AGENTS.md §3`).
2. The site stays static. The **browser talks to `https://api.github.com` directly** with a
   fine-grained personal access token (“key”) that the owner creates for these repositories only,
   permission *Contents: read and write*.
3. The key is kept in **this browser's `localStorage` only** (`mv.libraryKey.v1`). It is sent to no other
   host, is not in the build, in links or in logs, and **Disconnect** deletes it with all kept files.
4. Uploads use the Git database API (blobs → tree → commit → move the branch), so a model and its list
   entry appear together or not at all. Downloads are stored as the original archive in 16 MB parts.
5. Files are addressed by their content id, so each device keeps them forever (Cache API) and opens a
   model a second time without downloading.
6. Without a key the site makes no request to GitHub: other visitors see no difference.

## Alternatives

- **Public repositories / GitHub Pages (phoshco's way):** no key needed, but it publishes files whose
  terms forbid it.
- **Files only on the device (IndexedDB / folder access):** no account, but every device needs its own
  copy, folder access does not exist on iPhones, and browsers may clear it.
- **Google Drive, Dropbox, OneDrive:** need a registered app and a sign-in flow; Drive's file downloads
  from a browser are limited.
- **Own server or cloud bucket with sign-in:** monthly cost and upkeep; not a static site any more.
- **GitHub sign-in (OAuth) instead of a pasted key:** needs a server to exchange the code.

## Consequences

- New network host: `api.github.com`, only after the owner connects (`AGENTS.md §2.3`, `§3.5`).
- Whoever gets the key can read and change the library repositories (nothing else). Any script that runs
  on our page could read it, so third-party scripts stay limited to the optional counter. The key ends
  after at most a year; the owner then creates a new one.
- The optional visit counter reports library models only as `#/library`, never by name.
- GitHub recommends repositories below 1 GB and strongly below 5 GB; the per-game split helps. Removed
  models disappear from the library but stay in the repository's history and keep using space there.
- The cloud agent's proxy refuses GitHub's Git database writes, so the real upload can only be tested in
  the owner's browser. Automated tests use `scripts/lib/fakeGithub.mjs`.
