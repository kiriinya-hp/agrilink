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
  Lock
} from 'lucide-react';
import AuthAnimatedBackground from '../components/AuthAnimatedBackground';

const ESCROW_STEPS = [
  {
    id: 0,
    badge: 'Step 01 • Farm Origin',
    title: 'KYC-Verified Harvest Listed',
    detail: '1,200 kg Grade-A Kirinyaga Produce • QR Passport Generated',
    status: 'LISTED & VERIFIED',
    color: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10'
  },
  {
    id: 1,
    badge: 'Step 02 • M-Pesa Daraja',
    title: 'Escrow Vault Locked Safely',
    detail: 'Buyer pays via STK Push • Funds held securely until arrival',
    status: 'ESCROW LOCKED',
    color: 'text-sky-300 border-sky-500/35 bg-sky-500/10'
  },
  {
    id: 2,
    badge: 'Step 03 • Live GPS Fleet',
    title: 'Delivered & Payout Released',
    detail: 'Transporter verifies code on-site • Farmer paid instantly',
    status: 'FUNDS RELEASED',
    color: 'text-amber-300 border-amber-500/35 bg-amber-500/10'
  }
];

const ROLE_TABS = [
  {
    id: 'farmers',
    label: 'Farmers & Co-ops',
    icon: Sprout,
    headline: 'Sell Direct at Fair Market Prices — Zero Broker Cuts',
    summary:
      'Publish harvests in seconds, attach verifiable Produce Passports, bid on bulk institutional tenders, and receive guaranteed M-Pesa payouts the moment delivery is confirmed.',
    highlights: [
      'AI Crop Disease Doctor & Satellite Field Health Scans',
      'Live Wholesale Commodity Price Benchmarks (EAT)',
      'Automated M-Pesa Wallet & Digital Invoices/Receipts',
      'Bid Directly on Verified Buyer Reverse Tenders'
    ],
    cta: 'Start Selling Produce'
  },
  {
    id: 'buyers',
    label: 'Buyers & Chamas',
    icon: Users,
    headline: 'Source Grade-A Bulk Produce With 100% Payment Protection',
    summary:
      'Browse KYC-verified farms, pool purchasing power with Chama groups for wholesale discounts, negotiate with AI benchmarks, and keep every shilling safe in escrow.',
    highlights: [
      'Chama Group Buying Pools for Lower Unit Costs',
      'Post Reverse Tenders & Receive Competitive Farmer Bids',
      'M-Pesa Daraja Escrow With Admin Dispute Arbitration',
      'Multi-Currency Support (KES, USD, UGX, TZS)'
    ],
    cta: 'Start Sourcing Produce'
  },
  {
    id: 'transporters',
    label: 'Fleet & Drivers',
    icon: Truck,
    headline: 'Steady Agricultural Haulage With Guaranteed Freight Escrow',
    summary:
      'Accept verified farm-to-market logistics jobs, stream live highway GPS coordinates to buyers and farmers, and unlock instant freight payouts upon digital handoff.',
    highlights: [
      'Live Interactive Corridor Map & Distance/ETA Telemetry',
      'Guaranteed Freight Payout Held in Order Escrow',
      'One-Tap Delivery Code Verification at Drop-off',
      'Dedicated Mobile-Ready Driver Dispatch Board'
    ],
    cta: 'Join Logistics Fleet'
  }
];

