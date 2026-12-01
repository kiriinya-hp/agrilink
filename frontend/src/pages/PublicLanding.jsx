import React from 'react';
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
  UserPlus
} from 'lucide-react';
import AuthAnimatedBackground from '../components/AuthAnimatedBackground';

export default function PublicLanding({
  listings = [],
  onNavigateLogin,
  onNavigateRegister
}) {
  const previewListings = Array.isArray(listings) ? listings.slice(0, 4) : [];
  const totalCount = Array.isArray(listings) ? listings.length : 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 relative overflow-x-hidden font-['Plus_Jakarta_Sans',sans-serif]">
      <AuthAnimatedBackground />

      {/* Top Navigation */}
      <header className="relative z-20 border-b border-emerald-500/15 bg-slate-950/75 backdrop-blur-xl sticky top-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/25">
              <Sprout className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white">AgriShamba</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                B2B AgriTech
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-2.5" aria-label="Primary actions">
            <button
              type="button"
              onClick={onNavigateLogin}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-slate-200 hover:text-white bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 transition"
            >
              <LogIn className="w-4 h-4 text-emerald-400" />
              Sign In
            </button>
            <button
              type="button"
              onClick={onNavigateRegister}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 shadow-lg shadow-emerald-500/25 transition"
            >
              <UserPlus className="w-4 h-4" />
              Get Started
            </button>
          </nav>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-20 space-y-20">
        {/* Hero Section */}
        <section className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-emerald-300 text-xs font-bold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5" />
              Kenya&apos;s Verified Farm-to-Market Network
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.08]">
              Direct Agricultural Trade,{' '}
              <span className="bg-gradient-to-r from-emerald-300 via-teal-300 to-cyan-300 bg-clip-text text-transparent">
                Protected by M-Pesa Escrow
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              AgriShamba connects KYC-verified farmers, institutional buyers, Chama cooperatives,
              and live GPS-tracked transporters on one transparent platform—with AI market prices,
              weather intelligence, and guaranteed escrow payouts.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={onNavigateRegister}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-base font-extrabold text-slate-950 bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 shadow-xl shadow-emerald-500/25 transition"
              >
                Create Free Account
                <ArrowRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={onNavigateLogin}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl text-base font-bold text-white bg-slate-900/90 hover:bg-slate-800 border border-slate-700 transition"
              >
                Sign In to Dashboard
              </button>
            </div>

            {/* Trust / Stats Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-3.5">
                <div className="text-2xl font-extrabold text-emerald-400">{totalCount > 0 ? `${totalCount}+` : '25+'}</div>
                <div className="text-xs text-slate-400 mt-0.5">Verified Farm Listings</div>
              </div>
              <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-3.5">
                <div className="text-2xl font-extrabold text-cyan-400">100%</div>
                <div className="text-xs text-slate-400 mt-0.5">M-Pesa Escrow Safe</div>
              </div>
              <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-3.5">
                <div className="text-2xl font-extrabold text-amber-400">GPS</div>
                <div className="text-xs text-slate-400 mt-0.5">Live Fleet Tracking</div>
              </div>
              <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-3.5">
                <div className="text-2xl font-extrabold text-violet-400">AI</div>
                <div className="text-xs text-slate-400 mt-0.5">Kilimo &amp; Price Intel</div>
              </div>
            </div>
          </div>

          {/* Right Highlight Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-slate-900/85 backdrop-blur-xl border border-emerald-500/25 p-6 shadow-2xl shadow-emerald-950/50 space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Built For Every Stakeholder
                </span>
                <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 font-semibold">
                  Web + Android App
                </span>
              </div>

              <div className="space-y-3.5">
                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
                    <Sprout className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">For Farmers &amp; Cooperatives</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      List harvests with Produce Passports, bid on buyer demands, and receive instant M-Pesa escrow payouts.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <div className="p-2.5 rounded-xl bg-sky-500/15 text-sky-400 shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">For Buyers &amp; Chama Pools</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Source Grade-A produce directly, pool bulk orders with Chamas, and negotiate with AI market benchmarks.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800">
                  <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">For Fleet &amp; Transporters</h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Accept verified haulage jobs, stream live route GPS, and confirm delivery with digital verification codes.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section aria-labelledby="how-it-works-title" className="space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">How AgriShamba Works</div>
            <h2 id="how-it-works-title" className="text-2xl sm:text-3xl font-extrabold text-white">
              From Harvest to Delivery in 3 Trusted Steps
            </h2>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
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

        {/* Live Marketplace Preview */}
        {previewListings.length > 0 && (
          <section aria-labelledby="live-preview-title" className="space-y-6">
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
