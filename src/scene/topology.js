// Scene data: clusters, devices, links and packet flows.
// Every label here also appears as text in index.html.

export const C = {
  bg: 0x0a1017,
  accent: 0x5ce1e6,
  ok: 0x7ee787,
  fail: 0xff6b6b,
  trunk: 0x9fb3c8,
  v10: 0x6ea8ff,
  v20: 0xc792ea,
  v30: 0xffb454,
  wg: 0xa58bff,
  iac: 0xcfe3f1,
  tunnel: 0xf6a04d,
};

export const CLUSTERS = {
  net: {
    name: 'Company network lab',
    href: '#network',
    center: [0, 0, 0.4],
    pad: 6.4,
    target: [0, 0.6, 0.7],
    offset: [6.1, 8.8, 14.2],
    summary: 'HQ, branch and a simulated ISP built from one YAML file. BFD moves traffic to the backup uplink in 0.7 s.',
  },
  lab: {
    name: 'Homelab',
    href: '#homelab',
    center: [8.8, 0, -8.2],
    pad: 4.2,
    target: [8.8, 0.7, -8],
    offset: [4.2, 5.4, 8.2],
    summary: 'Proxmox mini PC with LXC 101 workhub and LXC 102 cloudhost, imported into Terraform read-only: plan shows 0 changes.',
  },
  ci: {
    name: 'Delivery platform',
    href: '#delivery',
    center: [-8.8, 0, -7.8],
    pad: 4.6,
    target: [-8.8, 0.6, -7.6],
    offset: [-3.8, 5.6, 8.6],
    summary: 'git push to running pods: CI with Trivy, GHCR, Argo CD on kind. SLO drill with 50% injected errors, rollback by git revert.',
  },
};

export const OVERVIEW = { target: [0, 0.3, -3.8], offset: [0, 21.5, 25] };

// kind: builder in devices.js; c: cluster; p: base position; tint: screen/LED colour
export const NODES = [
  { id: 'isp', kind: 'cloud', c: 'net', p: [0, 2.55, -3.7], name: 'ISP AS64500 (simulated)', role: 'Two FRR routers stand in for the ISP. Both HQ uplinks land here.' },
  { id: 'pe1', kind: 'router', c: 'net', p: [-1.8, 0, -2.7], name: 'isp-pe1', role: 'ISP router. Primary uplink to HQ.' },
  { id: 'pe2', kind: 'router', c: 'net', p: [1.8, 0, -2.7], name: 'isp-pe2', role: 'ISP router. Backup uplink to HQ and the branch uplink.' },
  { id: 'hqe', kind: 'router', c: 'net', p: [-3, 0, 0.5], name: 'hq-edge', role: 'HQ router: FRR (BGP, BFD, OSPF), nftables, dnsmasq, WireGuard.' },
  { id: 'bre', kind: 'router', c: 'net', p: [3, 0, 0.5], name: 'br-edge', role: 'Branch router: FRR, nftables, dnsmasq, WireGuard.' },
  { id: 'hqsw', kind: 'switch', c: 'net', p: [-3.2, 0, 2.6], name: 'hq-sw', role: 'Access switch: Linux bridge with VLAN filtering (VLAN 10, 20, 30).', vlans: ['v10', 'v20', 'v30'] },
  { id: 'brsw', kind: 'switch', c: 'net', p: [3.2, 0, 2.6], name: 'br-sw', role: 'Access switch: Linux bridge with VLAN filtering (VLAN 10, 30).', vlans: ['v10', 'v30'] },
  { id: 'hqpc', kind: 'pc', c: 'net', p: [-4.6, 0, 4.1], name: 'hq-pc1', role: 'Users, VLAN 10.', tint: 'v10' },
  { id: 'hqsrv', kind: 'server', c: 'net', p: [-3.2, 0, 4.5], name: 'hq-srv', role: 'Servers, VLAN 20.', tint: 'v20' },
  { id: 'hqg', kind: 'pc', c: 'net', p: [-1.8, 0, 4.1], name: 'hq-guest1', role: 'Guest, VLAN 30: internet only.', tint: 'v30' },
  { id: 'brpc', kind: 'pc', c: 'net', p: [2.4, 0, 4.2], name: 'br-pc1', role: 'Users, VLAN 10.', tint: 'v10' },
  { id: 'brg', kind: 'pc', c: 'net', p: [4.0, 0, 4.2], name: 'br-guest1', role: 'Guest, VLAN 30.', tint: 'v30' },

  { id: 'pve', kind: 'minipc', c: 'lab', p: [8.8, 0, -8.2], name: 'Proxmox VE mini PC', role: 'The homelab host. Live containers imported into Terraform read-only.' },
  { id: 'lxc101', kind: 'lxc', c: 'lab', p: [8.15, 0.46, -8.2], name: 'LXC 101 workhub', role: 'Docker compose stacks and the monitoring stack.' },
  { id: 'lxc102', kind: 'lxc', c: 'lab', p: [9.45, 0.46, -8.2], name: 'LXC 102 cloudhost', role: 'Coolify. Serves this site through a Cloudflare tunnel.' },
  { id: 'iac', kind: 'laptop', c: 'lab', p: [6.2, 0, -6.1], name: 'panhomelab-iac', role: 'Terraform plan with a read-only PVEAuditor token. Ansible in --check --diff.' },
  { id: 'web', kind: 'globe', c: 'lab', p: [11.3, 1.5, -9.9], name: 'pandeploy.dev', role: 'Public sites, reached through a Cloudflare tunnel.' },

  { id: 'git', kind: 'laptop', c: 'ci', p: [-11.9, 0, -6.2], name: 'git push', role: 'A commit to main starts the pipeline.' },
  { id: 'gha', kind: 'ci', c: 'ci', p: [-10.4, 0, -8.4], name: 'GitHub Actions', role: 'Tests, image build and Trivy scan.' },
  { id: 'ghcr', kind: 'registry', c: 'ci', p: [-8.2, 0, -9.3], name: 'GHCR', role: 'Container registry for the scanned image.' },
  { id: 'argo', kind: 'argo', c: 'ci', p: [-6.2, 0, -8.1], name: 'Argo CD', role: 'GitOps: rolls the new image out to the cluster.' },
  { id: 'kind', kind: 'k8s', c: 'ci', p: [-6, 0, -5.8], name: 'kind cluster', role: 'Runs the API. A burn-rate alert fires on bad releases; git revert rolls back.' },
];

