# portfolio

![ci](https://github.com/panmanzee/portfolio/actions/workflows/ci.yml/badge.svg)

One-page portfolio of Pongpanot Sribenjalux (Network, Cloud & DevOps): https://portfolio.pandeploy.dev

Plain static HTML and CSS, no framework, no JavaScript, no external fonts or requests. It is served by nginx (unprivileged, port 8080) and shipped the same way as [aws-delivery-platform](https://github.com/panmanzee/aws-delivery-platform): build, scan, push to GHCR, then the platform pulls the image.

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

- **CI** (`.github/workflows/ci.yml`, actions and images pinned by SHA/digest): `scripts/check.py` (ids, anchors, alt text, local files, external links) and the Nu HTML validator, then the image is built, scanned with Trivy (`--severity HIGH,CRITICAL --exit-code 1`), smoke-tested and pushed as `ghcr.io/panmanzee/portfolio:sha-<7>` and `:latest`. Pull requests run everything except the push.
- **Deploy**: a Coolify application on the `cloudhost` LXC runs the GHCR image with domain `portfolio.pandeploy.dev`. The Coolify API is private (Tailscale only), so CI cannot call it. A small timer on cloudhost (`deploy/coolify-watch.sh`) compares the digest of `:latest` in GHCR with the last deployed one and calls the Coolify deploy API when it changed, so a push reaches the site within about 5 minutes. No secret lives in this repo.
- **Routing**: `*.pandeploy.dev` goes through the named Cloudflare tunnel to Coolify's Traefik, so the domain on the Coolify app is the only step.
- **Image**: `nginxinc/nginx-unprivileged` pinned by digest, `apk upgrade` at build so fixed CVEs do not ship, runs as uid 101 and works with `--read-only --cap-drop=ALL`. Security headers (CSP, nosniff, frame deny, referrer, permissions) are in `security.conf`.

## Change the content

- Edit `site/index.html` and `site/style.css`.
- Homelab card: it shows `site/img/homelab-diagram.svg`. To use a real dashboard, put `homelab-dashboard.webp` (1500 px wide) in `site/img/`, change the `src`, `width` and `height` of that `<img>` and the file name in `scripts/smoke-test.sh`.
- Local check: `python3 scripts/check.py --offline`, build the image from the `Dockerfile`, then `bash scripts/smoke-test.sh <image>`.
