import React, { useState, useEffect, useRef } from 'react';
import {
  Sprout,
  ShieldCheck,
  Truck,
  Users,
  ArrowRight,
  TrendingUp,
  Smartphone,
  Sparkles,
  CheckCircle2,
  MapPin,
  LogIn,
  UserPlus,
  Bot,
  CloudSun,
  QrCode,
  Scale,
  Pause,
  Play,
  Lock,
  Leaf
} from 'lucide-react';

const INTRO_STORIES = [
  {
    step: '01',
    tag: 'Verified Origin',
    title: 'Direct From Kenyan Farms',
    desc: 'KYC-verified farmers list Grade-A produce with QR Produce Passports & live wholesale benchmarks.',
    accent: 'bg-emerald-900 text-emerald-50 border-emerald-700'
  },
  {
    step: '02',
    tag: 'M-Pesa Escrow',
    title: '100% Protected Payments',
    desc: 'Buyers pay via Daraja STK Push. Funds stay safely locked in escrow until goods physically arrive.',
    accent: 'bg-amber-900 text-amber-50 border-amber-700'
  },
  {
    step: '03',
    tag: 'Live GPS Fleet',
    title: 'Tracked Farm-to-Market Delivery',
    desc: 'Transporters stream live corridor GPS & release farmer payouts instantly on digital handoff.',
    accent: 'bg-teal-900 text-teal-50 border-teal-700'
  }
];

const ROLE_TABS = [
  {
    id: 'farmers',
    label: 'Farmers',
    icon: Sprout,
    headline: 'Sell Direct — Zero Broker Cuts',
    summary:
      'List harvests in seconds, attach QR Produce Passports, bid on bulk buyer tenders, and get paid straight to M-Pesa.',
    highlights: [
      'AI Crop Disease Doctor & Satellite Scans',
      'Live Wholesale Market Prices (EAT)',
      'Instant M-Pesa Escrow Settlement',
      'Direct Bidding on Buyer Tenders'
    ],
    cta: 'Start Selling'
  },
  {
    id: 'buyers',
    label: 'Buyers & Chamas',
    icon: Users,
    headline: 'Source Grade-A Bulk Produce Safely',
    summary:
      'Pool orders with Chama groups for wholesale rates, post reverse tenders, and protect every shilling in escrow.',
    highlights: [
      'Chama Group Buying Pools',
      'Reverse Tenders With Farmer Bids',
      'M-Pesa Escrow & Dispute Protection',
      'Multi-Currency (KES, USD, UGX, TZS)'
    ],
    cta: 'Start Sourcing'
  },
  {
    id: 'transporters',
    label: 'Fleet & Drivers',
    icon: Truck,
    headline: 'Guaranteed Freight on Every Trip',
    summary:
      'Accept verified haulage jobs, share live route GPS, and unlock guaranteed freight payouts from order escrow.',
    highlights: [
      'Live Corridor Map & ETA Telemetry',
      'Escrow-Guaranteed Freight Payouts',
      'One-Tap Delivery Code Verification',
      'Mobile-First Driver Dispatch'
    ],
    cta: 'Join Fleet'
  }
];

const ECOSYSTEM_PILLARS = [
  {
    icon: Lock,
    title: 'M-Pesa Daraja Escrow',
    tag: 'FinTech',
    desc: 'STK Push escrow protects buyers from non-delivery and farmers from unpaid credit.',
    iconBg: 'bg-emerald-100 text-emerald-800'
  },
  {
    icon: Users,
    title: 'Chama Group Pools',
    tag: 'Co-op Trade',
    desc: 'Pool orders with fellow buyers or farmers to unlock wholesale minimums and shared transport.',
    iconBg: 'bg-amber-100 text-amber-800'
  },
  {
    icon: Scale,
    title: 'Reverse Demand Tenders',
    tag: 'Bidding',
    desc: 'Buyers post exact crop specs & target prices; verified farmers compete transparently.',
    iconBg: 'bg-teal-100 text-teal-800'
  },
  {
    icon: Truck,
    title: 'Live GPS Fleet Map',
    tag: 'Logistics',
    desc: 'Real-time corridor routing and checkpoint verification from farm gate to warehouse.',
    iconBg: 'bg-sky-100 text-sky-800'
  },
  {
    icon: Bot,
    title: 'Kilimo AI & Vision Scan',
    tag: 'Agri-AI',
    desc: 'Diagnose crop diseases from photos and get smart price & negotiation guidance.',
    iconBg: 'bg-violet-100 text-violet-800'
  },
  {
    icon: CloudSun,
    title: 'Weather & QR Passports',
    tag: 'Traceability',
    desc: 'Regional agronomy forecasts paired with scannable farm-origin Produce Passports.',
    iconBg: 'bg-lime-100 text-lime-800'
  }
];