// [a, b, type]; type picks colour, bend and dash
export const LINKS = [
  ['pe1', 'pe2', 'isp'],
  ['pe1', 'hqe', 'primary'],
  ['pe2', 'hqe', 'backup'],
  ['pe2', 'bre', 'wan'],
  ['pe1', 'isp', 'cloud'],
  ['pe2', 'isp', 'cloud'],
  ['hqe', 'bre', 'wg'],
  ['hqe', 'hqsw', 'trunk'],
  ['bre', 'brsw', 'trunk'],
  ['hqsw', 'hqpc', 'v10'],
  ['hqsw', 'hqsrv', 'v20'],
  ['hqsw', 'hqg', 'v30'],
  ['brsw', 'brpc', 'v10'],
  ['brsw', 'brg', 'v30'],
  ['iac', 'pve', 'iac'],
  ['iac', 'lxc101', 'iac'],
  ['iac', 'lxc102', 'iac'],
  ['lxc102', 'web', 'tunnel'],
  ['git', 'gha', 'pipe'],
  ['gha', 'ghcr', 'pipe'],
  ['ghcr', 'argo', 'pipe'],
  ['argo', 'kind', 'pipe'],
];

export const LINK_STYLE = {
  primary: { color: C.accent, opacity: 0.95, r: 0.04 },
  backup: { color: C.accent, opacity: 0.3, r: 0.035 },
  wan: { color: C.accent, opacity: 0.75, r: 0.035 },
  isp: { color: C.accent, opacity: 0.45, r: 0.03 },
  cloud: { color: C.accent, opacity: 0.25, r: 0.025, lift: 0 },
  wg: { color: C.wg, opacity: 0.55, r: 0.03, lift: 2.4 },
  trunk: { color: C.trunk, opacity: 0.7, r: 0.03 },
  v10: { color: C.v10, opacity: 0.75, r: 0.025 },
  v20: { color: C.v20, opacity: 0.75, r: 0.025 },
  v30: { color: C.v30, opacity: 0.75, r: 0.025 },
  iac: { color: C.iac, opacity: 0.45, r: 0.025, arrow: true },
  tunnel: { color: C.tunnel, opacity: 0.6, r: 0.03 },
  pipe: { color: C.ok, opacity: 0.55, r: 0.035, arrow: true },
};

// Packet flows: node path, colour, interval (s), speed (units/s)
export const FLOWS = [
  { path: ['hqpc', 'hqsw', 'hqe'], color: C.v10, every: 1.9, speed: 2.4 },
  { path: ['hqsrv', 'hqsw'], color: C.v20, every: 2.6, speed: 2.2 },
  { path: ['brpc', 'brsw', 'bre'], color: C.v10, every: 2.2, speed: 2.4 },
  { path: ['hqe', 'bre'], color: C.wg, every: 1.6, speed: 3.2 },
  { path: ['iac', 'pve'], color: C.iac, every: 2.4, speed: 2.2 },
  { path: ['iac', 'lxc101'], color: C.iac, every: 3.1, speed: 2.2, delay: 0.8 },
  { path: ['iac', 'lxc102'], color: C.iac, every: 3.1, speed: 2.2, delay: 1.9 },
  { path: ['lxc102', 'web'], color: C.tunnel, every: 1.3, speed: 2.6 },
  { path: ['git', 'gha', 'ghcr', 'argo', 'kind'], color: C.ok, every: 2.4, speed: 2.6, big: true, onArrive: 'kind' },
];

// Branch <-> HQ underlay, the path the failover drill acts on
export const ROUTE_PRIMARY = ['bre', 'pe2', 'pe1', 'hqe'];
export const ROUTE_BACKUP = ['bre', 'pe2', 'hqe'];
