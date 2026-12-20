# Personal Site Notes

These notes explain the folder structure and major components of the site. They are a reminder for myself and anyone curious about how the project works. Contributions are not expected.

## Tech Stack
- [Vite](https://vitejs.dev/) + [React](https://react.dev/)
- Tailwind CSS for utility styles; Material UI for prebuilt components
- Three.js via [@react-three/fiber](https://github.com/pmndrs/react-three-fiber) for 3D scenes
- EmailJS and a small API handle the contact form

## Directory Overview
### src/components
- `Hero.jsx` – landing section with animated canvas and intro text
- `About.jsx` – short bio, skills and interests
- `Experience.jsx` – chronological timeline of work and study
- `openinvest/` – the scroll-driven owl, eye tracking and feather engraving
- `Works.jsx` – portfolio case studies
- `Contact.jsx` / `ContactAdvanced.jsx` – contact forms. The advanced version sends email via EmailJS *and* posts to the API for persistence
- `canvas/` – the Earth and stars, loaded when the contact section approaches
- other components are named after their sections (e.g., Navbar, Footer)

### Other src folders
- `config/` – API base URL and EmailJS configuration
- `constants/` – navigation links
- `hoc/` – higher‑order helpers like `SectionWrapper` that add animations and anchors
- `hook/` – custom React hooks (e.g., `useCharMetrics` for text animation)
- `utils/` – assorted utilities and animation helpers

## Implementation Notes
Each page section is wrapped by `SectionWrapper`, providing intersection-based reveal animations and in-page anchors. Three.js scenes are rendered by components under `canvas/` using `@react-three/fiber`. The contact forms use EmailJS; when the backend is available they also save submissions via REST.

## Development
Use Node 24 and the pnpm version pinned in `package.json`.

- `pnpm install --frozen-lockfile` – install dependencies
- `pnpm dev` – start the development server
- `pnpm lint`, `pnpm tsc` and `pnpm test` – run ESLint 10, type checks and unit tests
- `pnpm build` – build production assets
- `python3 test/playground.spec.py` and `python3 test/openinvest-canvas.spec.py` – check initial requests, the owl and the playground on the production build with Playwright Chromium
- `python3 test/mascot.spec.py` – check Live2D interactions, idle rendering and pauses with the public CDN model. Run this when updating `l2d-widget`, since the frame limiter uses its Cubism 2 render loop.
- The API base URL defaults to `http://localhost:8181` in dev and `https://me.longsizhuo.com` in production. Override it with `.env.local` containing `VITE_API_BASE_URL`.

## Photo album

Sign in to the [album manager](https://longsizhuo.com/admin?tab=album), select an existing album under **Albums**, then drag in one or more photos. The first successful upload supplies the cover for an empty album. Use **Set cover** to change it.

The homepage shows the 12 most recent uploads across all albums. Changing the order inside an album does not change the homepage strip. Allow up to a minute for cached reads to expire. No rebuild is needed.

## Deployment
The project builds to static files suitable for any static host. The optional backend for contact form submissions should be reachable at the configured API base URL.

### Daily GitHub updates

About and Projects share a public snapshot at `/github-profile.json`. The
[refresh script](scripts/public-github.mjs) uses public GitHub data without a
token. It updates the JSON and the local build cache without rebuilding the site.
If GitHub is unavailable, the last good snapshot stays live.

The [systemd user units](scripts/systemd/) run daily at 07:00 Beijing time,
catch up after downtime, and retry failures twice at 20-minute intervals.
They assume a checkout at `~/me`, a deployed `dist/` directory, and Node
24.14.0 under NVM. Adjust `WorkingDirectory` and `ExecStart` for another host.

Run these commands from the checkout as the user who owns the site.

```sh
install -d "$HOME/.config/systemd/user"
install -m 644 scripts/systemd/me-github-profile.service scripts/systemd/me-github-profile.timer "$HOME/.config/systemd/user/"
systemctl --user daemon-reload
systemctl --user enable --now me-github-profile.timer
systemctl --user start me-github-profile.service
systemctl --user list-timers --all me-github-profile.timer
```

For unattended operation, check that `loginctl show-user "$USER" -p Linger`
reports `Linger=yes`. Inspect the latest run with
`journalctl --user -u me-github-profile.service -n 20`.
