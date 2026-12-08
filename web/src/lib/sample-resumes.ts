import type { LayoutSettings, ResumeData } from "./types";

export const DEFAULT_LAYOUT: LayoutSettings = {
  fontSizePt: 10.5,
  marginIn: 0.45,
  lineSpacing: 1.0,
  accentHex: "#1E3A8A",
  sectionOrder: [
    "summary",
    "experience",
    "projects",
    "education",
    "skills",
    "certifications",
  ],
};

export const SAMPLE_SWE_RESUME: ResumeData = {
  contact: {
    fullName: "Aarav Mehta",
    headline: "Senior Full-Stack & Distributed Systems Engineer",
    email: "aarav.mehta@example.com",
    phone: "+1 (415) 555-0194",
    location: "San Francisco, CA",
    website: "aaravmehta.dev",
    linkedin: "linkedin.com/in/aaravmehta",
    github: "github.com/aaravmehta",
  },
  summary: "",
  education: [
    {
      id: "edu-1",
      school: "University of California, Berkeley",
      degree: "B.S. in Electrical Engineering & Computer Sciences (EECS)",
      location: "Berkeley, CA",
      graduationDate: "May 2022",
      gpa: "3.91 / 4.0",
      coursework: "Distributed Systems, Operating Systems, Database Internals, Algorithms",
    },
  ],
  experience: [
    {
      id: "exp-1",
      company: "Stripe",
      role: "Software Engineer II, Billing Infrastructure",
      location: "San Francisco, CA",
      startDate: "Jul 2023",
      endDate: "Present",
      bullets: [
        "Architected an idempotent invoice metering pipeline in Go & Kafka processing 42,000 events/sec at 99.995% availability, cutting end-of-month billing lag by 68%.",
        "Redesigned PostgreSQL hot-path queries and added Redis read-through caching, reducing p99 API latency from 410ms to 74ms across $1.4B+ in annual recurring volume.",
        "Led zero-downtime migration of 14 legacy Ruby services to TypeScript microservices, decreasing cloud compute spend by $185k/year.",
        "Mentored 3 junior engineers and authored automated chaos-testing harnesses adopted by 6 core payments teams.",
      ],
    },
    {
      id: "exp-2",
      company: "Datadog",
      role: "Software Engineer, Query Engine & Metrics",
      location: "New York, NY",
      startDate: "Jun 2022",
      endDate: "Jun 2023",
      bullets: [
        "Built a streaming downsampling worker in Rust & Go that compressed high-cardinality time-series buckets by 3.4x while preserving sub-second dashboard query response.",
        "Shipped interactive flamegraph and log-correlation UI in React & TypeScript used daily by 18,000+ SRE customers.",
        "Eliminated 92% of OOM worker crashes during traffic spikes by introducing adaptive backpressure and memory-bounded ring buffers.",
      ],
    },
    {
      id: "exp-3",
      company: "Cloudflare",
      role: "Systems Engineering Intern",
      location: "Austin, TX",
      startDate: "May 2021",
      endDate: "Aug 2021",
      bullets: [
        "Implemented eBPF packet filtering telemetry for edge WAF nodes, saving 11% CPU overhead during 4M+ RPS simulated DDoS bursts.",
        "Automated canary rollout verification with Prometheus & GitHub Actions, shrinking incident detection time from 18 minutes to 45 seconds.",
      ],
    },
  ],
  projects: [
    {
      id: "proj-1",
      name: "TeXFlow — Sandboxed Cloud LaTeX Compiler",
      techStack: "TypeScript, Next.js, FastAPI, WebAssembly, Docker, Bubblewrap",
      link: "github.com/aaravmehta/texflow",
      date: "2025",
      bullets: [
        "Engineered a hybrid WebAssembly + container-sandboxed LaTeX resume IDE with sub-600ms incremental PDF builds and bidirectional SyncTeX jumping.",
        "Hardened multi-tenant compilation with seccomp, bubblewrap namespaces, and strict texmf.cnf rules; adopted by 4,200+ students.",
      ],
    },
    {
      id: "proj-2",
      name: "RaftKV — Fault-Tolerant Distributed Key-Value Store",
      techStack: "Go, gRPC, Raft Consensus, BoltDB",
      link: "github.com/aaravmehta/raftkv",
      date: "2024",
      bullets: [
        "Implemented leader election, log compaction snapshots, and linearizable reads surviving 2 simultaneous node failures across a 5-node cluster.",
      ],
    },
  ],
  skills: [
    {
      id: "sk-1",
      category: "Languages",
      items: "Go, TypeScript, Python, Rust, C++, SQL (PostgreSQL), Bash",
    },
    {
      id: "sk-2",
      category: "Backend & Systems",
      items: "Kafka, Redis, gRPC, GraphQL, Node.js, FastAPI, Kubernetes, Docker, Terraform, AWS, GCP",
    },
    {
      id: "sk-3",
      category: "Frontend & Tooling",
      items: "React, Next.js, Tailwind CSS, CodeMirror 6, WebAssembly, Prometheus, Datadog, CI/CD",
    },
  ],
  certifications: [
    "AWS Certified Solutions Architect — Associate",
    "ICPC North America Regional Finalist (Top 5%)",
  ],
};