export default function PublicLanding({
  listings = [],
  onNavigateLogin,
  onNavigateRegister
}) {
  const previewListings = Array.isArray(listings) ? listings.slice(0, 4) : [];
  const totalCount = Array.isArray(listings) ? listings.length : 0;

  const [activeStep, setActiveStep] = useState(0);
  const [flowPaused, setFlowPaused] = useState(false);
  const [activeRole, setActiveRole] = useState('farmers');
  const tabRefs = useRef([]);

  useEffect(() => {
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (flowPaused || prefersReduced) return undefined;
    const timer = setInterval(() => {
      setActiveStep((prev) => (prev + 1) % INTRO_STORIES.length);
    }, 3600);
    return () => clearInterval(timer);
  }, [flowPaused]);

  const handleTabKeyDown = (e, idx) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextIdx =
      e.key === 'ArrowRight'
        ? (idx + 1) % ROLE_TABS.length
        : (idx - 1 + ROLE_TABS.length) % ROLE_TABS.length;
    setActiveRole(ROLE_TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <div className="min-h-screen bg-[#faf9f5] text-slate-900 relative overflow-x-hidden font-['Plus_Jakarta_Sans',sans-serif] pb-20 md:pb-0">
      {/* Subtle Organic Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden z-0"
      >
        <div className="absolute -top-32 -right-24 w-96 h-96 rounded-full bg-emerald-200/45 blur-3xl" />
        <div className="absolute top-1/3 -left-24 w-80 h-80 rounded-full bg-amber-200/35 blur-3xl" />
      </div>

      {/* Top Editorial Navbar */}
      <header className="sticky top-0 z-30 bg-[#faf9f5]/85 backdrop-blur-xl border-b border-emerald-900/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-900 flex items-center justify-center shadow-md shadow-emerald-900/20">
              <Sprout className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-emerald-950">
                AgriShamba
              </span>
              <span className="hidden sm:inline-block ml-2 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                Kenya B2B
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-600" aria-label="Section links">
            <a href="#roles" className="hover:text-emerald-800 transition">Who It&apos;s For</a>
            <a href="#ecosystem" className="hover:text-emerald-800 transition">Platform</a>
            <a href="#how-it-works" className="hover:text-emerald-800 transition">How It Works</a>
            {previewListings.length > 0 && (
              <a href="#live-market" className="hover:text-emerald-800 transition">Live Market</a>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateLogin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold text-emerald-950 bg-white hover:bg-emerald-50 border border-emerald-900/15 shadow-xs transition"
            >
              <LogIn className="w-4 h-4 text-emerald-700" />
              Sign In
            </button>
            <button
              type="button"
              onClick={onNavigateRegister}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white bg-emerald-900 hover:bg-emerald-800 shadow-md shadow-emerald-900/20 transition"
            >
              <UserPlus className="w-4 h-4 text-emerald-300" />
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-12 pb-16 space-y-14 sm:space-y-24">
        {/* 1. BUILT-IN INTRODUCTION + HERO SECTION */}
        <section className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-900 text-emerald-100 text-[11px] font-bold tracking-wide uppercase shadow-sm">
              <Leaf className="w-3.5 h-3.5 text-emerald-300" />
              Karibu AgriShamba • Harvest-to-Escrow Network
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-[3.35rem] font-extrabold tracking-tight text-emerald-950 leading-[1.08]">
              Smarter Farm Trade,{' '}
              <span className="text-emerald-700 underline decoration-amber-400 decoration-4 underline-offset-4">
                Protected by M-Pesa Escrow
              </span>
            </h1>

            <p className="text-sm sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Connecting KYC-verified Kenyan farmers, institutional buyers, Chama cooperatives,
              and live GPS transporters—with AI crop &amp; price intelligence and zero-risk payouts.
            </p>

            {/* Desktop CTAs (Mobile uses sticky bottom bar + inline button) */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onNavigateRegister}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-sm sm:text-base font-extrabold text-white bg-emerald-900 hover:bg-emerald-800 shadow-xl shadow-emerald-900/20 transition"
              >
                Create Free Account
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300" />
              </button>
              <button
                type="button"
                onClick={onNavigateLogin}
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl text-sm sm:text-base font-bold text-emerald-950 bg-white hover:bg-emerald-50 border border-emerald-900/15 shadow-sm transition"
              >
                Sign In
              </button>
            </div>

            {/* Compact 2x2 / 4-col Stat Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-2">
              <div className="rounded-2xl bg-white border border-emerald-900/10 p-3 sm:p-3.5 shadow-xs">
                <div className="text-xl sm:text-2xl font-extrabold text-emerald-800">{totalCount > 0 ? `${totalCount}+` : '25+'}</div>
                <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Verified Listings</div>
              </div>
              <div className="rounded-2xl bg-white border border-emerald-900/10 p-3 sm:p-3.5 shadow-xs">
                <div className="text-xl sm:text-2xl font-extrabold text-amber-600">100%</div>
                <div className="text-[11px] sm:text-xs text-slate-500 font-medium">M-Pesa Escrow</div>
              </div>
              <div className="rounded-2xl bg-white border border-emerald-900/10 p-3 sm:p-3.5 shadow-xs">
                <div className="text-xl sm:text-2xl font-extrabold text-teal-700">GPS</div>
                <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Live Fleet</div>
              </div>
              <div className="rounded-2xl bg-white border border-emerald-900/10 p-3 sm:p-3.5 shadow-xs">
                <div className="text-xl sm:text-2xl font-extrabold text-emerald-700">AI</div>
                <div className="text-[11px] sm:text-xs text-slate-500 font-medium">Kilimo &amp; Prices</div>
              </div>
            </div>
          </div>

          {/* Built-in Interactive Intro Showcase (Replaces Intro Video!) */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-emerald-950 text-white p-5 sm:p-6 shadow-2xl shadow-emerald-950/25 border border-emerald-800 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-emerald-800/80">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-200">
                    Platform Walkthrough
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFlowPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-[11px] font-bold text-emerald-100 border border-emerald-700 transition"
                >
                  {flowPaused ? <Play className="w-3 h-3 text-amber-300" /> : <Pause className="w-3 h-3 text-amber-300" />}
                  {flowPaused ? 'Play' : 'Pause'}
                </button>
              </div>

              {/* Active Intro Spotlight */}
              <div className={`rounded-2xl p-4 border transition-all ${INTRO_STORIES[activeStep].accent}`}>
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider opacity-90">
                  <span>Step {INTRO_STORIES[activeStep].step}</span>
                  <span>{INTRO_STORIES[activeStep].tag}</span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold mt-1.5">
                  {INTRO_STORIES[activeStep].title}
                </h2>
                <p className="text-xs sm:text-sm opacity-90 mt-1 leading-relaxed">
                  {INTRO_STORIES[activeStep].desc}
                </p>
              </div>

              {/* Step Selector Pills */}
              <div className="grid grid-cols-3 gap-2">
                {INTRO_STORIES.map((s, idx) => (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={`p-2.5 rounded-xl text-left border transition ${
                      activeStep === idx
                        ? 'bg-emerald-800/90 border-amber-400/70 text-white'
                        : 'bg-emerald-900/40 border-emerald-800/70 text-emerald-300 hover:bg-emerald-900'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold text-amber-300">{s.step}</div>
                    <div className="text-[11px] font-bold truncate mt-0.5">{s.tag}</div>
                  </button>
                ))}
              </div>

              <div className="pt-1 flex items-center justify-between text-[11px] text-emerald-300/90">
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-amber-300" />
                  QR Traceability &amp; Escrow
                </span>
                <span className="font-bold text-white">Web + Android App</span>
              </div>
            </div>
          </div>
        </section>

        {/* 2. INTERACTIVE ROLE SWITCHER (MOBILE-FRIENDLY PILLS + WAI-ARIA TABS) */}
        <section id="roles" aria-labelledby="roles-heading" className="landing-reveal space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">Tailored Workflows</div>
              <h2 id="roles-heading" className="text-2xl sm:text-3xl font-extrabold text-emerald-950 mt-1">
                Built Around Your Role
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500">Tap a role to see what you get inside AgriShamba.</p>
          </div>

          <div className="rounded-3xl bg-white border border-emerald-900/10 shadow-lg shadow-emerald-950/5 overflow-hidden">
            <div
              role="tablist"
              aria-label="AgriShamba user roles"
              className="flex overflow-x-auto border-b border-slate-100 bg-emerald-50/60 px-2 sm:px-5"
            >
              {ROLE_TABS.map((tab, idx) => {
                const Icon = tab.icon;
                const selected = activeRole === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => { tabRefs.current[idx] = el; }}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveRole(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`role-tab flex-none inline-flex items-center gap-2 px-4 sm:px-6 py-3.5 text-xs sm:text-sm font-extrabold whitespace-nowrap transition-colors ${
                      selected ? 'text-emerald-900' : 'text-slate-500 hover:text-emerald-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {ROLE_TABS.map((tab) => {
              const selected = activeRole === tab.id;
              return (
                <div
                  key={tab.id}
                  role="tabpanel"
                  aria-labelledby={`tab-${tab.id}`}
                  hidden={!selected}
                  tabIndex={selected ? 0 : undefined}
                >
                  <div className="p-5 sm:p-8 grid md:grid-cols-12 gap-6 items-center">
                    <div className="md:col-span-7 space-y-3">
                      <h3 className="text-lg sm:text-2xl font-extrabold text-emerald-950">{tab.headline}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{tab.summary}</p>
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={onNavigateRegister}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold text-white bg-emerald-900 hover:bg-emerald-800 transition"
                        >
                          {tab.cta}
                          <ArrowRight className="w-4 h-4 text-emerald-300" />
                        </button>
                      </div>
                    </div>
                    <div className="md:col-span-5 grid gap-2">
                      {tab.highlights.map((item) => (
                        <div
                          key={item}
                          className="flex items-center gap-2.5 p-2.5 sm:p-3 rounded-xl bg-[#faf9f5] border border-emerald-900/10 text-xs sm:text-sm text-slate-700 font-semibold"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. ECOSYSTEM PILLARS — HORIZONTAL SWIPE ON MOBILE, 3-COL GRID ON DESKTOP */}
        <section id="ecosystem" aria-labelledby="ecosystem-heading" className="landing-reveal space-y-5">
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">Platform Capabilities</div>
              <h2 id="ecosystem-heading" className="text-2xl sm:text-3xl font-extrabold text-emerald-950 mt-1">
                Everything Needed to Trade &amp; Grow
              </h2>
            </div>
            <span className="text-[11px] font-bold text-emerald-700 sm:hidden">Swipe →</span>
          </div>

          <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-4 overflow-x-auto sm:overflow-visible pb-2 sm:pb-0 snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0">
            {ECOSYSTEM_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.title}
                  className="snap-start shrink-0 w-[78vw] max-w-[300px] sm:w-auto sm:max-w-none rounded-3xl bg-white border border-emerald-900/10 hover:border-emerald-700/30 p-5 sm:p-6 space-y-3 shadow-sm transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${pillar.iconBg}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                      {pillar.tag}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-emerald-950">{pillar.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{pillar.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. HOW IT WORKS (CLEAN 3-STEP HORIZONTAL/GRID FLOW) */}
        <section id="how-it-works" aria-labelledby="how-it-works-title" className="landing-reveal space-y-5">
          <div className="text-center max-w-xl mx-auto space-y-1.5">
            <div className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">How It Works</div>
            <h2 id="how-it-works-title" className="text-2xl sm:text-3xl font-extrabold text-emerald-950">
              Harvest to Payout in 3 Simple Steps
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-4 sm:gap-6">
            <div className="rounded-3xl bg-white border border-emerald-900/10 p-5 sm:p-6 space-y-2.5 shadow-sm">
              <div className="w-10 h-10 rounded-2xl bg-emerald-900 text-emerald-200 flex items-center justify-center font-extrabold text-sm">
                1
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-emerald-950 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                List &amp; Verify Produce
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                KYC-verified farmers publish produce with location, grade, quantity, and live AI price guidance.
              </p>
            </div>

            <div className="rounded-3xl bg-white border border-emerald-900/10 p-5 sm:p-6 space-y-2.5 shadow-sm">
              <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-extrabold text-sm">
                2
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-emerald-950 flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-amber-600 shrink-0" />
                Pay Into M-Pesa Escrow
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Buyers pay securely via Daraja STK Push. Funds stay protected in escrow until goods arrive.
              </p>
            </div>

            <div className="rounded-3xl bg-white border border-emerald-900/10 p-5 sm:p-6 space-y-2.5 shadow-sm">
              <div className="w-10 h-10 rounded-2xl bg-teal-700 text-white flex items-center justify-center font-extrabold text-sm">
                3
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-emerald-950 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-teal-700 shrink-0" />
                Track &amp; Release Funds
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Transporters deliver with live GPS tracking. Once confirmed, escrow automatically pays the farmer.
              </p>
            </div>
          </div>
        </section>

        {/* 5. LIVE MARKETPLACE PREVIEW */}
        {previewListings.length > 0 && (
          <section id="live-market" aria-labelledby="live-preview-title" className="landing-reveal space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Live Marketplace
                </div>
                <h2 id="live-preview-title" className="text-xl sm:text-2xl font-extrabold text-emerald-950 mt-0.5">
                  Fresh Produce Available Now
                </h2>
              </div>
              <button
                type="button"
                onClick={onNavigateLogin}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-emerald-800 hover:text-emerald-600 transition"
              >
                View all {totalCount} listings
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex sm:grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5 overflow-x-auto sm:overflow-visible pb-2 sm:pb-0 snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0">
              {previewListings.map((item) => (
                <div
                  key={item.id}
                  className="snap-start shrink-0 w-[68vw] max-w-[260px] sm:w-auto sm:max-w-none rounded-2xl bg-white border border-emerald-900/10 overflow-hidden flex flex-col justify-between shadow-sm hover:border-emerald-600/40 transition"
                >
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.cropName}
                      className="w-full h-32 sm:h-36 object-cover bg-slate-100"
                      loading="lazy"
                    />
                  )}
                  <div className="p-3.5 sm:p-4 space-y-1.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700">
                      {item.category || 'PRODUCE'} • {item.grade || 'GRADE A'}
                    </div>
                    <h3 className="font-extrabold text-emerald-950 text-sm line-clamp-1">{item.cropName}</h3>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">{item.location || 'Kenya'}</span>
                    </div>
                    <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                      <span className="text-xs text-slate-700 font-bold">
                        {item.availableQty} {item.unit || 'kg'}
                      </span>
                      <button
                        type="button"
                        onClick={onNavigateLogin}
                        className="text-xs font-extrabold text-emerald-800 hover:text-emerald-600"
                      >
                        Order →
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 6. FINAL CTA BANNER */}
        <section className="landing-reveal rounded-3xl bg-emerald-950 text-white p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-xl shadow-emerald-950/15">
          <div className="space-y-1.5 max-w-xl">
            <h2 className="text-xl sm:text-3xl font-extrabold">
              Ready to Trade Smarter Across Kenya?
            </h2>
            <p className="text-xs sm:text-sm text-emerald-200">
              Create your free Farmer, Buyer, or Transporter account in under 60 seconds.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={onNavigateRegister}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-extrabold text-emerald-950 bg-amber-400 hover:bg-amber-300 transition"
            >
              Get Started Free
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onNavigateLogin}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-bold text-white bg-emerald-900 hover:bg-emerald-800 border border-emerald-700 transition"
            >
              Sign In
            </button>
          </div>
        </section>
      </main>

      {/* Sticky Mobile Bottom Action Bar (md:hidden) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-lg border-t border-emerald-900/10 px-4 py-2.5 flex items-center gap-2.5 shadow-lg">
        <button
          type="button"
          onClick={onNavigateLogin}
          className="flex-1 py-2.5 rounded-xl text-xs font-extrabold text-emerald-950 bg-emerald-50 border border-emerald-200"
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={onNavigateRegister}
          className="flex-[1.5] py-2.5 rounded-xl text-xs font-extrabold text-white bg-emerald-900 shadow-md"
        >
          Get Started Free →
        </button>
      </div>

      <footer className="relative z-10 border-t border-emerald-900/10 bg-white/70 py-7">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div>© {new Date().getFullYear()} AgriShamba B2B Agricultural Platform • Kenya</div>
          <div className="flex items-center gap-4 font-semibold">
            <button type="button" onClick={onNavigateLogin} className="hover:text-emerald-900 transition">Sign In</button>
            <button type="button" onClick={onNavigateRegister} className="hover:text-emerald-900 transition">Register</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
