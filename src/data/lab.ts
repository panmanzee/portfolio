// Homelab map. Roles only: no host names, addresses or IDs. Facts match the live site, the homelab-iac repo and the deployed apps.
export interface LabNode { id: string; label: string; sub?: string; x: number; y: number; w: number; h: number; what: string; why: string }
export interface Trace { id: string; label: string; steps: { from: string; to: string; say: string }[] }

export const nodes: LabNode[] = [
  { id: 'visitor', label: 'Visitor', sub: 'browser', x: 15, y: 282, w: 100, h: 42,
    what: 'Anyone opening a *.pandeploy.dev page.',
    why: 'The home router has no inbound port forwards, so pandeploy.dev traffic only arrives through the tunnel.' },
  { id: 'edge', label: 'Cloudflare', sub: 'DNS · TLS', x: 150, y: 282, w: 120, h: 42,
    what: 'DNS for pandeploy.dev and the public TLS edge.',
    why: 'cloudflared on the platform container keeps an outbound tunnel open, and requests come back down it. Pages send Cache-Control: no-transform so the edge does not inject scripts that the strict CSP would block.' },
  { id: 'admin', label: 'Admin laptop', sub: 'Terraform · Ansible', x: 15, y: 150, w: 120, h: 42,
    what: 'Where panhomelab-iac runs: Terraform for the containers, Ansible inside them.',
    why: 'The live containers were imported read-only. Terraform plan on them exits with 0 changes; Ansible on production runs in --check --diff.' },
  { id: 'vpn', label: 'Tailscale', sub: 'admin only', x: 165, y: 150, w: 105, h: 42,
    what: 'Private network for SSH and the Proxmox API.',
    why: 'Admin access stays off the public internet. Nothing on this path is reachable from the tunnel.' },
  { id: 'host', label: 'Proxmox VE', sub: 'one mini PC, 8 GB RAM', x: 310, y: 150, w: 475, h: 295,
    what: 'One small machine running two LXC containers.',
    why: 'LXC instead of VMs: with 8 GB of RAM, containers share one kernel and leave memory for the apps. One node means no failover, which is a known gap.' },
  { id: 'traefik', label: 'Traefik', sub: 'routes by host', x: 340, y: 282, w: 100, h: 42,
    what: 'The reverse proxy that maps each hostname to a container.',
    why: 'Coolify apps get labels automatically. Small static sites get a one-file route instead, so they run outside Coolify with no extra moving parts.' },
  { id: 'coolify', label: 'Coolify', sub: 'self-hosted PaaS', x: 465, y: 210, w: 120, h: 42,
    what: 'Builds and runs the apps on the platform container, including apps for other people.',
    why: 'A polling watcher pulls new images from GHCR. Simpler than GitOps, and the delivery-platform project shows the GitOps version.' },
  { id: 'portfolio', label: 'portfolio', x: 465, y: 282, w: 120, h: 30,
    what: 'This site: Astro, built to static files, served by nginx-unprivileged.',
    why: 'Read-only container, all capabilities dropped, strict CSP with no inline scripts or styles.' },
  { id: 'packets', label: 'packets', x: 465, y: 322, w: 120, h: 30,
    what: 'Packet Bench, a network simulator: ARP, VLANs, NAT, ACLs, TCP, plus 20 repair levels.',
    why: 'Own container with memory, CPU and process limits, routed by a Traefik file route.' },
  { id: 'lastsoi', label: 'lastsoi', x: 465, y: 362, w: 120, h: 30,
    what: 'Last Soi, a browser game about running a small-town ISP.',
    why: 'Deployed the same way as packets: one image, one route, one command to undo.' },
  { id: 'clients', label: 'other apps', x: 465, y: 402, w: 120, h: 30,
    what: 'Apps managed through Coolify for other people.',
    why: 'Each runs in its own container behind the same proxy.' },
  { id: 'monitor', label: 'Prometheus', sub: 'Grafana', x: 630, y: 210, w: 135, h: 42,
    what: 'Host uptime, CPU, RAM, disk, temperatures, container count and backup age.',
    why: 'This is the one stack that was applied for real with Ansible; it feeds the dashboard on the homelab project page.' },
  { id: 'stacks', label: 'Compose stacks', sub: 'tools and bots', x: 630, y: 282, w: 135, h: 42,
    what: 'Day-to-day tools run with Docker Compose.',
    why: 'Kept on a separate container from the public apps, so a bad deploy there cannot take the tools down.' },
  { id: 'backup', label: 'Nightly backup', sub: 'databases, volumes', x: 630, y: 352, w: 135, h: 42,
    what: 'Databases and volumes on the tools container are backed up every night and copied off the box.',
    why: 'The dashboard shows the age of the newest backup, so a backup that silently stops shows up.' },
  { id: 'github', label: 'GitHub', sub: 'repo + Actions', x: 330, y: 30, w: 130, h: 42,
    what: 'Source and CI: tests and a Trivy image scan on every push.',
    why: 'An image that fails tests or the scan never gets pushed.' },
  { id: 'ghcr', label: 'GHCR', sub: 'image registry', x: 495, y: 30, w: 110, h: 42,
    what: 'Where tested images are stored.',
    why: 'The box pulls from the registry; CI never needs a way into the box.' },
];