export const SAMPLE_FINANCE_RESUME: ResumeData = {
  contact: {
    fullName: "Elena Rostova",
    headline: "Investment Banking & Corporate Finance Analyst",
    email: "elena.rostova@example.com",
    phone: "+1 (212) 555-0148",
    location: "New York, NY",
    website: "",
    linkedin: "linkedin.com/in/elenarostova",
    github: "",
  },
  summary:
    "Analytical Investment Banking Analyst with 3+ years of M&A, leveraged buyout (LBO), and equity capital markets execution across $4.2B in closed technology and healthcare transactions.",
  education: [
    {
      id: "edu-f1",
      school: "University of Pennsylvania — The Wharton School",
      degree: "B.S. in Economics, Concentrations in Finance & Statistics",
      location: "Philadelphia, PA",
      graduationDate: "May 2023",
      gpa: "3.94 / 4.0 (Summa Cum Laude)",
      coursework: "Corporate Valuation, Private Equity, Fixed Income, Econometrics",
    },
  ],
  experience: [
    {
      id: "exp-f1",
      company: "Goldman Sachs",
      role: "Investment Banking Analyst, Technology M&A",
      location: "New York, NY",
      startDate: "Jul 2023",
      endDate: "Present",
      bullets: [
        "Built dynamic 3-statement operating models, DCF, LBO, and merger consequences analyses supporting $2.1B sell-side advisory for an enterprise SaaS leader.",
        "Authored Confidential Information Memoranda (CIMs) and management presentations for 6 institutional sponsor bids, driving a 14.5x EV/EBITDA exit multiple.",
        "Coordinated legal, tax, and accounting due diligence workstreams across 120+ virtual data room disclosures under 4-week accelerated close timelines.",
      ],
    },
    {
      id: "exp-f2",
      company: "Evercore",
      role: "Summer Investment Banking Analyst, Healthcare Advisory",
      location: "New York, NY",
      startDate: "Jun 2022",
      endDate: "Aug 2022",
      bullets: [
        "Constructed precedent transactions and trading comparables benchmarking 28 mid-cap medtech targets for a $650M cross-border acquisition pitch.",
        "Automated weekly capital markets updates in Excel VBA & Python, cutting analyst deck prep time by 5 hours/week.",
      ],
    },
  ],
  projects: [
    {
      id: "proj-f1",
      name: "Wharton Student Investment Fund — TMT Sector Lead",
      techStack: "Valuation, DCF, Public Comps, Bloomberg Terminal",
      link: "",
      date: "2021 – 2023",
      bullets: [
        "Managed $350k student-run long-only equity sleeve; pitched 4 software & semiconductor longs generating +24.8% annualized alpha vs. S&P 500.",
      ],
    },
  ],
  skills: [
    {
      id: "sk-f1",
      category: "Financial Modeling",
      items: "3-Statement Modeling, DCF, LBO, Accretion/Dilution, M&A Comps, SOTP Valuation",
    },
    {
      id: "sk-f2",
      category: "Platforms & Tools",
      items: "Bloomberg Terminal, Capital IQ, FactSet, PitchBook, Excel (VBA), Python, SQL",
    },
  ],
  certifications: [
    "CFA Level II Candidate",
    "FINRA Series 79 & Series 63 Licensed",
  ],
};