const ECOSYSTEM_PILLARS = [
  {
    icon: Lock,
    title: 'M-Pesa Daraja Escrow',
    tag: 'FinTech',
    desc: 'Every order is backed by STK Push escrow—protecting buyers from non-delivery and farmers from unpaid credit.',
    accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25'
  },
  {
    icon: Users,
    title: 'Chama Group Pools',
    tag: 'Co-op Trade',
    desc: 'Cooperate with fellow buyers or farmers to pool orders, hit wholesale minimums, and unlock bulk transport rates.',
    accent: 'text-sky-400 bg-sky-500/10 border-sky-500/25'
  },
  {
    icon: Scale,
    title: 'Reverse Demand Tenders',
    tag: 'Bidding',
    desc: 'Buyers post exact crop specs and target prices; verified farmers compete with transparent supply bids.',
    accent: 'text-amber-400 bg-amber-500/10 border-amber-500/25'
  },
  {
    icon: Truck,
    title: 'Live GPS Fleet Map',
    tag: 'Logistics',
    desc: 'Real-time corridor routing, transit time estimates, and checkpoint verification from farm gate to warehouse.',
    accent: 'text-violet-400 bg-violet-500/10 border-violet-500/25'
  },
  {
    icon: Bot,
    title: 'Kilimo AI & Vision Scan',
    tag: 'Agri-AI',
    desc: 'Diagnose crop diseases from photos, predict seasonal prices, and get smart negotiation guidance in seconds.',
    accent: 'text-teal-400 bg-teal-500/10 border-teal-500/25'
  },
  {
    icon: CloudSun,
    title: 'Weather & QR Passports',
    tag: 'Traceability',
    desc: 'Regional agronomy forecasts paired with scannable Produce Passports proving farm origin and harvest grade.',
    accent: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25'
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
      setActiveStep((prev) => (prev + 1) % ESCROW_STEPS.length);
    }, 3400);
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
    <div className="min-h-screen bg-slate-950 text-slate-100 relative overflow-x-hidden font-['Plus_Jakarta_Sans',sans-serif]">
      <AuthAnimatedBackground />

      {/* Top Glass Navigation */}
      <header className="relative z-30 border-b border-emerald-500/15 bg-slate-950/80 backdrop-blur-xl sticky top-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-3 focus:outline-none">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/25">
              <Sprout className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white">AgriShamba</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                B2B AgriTech
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-300" aria-label="Section navigation">
            <a href="#roles" className="hover:text-emerald-300 transition">Who It&apos;s For</a>
            <a href="#ecosystem" className="hover:text-emerald-300 transition">Platform</a>
            <a href="#how-it-works" className="hover:text-emerald-300 transition">How It Works</a>
            {previewListings.length > 0 && (
              <a href="#live-market" className="hover:text-emerald-300 transition">Live Market</a>
            )}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={onNavigateLogin}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-200 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 transition"
            >
              <LogIn className="w-4 h-4 text-emerald-400" />
              Sign In
            </button>
            <button
              type="button"
              onClick={onNavigateRegister}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 shadow-lg shadow-emerald-500/25 transition"
            >
              <UserPlus className="w-4 h-4" />
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-24 space-y-24">
        {/* 1. HERO + INTERACTIVE ESCROW FLOW SIMULATOR */}
        <section className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-xs font-bold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              Kenya&apos;s Verified Farm-to-Market Network
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-white leading-[1.07]">
              Direct Agricultural Trade,{' '}
              <span className="landing-hero-gradient">
                Protected by M-Pesa Escrow
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              AgriShamba unites KYC-verified farmers, institutional buyers, Chama cooperatives,
              and GPS-tracked transporters on one transparent command platform—powered by AI market
              pricing and automated escrow settlement.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={onNavigateRegister}
                className="glass-specular-sheen inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-sm sm:text-base font-extrabold text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 shadow-xl shadow-emerald-500/25 transition"
              >
                Create Free Account
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onNavigateLogin}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-sm sm:text-base font-bold text-white bg-slate-900/90 hover:bg-slate-800 border border-slate-700 transition"
              >
                Sign In to Dashboard
              </button>
            </div>

            {/* 4-Metric Trust Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 p-3.5">
                <div className="text-2xl font-extrabold text-emerald-400">{totalCount > 0 ? `${totalCount}+` : '25+'}</div>
                <div className="text-xs text-slate-400 mt-0.5">Verified Farm Listings</div>
              </div>
              <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 p-3.5">
                <div className="text-2xl font-extrabold text-sky-400">100%</div>
                <div className="text-xs text-slate-400 mt-0.5">M-Pesa Escrow Safe</div>
              </div>
              <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 p-3.5">
                <div className="text-2xl font-extrabold text-amber-400">GPS</div>
                <div className="text-xs text-slate-400 mt-0.5">Live Fleet Routing</div>
              </div>
              <div className="rounded-2xl bg-slate-900/75 border border-slate-800/90 p-3.5">
                <div className="text-2xl font-extrabold text-violet-400">AI</div>
                <div className="text-xs text-slate-400 mt-0.5">Kilimo &amp; Price Intel</div>
              </div>
            </div>
          </div>

          {/* Interactive Live Escrow & Trade Simulator */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-slate-900/90 backdrop-blur-xl border border-emerald-500/25 p-5 sm:p-6 shadow-2xl shadow-emerald-950/50 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    Live Trade Lifecycle
                  </div>
                  <h2 className="text-sm font-extrabold text-white mt-0.5">
                    Zero-Risk Escrow Settlement
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setFlowPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition"
                >
                  {flowPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-emerald-400" />}
                  {flowPaused ? 'Play' : 'Pause'}
                </button>
              </div>

              <div className="space-y-3">
                {ESCROW_STEPS.map((step, idx) => {
                  const isActive = activeStep === idx;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                        isActive
                          ? 'bg-slate-950/90 border-emerald-400/50 shadow-lg shadow-emerald-500/10 scale-[1.01]'
                          : 'bg-slate-950/45 border-slate-800/80 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {step.badge}
                        </span>
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${step.color}`}>
                          {step.status}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-white mt-1">{step.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{step.detail}</div>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-800">
                <span className="inline-flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                  Produce Passport + Audit Trail
                </span>
                <span className="text-emerald-300 font-semibold">Web &amp; Android APK</span>
              </div>
            </div>
          </div>
        </section>

        {/* 2. INTERACTIVE ROLE SWITCHER (WAI-ARIA TABS) */}
        <section id="roles" aria-labelledby="roles-heading" className="landing-reveal space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">Tailored Workflows</div>
            <h2 id="roles-heading" className="text-2xl sm:text-3xl font-extrabold text-white">
              One Platform, Built Around Your Role
            </h2>
          </div>

          <div className="rounded-3xl bg-slate-900/80 backdrop-blur-xl border border-slate-800 overflow-hidden shadow-xl">
            <div
              role="tablist"
              aria-label="AgriShamba user roles"
              className="flex overflow-x-auto border-b border-slate-800 bg-slate-950/60 px-2 sm:px-6"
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
                    className={`role-tab flex-none inline-flex items-center gap-2 px-4 sm:px-6 py-4 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors ${
                      selected ? 'text-emerald-300' : 'text-slate-400 hover:text-slate-200'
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
                  <div className="p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center">
                    <div className="md:col-span-7 space-y-3">
                      <h3 className="text-xl sm:text-2xl font-extrabold text-white">{tab.headline}</h3>
                      <p className="text-sm text-slate-300 leading-relaxed">{tab.summary}</p>
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={onNavigateRegister}
                          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-extrabold text-slate-950 bg-emerald-400 hover:bg-emerald-300 transition"
                        >
                          {tab.cta}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="md:col-span-5 grid gap-2.5">
                      {tab.highlights.map((item) => (
                        <div
                          key={item}
                          className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-950/75 border border-slate-800 text-xs sm:text-sm text-slate-200 font-medium"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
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

        {/* 3. 6-PILLAR PLATFORM ECOSYSTEM */}
        <section id="ecosystem" aria-labelledby="ecosystem-heading" className="landing-reveal space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">Complete Ecosystem</div>
              <h2 id="ecosystem-heading" className="text-2xl sm:text-3xl font-extrabold text-white">
                Everything Needed to Trade, Track &amp; Grow
              </h2>
            </div>
            <span className="text-xs text-slate-400">Powered by Node.js, MongoDB, Firebase &amp; Daraja API</span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {ECOSYSTEM_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.title}
                  className="rounded-3xl bg-slate-900/75 border border-slate-800 hover:border-emerald-500/35 p-6 space-y-3.5 transition-all hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between">
                    <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${pillar.accent}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-950 px-2.5 py-1 rounded-full border border-slate-800">
                      {pillar.tag}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold text-white">{pillar.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{pillar.desc}</p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4. HOW IT WORKS (CONNECTED 3-STEP TIMELINE) */}
        <section id="how-it-works" aria-labelledby="how-it-works-title" className="landing-reveal space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">How AgriShamba Works</div>
            <h2 id="how-it-works-title" className="text-2xl sm:text-3xl font-extrabold text-white">
              From Harvest to Delivery in 3 Trusted Steps
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6 relative">
            <div className="rounded-3xl bg-slate-900/75 border border-slate-800 p-6 space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-extrabold">
                1
              </div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                List &amp; Verify Produce
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                KYC-verified farmers publish produce with location, grade, quantity, and live AI price guidance.
              </p>
            </div>

            <div className="rounded-3xl bg-slate-900/75 border border-slate-800 p-6 space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400 font-extrabold">
                2
              </div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-sky-400" />
                Pay Into M-Pesa Escrow
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Buyers pay securely via Daraja M-Pesa STK Push. Funds stay protected in escrow until goods arrive.
              </p>
            </div>

            <div className="rounded-3xl bg-slate-900/75 border border-slate-800 p-6 space-y-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 font-extrabold">
                3
              </div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-amber-400" />
                Track &amp; Release Funds
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                Transporters deliver with live GPS tracking. Once confirmed, escrow automatically pays the farmer.
              </p>
            </div>
          </div>
        </section>

        {/* 5. LIVE MARKETPLACE PREVIEW */}
        {previewListings.length > 0 && (
          <section id="live-market" aria-labelledby="live-preview-title" className="landing-reveal space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Live Marketplace Preview
                </div>
                <h2 id="live-preview-title" className="text-2xl font-extrabold text-white mt-1">
                  Fresh Produce Available Right Now
                </h2>
              </div>
              <button
                type="button"
                onClick={onNavigateLogin}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-300 hover:text-emerald-200 transition"
              >
                Sign in to browse all {totalCount} listings
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {previewListings.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden flex flex-col justify-between hover:border-emerald-500/40 transition"
                >
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.cropName}
                      className="w-full h-36 object-cover bg-slate-800"
                      loading="lazy"
                    />
                  )}
                  <div className="p-4 space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      {item.category || 'PRODUCE'} • {item.grade || 'GRADE A'}
                    </div>
                    <h3 className="font-bold text-white text-sm line-clamp-1">{item.cropName}</h3>
                    <div className="text-xs text-slate-400 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="truncate">{item.location || 'Kenya'}</span>
                    </div>
                    <div className="pt-2 flex items-center justify-between border-t border-slate-800">
                      <span className="text-xs text-slate-300 font-semibold">
                        {item.availableQty} {item.unit || 'kg'}
                      </span>
                      <button
                        type="button"
                        onClick={onNavigateLogin}
                        className="text-xs font-bold text-emerald-300 hover:text-emerald-200"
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
        <section className="landing-reveal rounded-3xl bg-gradient-to-r from-emerald-950/90 via-slate-900 to-teal-950/90 border border-emerald-500/30 p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white">
              Ready to Trade Smarter Across Kenya?
            </h2>
            <p className="text-sm text-slate-300">
              Create your free Farmer, Buyer, or Transporter account in under 60 seconds and experience escrow-backed agribusiness.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={onNavigateRegister}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-extrabold text-slate-950 bg-emerald-400 hover:bg-emerald-300 transition"
            >
              Get Started Free
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onNavigateLogin}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 border border-slate-700 transition"
            >
              Sign In
            </button>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-slate-800/80 bg-slate-950/90 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div>© {new Date().getFullYear()} AgriShamba B2B Agricultural Platform • Kenya</div>
          <div className="flex items-center gap-4">
            <button type="button" onClick={onNavigateLogin} className="hover:text-white transition">Sign In</button>
            <button type="button" onClick={onNavigateRegister} className="hover:text-white transition">Register</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
