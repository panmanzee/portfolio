// All text below is copied from the live site (portfolio.pandeploy.dev). Do not add facts here that are not on the live site.
export interface Fig { src: string; width: number; height: number; alt: string; caption: string }
export interface Project {
  slug: 'company-network' | 'homelab' | 'delivery-platform';
  title: string;
  short: string;
  tags: string;
  problem: string;
  built: string;
  decisions: string[]; // may contain <code>/<strong>
  results: string[]; // may contain <strong>/<code>
  demo: string;
  fig: Fig;
  repo: { href: string; label: string };
  demoLink: { href: string; label: string };
  keyNumber: { value: string; label: string };
  diagram: 'network' | 'homelab' | 'delivery';
}

export const projects: Project[] = [
  {
    slug: 'company-network',
    title: 'Company Network as Code',
    short: 'HQ, branch and a simulated ISP, built from one YAML file. BFD catches a silent uplink failure in 0.7 s.',
    tags: 'FRR · BGP/BFD · OSPF · WireGuard · nftables · Containerlab · Ansible · Prometheus',
    problem:
      'A small company network (HQ, branch, ISP) where every change is reviewable code, and a clear answer to one question: how long does it take to notice an uplink that stays up but silently drops traffic?',
    built:
      'HQ, branch and a simulated ISP (AS64500, routers isp-pe1 and isp-pe2), built from one YAML file. Python/Jinja2 renders every router and switch config, Ansible applies it, pytest proves it works. The sites talk over a WireGuard tunnel; VLANs separate users, servers and guests.',
    decisions: [
      'BFD on the ISP BGP sessions, so a silent failure is caught in under a second instead of waiting for the BGP hold timer.',
      'Both HQ uplinks go to the same simulated ISP. The drill proves uplink failover, not two independent providers.',
      'Configs are rendered from data, never edited by hand: the YAML file is the single source of truth.',
    ],
    results: [
      '<strong>0.7 s</strong> failover to the backup uplink on a silent link failure with BFD; <strong>170 s</strong> without it.',
      '<strong>75 tests</strong>, none skipped: 52 against the live lab, 23 offline in CI.',
      'Idempotent Ansible: wipe the firewall, one run repairs it, the next run reports <code>changed=0</code>.',
    ],
    demo: 'Demo (31 s, recorded run): ping branch → HQ while the primary uplink fails silently; BFD switches to the backup uplink in <strong>0.83 s</strong>, 5 of 67 pings lost.',
    fig: {
      src: '/img/network-dashboard.webp', width: 1500, height: 800,
      alt: 'Grafana dashboard of the running company network lab: BGP, BFD and OSPF state, interface traffic',
      caption: 'Grafana dashboard of the running lab.',
    },
    repo: { href: 'https://github.com/panmanzee/pan-company-network', label: 'pan-company-network' },
    demoLink: { href: 'https://github.com/panmanzee/pan-company-network/blob/ef785aae78b3a8a7ac39fc63b4c63ed38dddc926/docs/demo/failover.gif', label: 'pan-company-network' },
    keyNumber: { value: '0.7 s', label: 'BFD failover, vs 170 s without' },
    diagram: 'network',
  },
  {
    slug: 'homelab',
    title: 'Homelab IaC',
    short: 'My own Proxmox mini PC described as code: Terraform for the LXCs, Ansible inside them, CI for the checks.',
    tags: 'Proxmox VE · Terraform · Ansible · Tailscale · GitHub Actions · Trivy',
    problem:
      'My own Proxmox mini PC runs services I use every day. I wanted it described as code without any risk to the live containers.',
    built:
      'Infrastructure as code for the mini PC: Terraform for the LXC containers (LXC 101 workhub, LXC 102 cloudhost), Ansible for what runs inside them, GitHub Actions for the checks. The live containers were imported into Terraform read-only, so production is never changed by accident.',
    decisions: [
      'Imported the live LXCs with a read-only <code>PVEAuditor</code> token instead of rebuilding them: safe, but production was imported, not built from code.',
      '<code>prevent_destroy</code> in code. Ansible on production runs in <code>--check --diff</code>; the one real apply was the scoped monitoring stack behind the dashboard shown here.',
      'Local Terraform state with encrypted backups instead of a remote backend: one operator and one node, at the cost of no state locking.',
    ],
    results: [
      'Terraform plan on the imported live LXCs exits with <strong>0 changes</strong>.',
      'CI runs <code>terraform test</code>, ansible-lint, container converge tests and Trivy.',
    ],
    demo: 'Demo (35 s, recorded run): Terraform/tflint/ansible-lint and the test suites passing, then the live Homelab Hub status page.',
    fig: {
      src: '/img/homelab-dashboard.webp', width: 1500, height: 844,
      alt: 'Grafana dashboard of the live homelab: host uptime, CPU, RAM, disk, temperatures, LXC count and backup age',
      caption: 'Grafana dashboard of the live homelab.',
    },
    repo: { href: 'https://github.com/panmanzee/panhomelab-iac', label: 'panhomelab-iac' },
    demoLink: { href: 'https://github.com/panmanzee/panhomelab-iac/blob/330f8217ea47f93fecd1457e3ea40f60377b0771/docs/demo/homelab.gif', label: 'panhomelab-iac' },
    keyNumber: { value: '0 changes', label: 'Terraform plan on the live LXCs' },
    diagram: 'homelab',
  },
  {
    slug: 'delivery-platform',
    title: 'AWS Delivery Platform',
    short: 'A small API from commit to running pods: tested, scanned, pushed to GHCR, rolled out by Argo CD on kind.',
    tags: 'GitHub Actions · Trivy · GHCR · Argo CD · kind · Terraform · LocalStack · Prometheus',
    problem:
      'Take a small API from a commit to running pods the way a production team would ship it, and show what happens when a release is bad.',
    built:
      'A small API delivered the way a production team would: tested, scanned, pushed to a registry and rolled out by GitOps. CI/CD with a Trivy scan, the image pushed to GHCR, Argo CD rolls it out on kind.',
    decisions: [
      'Terraform VPC, compute and IAM applied against <strong>LocalStack</strong>: no real AWS account, and the repo says which parts are emulated.',
      'GitOps with Argo CD: the cluster follows Git, so a rollback is a <code>git revert</code>.',
      'This site uses a simpler path: CI, GHCR, then a polling watcher on Coolify. Not GitOps.',
    ],
    results: [
      'SLO alert drill: a release injects <strong>50% errors</strong>, the burn-rate alert fires, rollback clears it.',
      'Every image is scanned with Trivy in CI, then pushed to GHCR and rolled out by Argo CD on kind.',
    ],
    demo: 'Demo (40 s, recorded run): Argo CD synced, a 50% error release, the burn-rate alert firing in Grafana, <code>git revert</code> rollback, recovery.',
    fig: {
      src: '/img/delivery-dashboard.webp', width: 1500, height: 985,
      alt: 'Grafana dashboard during an incident drill: error ratio rises to 50 percent, the fast-burn alert fires, then clears after rollback',
      caption: 'Incident drill: the error ratio rises to 50%, the alert fires, then clears after rollback.',
    },
    repo: { href: 'https://github.com/panmanzee/aws-delivery-platform', label: 'aws-delivery-platform' },
    demoLink: { href: 'https://github.com/panmanzee/aws-delivery-platform/blob/dda5751cf4e10b209077cfb5066d3f018e497a34/docs/demo/delivery.gif', label: 'aws-delivery-platform' },
    keyNumber: { value: '50%', label: 'injected errors in the SLO alert drill' },
    diagram: 'delivery',
  },
];

export const links = {
  email: 'kowpan2549z@gmail.com',
  github: 'https://github.com/panmanzee',
  linkedin: 'https://www.linkedin.com/in/pongpanot-sribenjaluk-802346413/',
  source: 'https://github.com/panmanzee/portfolio',
};

export const skills = {
  networking: ['BGP', 'BFD', 'OSPF', 'VLAN / 802.1Q', 'WireGuard VPN', 'NAT', 'DHCP / DNS', 'nftables firewall', 'FRRouting', 'Containerlab'],
  cloud: ['Linux', 'Docker', 'Proxmox', 'Kubernetes (kind)', 'Argo CD', 'Terraform', 'Ansible', 'GitHub Actions', 'Trivy', 'Prometheus', 'Grafana', 'Alertmanager', 'Python', 'pytest', 'Bash', 'AWS (LocalStack)'],
};