export const SAMPLE_ACADEMIC_RESUME: ResumeData = {
  contact: {
    fullName: "Dr. Rohan Kulkarni",
    headline: "Machine Learning Research Scientist — Efficient LLMs & Reasoning",
    email: "rohan.kulkarni@example.edu",
    phone: "+1 (650) 555-0182",
    location: "Palo Alto, CA",
    website: "rohankulkarni.ai",
    linkedin: "linkedin.com/in/rohankulkarni",
    github: "github.com/rohankulkarni",
  },
  summary:
    "ML Research Scientist specializing in post-training alignment, sparse attention architectures, and test-time compute scaling. First-author publications at NeurIPS, ICML, and ICLR (1,100+ citations).",
  education: [
    {
      id: "edu-a1",
      school: "Stanford University",
      degree: "Ph.D. in Computer Science (Artificial Intelligence)",
      location: "Stanford, CA",
      graduationDate: "Jun 2025",
      gpa: "4.0 / 4.0",
      coursework: "Thesis: Sub-Quadratic Attention & Verifiable Reasoning in Frontier Models",
    },
    {
      id: "edu-a2",
      school: "IIT Bombay",
      degree: "B.Tech. in Computer Science & Engineering (Institute Silver Medalist)",
      location: "Mumbai, India",
      graduationDate: "May 2020",
      gpa: "9.78 / 10.0",
      coursework: "Statistical Learning Theory, Convex Optimization, Deep Learning",
    },
  ],
  experience: [
    {
      id: "exp-a1",
      company: "Google DeepMind",
      role: "Research Scientist Intern, Frontier Reasoning",
      location: "Mountain View, CA",
      startDate: "May 2024",
      endDate: "Nov 2024",
      bullets: [
        "Designed a process-reward verifier trained via synthetic formal proofs, improving competition math pass@1 accuracy by +11.4% on a 27B parameter model.",
        "Optimized JAX/Pallas fused attention kernels on TPU v5p pods, raising training MFU from 46% to 59% across 512 chips.",
      ],
    },
    {
      id: "exp-a2",
      company: "Stanford AI Lab (SAIL)",
      role: "Graduate Research Assistant",
      location: "Stanford, CA",
      startDate: "Sep 2020",
      endDate: "Jun 2025",
      bullets: [
        "Published 5 peer-reviewed papers (3 first-author Oral/Spotlight) at NeurIPS, ICML, and ICLR on long-context KV-cache compression.",
        "Open-sourced FlashKV library (4,800+ GitHub stars) enabling 256k-token inference on single 24GB GPUs.",
      ],
    },
  ],
  projects: [
    {
      id: "proj-a1",
      name: "Selected Publications (NeurIPS 2024 Spotlight & ICML 2024 Oral)",
      techStack: "PyTorch, JAX, CUDA, Triton",
      link: "scholar.google.com",
      date: "2023 – 2025",
      bullets: [
        "Kulkarni, R. et al. 'Adaptive Sparse KV Routing for 1M-Context Reasoning.' NeurIPS 2024 (Spotlight, top 3%).",
        "Kulkarni, R. et al. 'Verifiable Step-Level Reward Models Without Human Labels.' ICML 2024 (Oral).",
      ],
    },
  ],
  skills: [
    {
      id: "sk-a1",
      category: "ML & Systems",
      items: "PyTorch, JAX/Flax, CUDA, Triton, DeepSpeed, vLLM, Megatron-LM, Ray",
    },
    {
      id: "sk-a2",
      category: "Research Areas",
      items: "RLHF/RLVR, Test-Time Compute, Sparse Attention, Quantization, Distributed Training",
    },
  ],
  certifications: [
    "Stanford Graduate Fellowship (SGF) Recipient",
    "Area Reviewer: NeurIPS, ICML, ICLR, ACL (Outstanding Reviewer 2024)",
  ],
};
