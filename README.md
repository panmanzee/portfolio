# portfolio

![ci](https://github.com/panmanzee/portfolio/actions/workflows/ci.yml/badge.svg)

Portfolio of Pongpanot Sribenjaluk (Network, Cloud & DevOps): https://portfolio.pandeploy.dev

Static site (`output: 'static'`) built with Astro, TypeScript, React Three Fiber and GSAP, with self-hosted `@fontsource` fonts and no external asset requests. It builds into `dist/`, is served by nginx (unprivileged, port 8080) and is shipped the same way as [aws-delivery-platform](https://github.com/panmanzee/aws-delivery-platform): build, scan, push to GHCR, then the platform pulls the image.

- `/` slides (desktop: one gesture = one slide, `#hash` per slide; phones / coarse pointer: free scroll) with an ink-wash 3D scene (`src/scene/InkScene.tsx`).
- `/projects/` 3D desk room hub (`src/scene/DeskRoom.tsx`) + plain HTML list.
- `/projects/{company-network,homelab,delivery-platform}/` project write-ups (`src/data/projects.ts`).

## How to build and test

- Build (Node >= 22): `npm ci && npm run build` -> `dist/`.
- Local HTML/link check: `python3 scripts/check.py --offline`.
- Container smoke test: build the image from `Dockerfile`, then `bash scripts/smoke-test.sh <image>`.
- Browser e2e test (needs Playwright Chromium): `npm run build && npm run test:e2e` -> screenshots + `shots/results.json`.

## How it deploys

```mermaid
flowchart LR
  dev[git push main] --> chk
  subgraph ci[GitHub Actions]
    chk[build, html + link check, vnu] --> build[image build] --> trivy[Trivy<br/>fail on HIGH/CRITICAL] --> smoke[smoke test<br/>headers, non-root, read-only] --> push[push sha-xxxxxxx + latest]
  end
  push --> ghcr[(ghcr.io/panmanzee/portfolio)]
  ghcr -->|pull| coolify[Coolify app on cloudhost<br/>LXC 102, Proxmox]
  timer[systemd timer, 5 min<br/>compares GHCR digest] -->|API deploy on change| coolify
  coolify --> traefik[Traefik] --> cf[Cloudflare tunnel] --> site[portfolio.pandeploy.dev]
```

- **CI** (`.github/workflows/ci.yml`, actions and images pinned by SHA/digest): builds `dist/` with Node 22 (`npm ci && npm run build`), runs `scripts/check.py` across `dist/**/*.html` (ids, structure, no inline script/style, alt text, local files, external links) and the Nu HTML validator on `dist/`, then the image is built, scanned with Trivy (`--severity HIGH,CRITICAL --exit-code 1`), smoke-tested, handed to a separate job (the only one with `packages: write`) and pushed as `ghcr.io/panmanzee/portfolio:sha-<7>` and `:latest`. Pull requests run everything except the push.
- **Deploy**: a Coolify application on the `cloudhost` LXC runs the GHCR image with domain `portfolio.pandeploy.dev`. The Coolify API is private (Tailscale only), so CI cannot call it. A small timer on cloudhost (`deploy/coolify-watch.sh`) compares the digest of `:latest` in GHCR with the last deployed one; on a change it reads the commit from the image label `org.opencontainers.image.revision`, checks that `sha-<7>` has the same digest (one HEAD) and calls the Coolify deploy API. The token is read through a systemd credential, never put on a command line, every request has a timeout and the unit is sandboxed. This is a polling deploy, not GitOps. so a push reaches the site within about 5 minutes. No secret lives in this repo.
- **Routing**: `*.pandeploy.dev` goes through the named Cloudflare tunnel to Coolify's Traefik, so the domain on the Coolify app is the only step.
- **Image**: multi-stage build (Node 22 build stage -> `nginxinc/nginx-unprivileged` pinned by digest), `apk upgrade` at build so fixed CVEs do not ship, runs as uid 101 and works with `--read-only --cap-drop=ALL`. `apk upgrade` trades bit-for-bit reproducibility for fixed CVEs. Security headers (CSP, HSTS, nosniff, frame deny, referrer, permissions) are in `security.conf`, included in every location.

## Change the content

- Edit project data in `src/data/projects.ts` and pages/components under `src/`.
- Homelab screenshot: `public/img/homelab-dashboard.webp` (1500 px wide, a screenshot of the live Grafana dashboard). To replace it, keep the file name or update `src`, `width`, `height` in `src/data/projects.ts` and `scripts/smoke-test.sh`.
- Social preview: `public/img/og.jpg` (1200x630) for the `og:image` tag.