// Boxes drawn behind the nodes (not clickable).
export const boxes = [
  { label: 'LXC: app platform', x: 325, y: 180, w: 275, h: 258 },
  { label: 'LXC: tools', x: 615, y: 180, w: 162, h: 258 },
];

export const traces: Trace[] = [
  { id: 'visit', label: 'Open a page', steps: [
    { from: 'visitor', to: 'edge', say: 'The browser resolves the name and connects to Cloudflare over HTTPS.' },
    { from: 'edge', to: 'traefik', say: 'Cloudflare sends the request down the tunnel that cloudflared opened from inside the box.' },
    { from: 'traefik', to: 'portfolio', say: 'Traefik matches the hostname and hands the request to the right container.' },
  ] },
  { id: 'ship', label: 'Ship a change', steps: [
    { from: 'github', to: 'ghcr', say: 'A push runs the tests and a Trivy scan, then pushes the image to GHCR.' },
    { from: 'ghcr', to: 'coolify', say: 'The watcher on the platform container sees the new tag and pulls it.' },
    { from: 'coolify', to: 'portfolio', say: 'Coolify replaces the running container. Rolling back means deploying the previous tag.' },
  ] },
  { id: 'admin', label: 'Change the box', steps: [
    { from: 'admin', to: 'vpn', say: 'Terraform and Ansible run from the laptop, over Tailscale only.' },
    { from: 'vpn', to: 'host', say: 'Terraform talks to the Proxmox API. Plan on the live containers shows 0 changes.' },
    { from: 'monitor', to: 'monitor', say: 'Ansible changes what runs inside a container. On production it only does dry runs, except for this monitoring stack.' },
  ] },
];

export const builds = [
  { title: 'Packet Bench', href: 'https://packets.pandeploy.dev',
    text: 'Send a ping or open a TCP connection and step through every frame: ARP, the switch MAC table, 802.1Q, routing, NAT, ACLs. 20 broken networks to repair and a subnet trainer.',
    proof: '145 unit tests and 22 browser tests, also run against the live site.' },
  { title: 'Last Soi', href: 'https://lastsoi.pandeploy.dev',
    text: 'Run the only internet provider in a small Thai town: crimp T568B plugs, run copper and fibre, set access and trunk ports, write firewall rules during floods.',
    proof: '97 unit tests, bots that play every level, 10 browser tests at phone and desktop size against the live site.' },
  { title: 'Quant research loop', href: '',
    text: 'Eleven trading rules (trend, dual momentum, volatility targeting, risk parity, credit, carry and more) tested walk-forward against their own baselines over three rounds, with a critic rerunning the work in separate code.',
    proof: 'Result: none supported after 176 trials. The loop stopped instead of tuning on the same years again, and the holdout was left unused.' },
];

export const edges: [string, string][] = [
  ['visitor', 'edge'], ['edge', 'traefik'], ['traefik', 'portfolio'], ['traefik', 'packets'], ['traefik', 'lastsoi'], ['traefik', 'clients'],
  ['github', 'ghcr'], ['ghcr', 'coolify'], ['coolify', 'portfolio'], ['admin', 'vpn'], ['vpn', 'host'],
];

const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
export function edgePath(from: string, to: string): string {
  const a = byId[from], b = byId[to];
  const acx = a.x + a.w / 2, acy = a.y + a.h / 2, bcx = b.x + b.w / 2, bcy = b.y + b.h / 2;
  if (to === 'host') return `M${a.x + a.w} ${acy}H${b.x}`;
  if (Math.abs(acx - bcx) < 60) {
    const y0 = a.y + a.h, y1 = b.y, mid = (y0 + y1) / 2;
    return acx === bcx ? `M${acx} ${y0}V${y1}` : `M${acx} ${y0}V${mid}H${bcx}V${y1}`;
  }
  const x0 = a.x + a.w, x1 = b.x, mid = (x0 + x1) / 2;
  return acy === bcy ? `M${x0} ${acy}H${x1}` : `M${x0} ${acy}H${mid}V${bcy}H${x1}`;
}
