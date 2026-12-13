# portfolio

![ci](https://github.com/panmanzee/portfolio/actions/workflows/ci.yml/badge.svg)

One-page portfolio of Pongpanot Sribenjaluk (Network, Cloud & DevOps): https://portfolio.pandeploy.dev

Plain static HTML and CSS with one small script, no framework, no external fonts or requests. The hero has an interactive 3D network topology (three.js) that is built entirely in code: every router, switch, server and packet is procedural geometry, no downloaded models. It loads after the page is readable; without WebGL 2 or with `prefers-reduced-motion` the page shows an inline SVG diagram instead. It is served by nginx (unprivileged, port 8080) and shipped the same way as [aws-delivery-platform](https://github.com/panmanzee/aws-delivery-platform): build, scan, push to GHCR, then the platform pulls the image.

## How it deploys

```mermaid
flowchart LR
  dev[git push main] --> chk
  subgraph ci[GitHub Actions]
    chk[html + link check, vnu] --> build[image build] --> trivy[Trivy<br/>fail on HIGH/CRITICAL] --> smoke[smoke test<br/>headers, non-root, read-only] --> push[push sha-xxxxxxx + latest]
  end
  push --> ghcr[(ghcr.io/panmanzee/portfolio)]
  ghcr -->|pull| coolify[Coolify app on cloudhost<br/>LXC 102, Proxmox]
  timer[systemd timer, 5 min<br/>compares GHCR digest] -->|API deploy on change| coolify
  coolify --> traefik[Traefik] --> cf[Cloudflare tunnel] --> site[portfolio.pandeploy.dev]
```

- **CI** (`.github/workflows/ci.yml`, actions and images pinned by SHA/digest): `scripts/check.py` (ids, anchors, alt text, local files, external links) and the Nu HTML validator, then the image is built, scanned with Trivy (`--severity HIGH,CRITICAL --exit-code 1`), smoke-tested, handed to a separate job (the only one with `packages: write`) and pushed as `ghcr.io/panmanzee/portfolio:sha-<7>` and `:latest`. Pull requests run everything except the push.
- **Deploy**: a Coolify application on the `cloudhost` LXC runs the GHCR image with domain `portfolio.pandeploy.dev`. The Coolify API is private (Tailscale only), so CI cannot call it. A small timer on cloudhost (`deploy/coolify-watch.sh`) compares the digest of `:latest` in GHCR with the last deployed one; on a change it reads the commit from the image label `org.opencontainers.image.revision`, checks that `sha-<7>` has the same digest (one HEAD) and calls the Coolify deploy API. The token is read through a systemd credential, never put on a command line, every request has a timeout and the unit is sandboxed. This is a polling deploy, not GitOps. so a push reaches the site within about 5 minutes. No secret lives in this repo.
- **Routing**: `*.pandeploy.dev` goes through the named Cloudflare tunnel to Coolify's Traefik, so the domain on the Coolify app is the only step.
- **Image**: `nginxinc/nginx-unprivileged` pinned by digest, `apk upgrade` at build so fixed CVEs do not ship, runs as uid 101 and works with `--read-only --cap-drop=ALL`. `apk upgrade` trades bit-for-bit reproducibility for fixed CVEs. Security headers (CSP, HSTS, nosniff, frame deny, referrer, permissions) are in `security.conf`, included in every location.

## Change the content

- Edit `site/index.html` and `site/style.css`. `site/js/app.js` handles the scroll reveal and lazy-loads the 3D scene; the CSP allows scripts from `'self'` only, so no inline scripts or `style=""` attributes.
- 3D scene: sources in `src/scene/` (`topology.js` holds the devices, links and labels, `devices.js` the procedural models, `main.js` camera, interaction and the link-failure drill). three.js 0.187.0 is vendored unminified in `vendor/three/` (MIT, see `vendor/three/LICENSE`) and stays out of the image. Rebuild the minified bundle `site/js/scene.js` with `bash scripts/build-scene.sh` (esbuild via npx) and commit it; CI does not run Node.
- Homelab card: it shows `site/img/homelab-dashboard.webp` (1500 px wide, a screenshot of the live Grafana dashboard). To replace it, keep the file name or update `src`, `width`, `height` and `scripts/smoke-test.sh`.
- Social preview: `site/img/og.jpg` (1200x630) for the `og:image` tag.
- Local check: `python3 scripts/check.py --offline`, build the image from the `Dockerfile`, then `bash scripts/smoke-test.sh <image>`.
