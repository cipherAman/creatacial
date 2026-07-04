"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { 
  ZapIcon, 
  ChartIcon, 
  SparklesIcon, 
  CalendarIcon, 
  UsersIcon, 
  LinkIcon, 
  TwitterIcon, 
  InstagramIcon, 
  YoutubeIcon, 
  LinkedInIcon, 
  FacebookIcon,
  TrendingUpIcon
} from "@/components/icons";

const features = [
  { 
    icon: <ChartIcon size={24} />, 
    title: "Unified Analytics", 
    desc: "All your metrics from every platform in one powerful dashboard with real-time insights.",
    color: "from-indigo-500/20 to-violet-500/20",
    iconColor: "text-indigo-400"
  },
  { 
    icon: <SparklesIcon size={24} />, 
    title: "AI Content Engine", 
    desc: "Generate captions, hashtags, and strategies powered by GPT-4 and Gemini intelligence.",
    color: "from-fuchsia-500/20 to-pink-500/20",
    iconColor: "text-fuchsia-400"
  },
  { 
    icon: <CalendarIcon size={24} />, 
    title: "Smart Scheduler", 
    desc: "Visual content calendar with AI-optimized posting times for maximum engagement.",
    color: "from-cyan-500/20 to-blue-500/20",
    iconColor: "text-cyan-400"
  },
  { 
    icon: <ZapIcon size={24} />, 
    title: "Multi-Platform Publish", 
    desc: "Compose once, publish everywhere. Tailored for each platform automatically.",
    color: "from-amber-500/20 to-orange-500/20",
    iconColor: "text-amber-400"
  },
  { 
    icon: <UsersIcon size={24} />, 
    title: "Team Collaboration", 
    desc: "Invite your team, assign roles, approval workflows, and shared workspaces.",
    color: "from-emerald-500/20 to-teal-500/20",
    iconColor: "text-emerald-400"
  },
  { 
    icon: <LinkIcon size={24} />, 
    title: "Link & Track", 
    desc: "Built-in URL shortener with click tracking and UTM parameter management.",
    color: "from-rose-500/20 to-red-500/20",
    iconColor: "text-rose-400"
  },
];

const platforms = [
  { icon: <TwitterIcon size={28} />, name: "X", color: "hover:text-white hover:border-white/20 hover:shadow-[0_0_20px_rgba(255,255,255,0.1)]" },
  { icon: <InstagramIcon size={28} />, name: "Instagram", color: "hover:text-[#E4405F] hover:border-[#E4405F]/20 hover:shadow-[0_0_20px_rgba(228,64,95,0.15)]" },
  { icon: <YoutubeIcon size={28} />, name: "YouTube", color: "hover:text-[#FF0000] hover:border-[#FF0000]/20 hover:shadow-[0_0_20px_rgba(255,0,0,0.15)]" },
  { icon: <LinkedInIcon size={28} />, name: "LinkedIn", color: "hover:text-[#0A66C2] hover:border-[#0A66C2]/20 hover:shadow-[0_0_20px_rgba(10,102,194,0.15)]" },
  { icon: <FacebookIcon size={28} />, name: "Facebook", color: "hover:text-[#1877F2] hover:border-[#1877F2]/20 hover:shadow-[0_0_20px_rgba(24,119,242,0.15)]" },
];

const stats = [
  { value: "10M+", label: "Posts Managed", change: "+12.4% MoM" },
  { value: "50K+", label: "Active Creators", change: "+8.9% MoM" },
  { value: "99.99%", label: "System Uptime", change: "Guaranteed" },
  { value: "4.9★", label: "User Rating", change: "2,000+ Reviews" },
];

export default function LandingPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [activeVideo, setActiveVideo] = useState(0);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tokenExists = !!localStorage.getItem("session_token");
      setTimeout(() => {
        setIsAuthenticated(tokenExists);
      }, 0);
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveVideo((prev) => (prev === 0 ? 1 : 0));
    }, 8000);
    return () => clearInterval(timer);
  }, [activeVideo]);

  return (
    <div className="min-h-screen text-zinc-100 bg-[#030303] selection:bg-indigo-500/30 selection:text-white relative overflow-x-hidden font-sans">
      
      {/* ─── Visual Backdrop System ─────────────────────────────────── */}
      <div 
        className="absolute inset-0 z-0 pointer-events-none opacity-40"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.04) 1px, transparent 0)`,
          backgroundSize: '28px 28px',
        }}
      />
      
      {/* Ambient Gradient Blobs */}
      <div className="absolute top-0 left-1/4 -translate-x-1/2 w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none z-0" />
      <div className="absolute top-1/3 right-1/4 translate-x-1/2 w-[500px] h-[500px] bg-fuchsia-600/5 rounded-full blur-[100px] pointer-events-none z-0" />
      <div className="absolute bottom-1/4 left-1/3 w-[600px] h-[600px] bg-cyan-600/5 rounded-full blur-[130px] pointer-events-none z-0" />

      {/* ─── Sticky Premium Navigation Bar ─────────────────────────── */}
      <header className="sticky top-0 z-50 w-full px-4 py-4 md:px-8">
        <div className="max-w-6xl mx-auto rounded-2xl border border-white/5 bg-zinc-950/60 backdrop-blur-xl px-6 py-3.5 shadow-2xl flex items-center justify-between transition-all duration-300">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-indigo-500/20 group-hover:scale-105 transition-all duration-300">
              <ZapIcon size={20} strokeWidth={2} className="text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent group-hover:text-white transition-colors">
              Creatacial
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8">
            <Link href="#features" className="text-sm font-medium text-zinc-400 hover:text-white transition-colors">
              Features
            </Link>
            <Link href="#stats" className="text-sm font-medium text-zinc-400 hover:text-white transition-colors">
              Analytics
            </Link>
            <Link href="#platforms" className="text-sm font-medium text-zinc-400 hover:text-white transition-colors">
              Platforms
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <Link href="/dashboard" className="px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-indigo-500 to-purple-600 text-white hover:shadow-lg hover:shadow-indigo-500/25 hover:-translate-y-0.5 transition-all duration-200">
                  Go to Dashboard
                </Link>
                <button
                  onClick={() => {
                    localStorage.removeItem("session_token");
                    document.cookie = "session_token=; path=/; max-age=0";
                    setIsAuthenticated(false);
                    window.location.reload();
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-white/5 bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white transition-all duration-200"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link href="/login" className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-400 hover:text-white transition-colors">
                  Sign In
                </Link>
                <Link href="/register" className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-white text-zinc-950 hover:bg-zinc-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-white/5 transition-all duration-200">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ─── Premium Cinematic Video Background Hero Section ─────────────────────────── */}
      <section className="relative w-full h-[calc(100vh-88px)] min-h-[650px] max-h-[950px] flex items-center justify-center overflow-hidden">
        
        {/* Background Video Elements Container */}
        <div className="absolute inset-0 w-full h-full z-0 pointer-events-none select-none">
          {/* Video 1: Creator Studio */}
          <div className={`absolute inset-0 w-full h-full transition-all duration-1000 ease-in-out ${
            activeVideo === 0 ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
          }`}>
            <video 
              src="/hero1.mp4" 
              autoPlay 
              loop 
              muted 
              playsInline 
              className="w-full h-full object-cover"
            />
          </div>

          {/* Video 2: AI Analytics */}
          <div className={`absolute inset-0 w-full h-full transition-all duration-1000 ease-in-out ${
            activeVideo === 1 ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none'
          }`}>
            <video 
              src="/hero2.mp4" 
              autoPlay 
              loop 
              muted 
              playsInline 
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Ambient Dark Vignette & Color Glow Overlays to ensure readability */}
        <div 
          className="absolute inset-0 z-10 pointer-events-none transition-all duration-1000"
          style={{
            background: activeVideo === 0
              ? 'radial-gradient(circle at center, rgba(3, 3, 3, 0.4) 0%, rgba(3, 3, 3, 0.7) 60%, #030303 95%)'
              : 'radial-gradient(circle at center, rgba(3, 3, 3, 0.45) 0%, rgba(3, 3, 3, 0.75) 60%, #030303 95%)',
          }}
        />

        {/* Dynamic Glow blobs matching active slide color */}
        <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] rounded-full blur-[120px] pointer-events-none z-10 transition-all duration-1000 ${
          activeVideo === 0 ? 'bg-indigo-500/10' : 'bg-pink-500/10'
        }`} />

        {/* Centered Content Overlay */}
        <div className="relative z-20 max-w-4xl w-full mx-auto px-6 text-center flex flex-col items-center select-none pointer-events-none">
          
          {/* Animated Accent Pill */}
          {/* <div className="animate-fade-in pointer-events-auto mb-6">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border border-indigo-500/25 bg-indigo-500/5 text-indigo-300 shadow-[0_0_15px_rgba(99,102,241,0.1)]">
              <SparklesIcon size={12} className="text-indigo-400" />
              Next-Gen Content Optimization
            </span>
          </div> */}

          {/* Premium Headline */}
          <h1 className="animate-fade-in-up text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white leading-[1.08] mb-6">
            <span className="hero-text-glow">Supercharge Your</span> <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-indigo-200 via-indigo-100 to-[#f6b1c8] bg-clip-text text-transparent drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
              Social Workflow
            </span>
          </h1>

          {/* Subheading */}
          <p className="animate-fade-in-up text-base sm:text-lg md:text-xl text-zinc-200 max-w-2xl mb-10 leading-relaxed font-normal hero-text-glow">
            An all-in-one workspace built for creators. Craft, schedule, cross-publish, 
            and analyze all metrics with our AI engine inside a beautiful dashboard.
          </p>

          {/* Action CTAs */}
          <div className="animate-fade-in-up flex flex-col sm:flex-row gap-4 items-center justify-center w-full pointer-events-auto">
            <Link 
              href="/register" 
              className="w-full sm:w-auto px-8 py-4 rounded-xl text-sm font-semibold bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white shadow-xl shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5 active:scale-95 transition-all duration-200 text-center"
            >
              Start Publishing Free
            </Link>
            <Link 
              href="#features" 
              className="w-full sm:w-auto px-8 py-4 rounded-xl text-sm font-semibold border border-white/10 bg-zinc-950/60 backdrop-blur-md text-zinc-300 hover:bg-zinc-900 hover:text-white transition-all duration-200 text-center"
            >
              Explore Features
            </Link>
          </div>
        </div>

        {/* Floating Controls at bottom center */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-40 flex gap-3 pointer-events-auto">
          <button 
            onClick={() => setActiveVideo(0)}
            className={`w-12 h-2.5 rounded-full border transition-all duration-300 relative overflow-hidden cursor-pointer backdrop-blur-md ${
              activeVideo === 0 
                ? 'bg-indigo-500/20 border-indigo-500/40 shadow-[0_0_15px_rgba(99,102,241,0.25)]' 
                : 'border-white/5 bg-zinc-950/40 hover:bg-zinc-900'
            }`}
            aria-label="Creator Studio Video"
          >
            {activeVideo === 0 && (
              <span className="absolute inset-0 bg-indigo-500 animate-[progress_8s_linear_infinite]" />
            )}
          </button>
          <button 
            onClick={() => setActiveVideo(1)}
            className={`w-12 h-2.5 rounded-full border transition-all duration-300 relative overflow-hidden cursor-pointer backdrop-blur-md ${
              activeVideo === 1 
                ? 'bg-pink-500/20 border-pink-500/40 shadow-[0_0_15px_rgba(236,72,153,0.25)]' 
                : 'border-white/5 bg-zinc-950/40 hover:bg-zinc-900'
            }`}
            aria-label="AI Analytics Video"
          >
            {activeVideo === 1 && (
              <span className="absolute inset-0 bg-pink-500 animate-[progress_8s_linear_infinite]" />
            )}
          </button>
        </div>
      </section>

      {/* ─── Social Proof / Supported Platforms ────────────────────── */}
      <section id="platforms" className="relative z-20 border-t border-b border-white/5 bg-zinc-950/30 backdrop-blur-sm py-16">
        <div className="max-w-6xl mx-auto px-6">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-zinc-500 mb-8">
            Supported Channels
          </p>
          
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            {platforms.map((p) => (
              <div 
                key={p.name} 
                className={`flex items-center gap-3 px-6 py-4 rounded-2xl border border-white/5 bg-zinc-900/40 backdrop-blur-md text-zinc-400 transition-all duration-300 cursor-pointer ${p.color}`}
              >
                {p.icon}
                <span className="text-sm font-semibold">{p.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── System Statistics Section ─────────────────────────────── */}
      <section id="stats" className="py-24 relative z-20 max-w-6xl mx-auto px-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((s, idx) => (
            <div 
              key={s.label}
              className="p-8 rounded-2xl border border-white/5 bg-zinc-900/20 backdrop-blur-sm flex flex-col justify-between hover:border-indigo-500/20 hover:shadow-2xl transition-all duration-300 group"
            >
              <div>
                <span className="text-xs font-medium text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full">
                  {s.change}
                </span>
                <h3 className="text-4xl md:text-5xl font-bold tracking-tight text-white mt-4 group-hover:scale-[1.02] transition-transform duration-300">
                  {s.value}
                </h3>
              </div>
              <p className="text-sm text-zinc-400 font-medium mt-2">
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Premium Features Grid ─────────────────────────────────── */}
      <section id="features" className="py-24 relative z-20 max-w-6xl mx-auto px-6">
        <div className="text-center max-w-3xl mx-auto mb-20">
          <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest bg-indigo-500/10 px-3 py-1 rounded-full">
            Capabilities
          </span>
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-white mt-6">
            Engineered for <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">Audience Growth</span>
          </h2>
          <p className="text-base sm:text-lg text-zinc-400 mt-4 leading-relaxed">
            Skip the guesswork. Our suite brings together advanced automation, analytics, and intelligence to optimize every post automatically.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <div 
              key={f.title} 
              className="p-8 rounded-2xl border border-white/5 bg-zinc-900/30 backdrop-blur-sm hover:border-indigo-500/20 hover:shadow-[0_0_30px_rgba(99,102,241,0.05)] hover:-translate-y-1 transition-all duration-300 group"
            >
              <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.color} flex items-center justify-center ${f.iconColor} border border-white/5 mb-6 group-hover:scale-110 transition-transform duration-300`}>
                {f.icon}
              </div>
              <h3 className="text-lg font-semibold text-white mb-2.5">
                {f.title}
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                {f.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Interactive call to action (CTA) ──────────────────────── */}
      <section className="py-20 relative z-20 max-w-6xl mx-auto px-6">
        <div className="relative rounded-3xl border border-white/5 bg-gradient-to-br from-zinc-900 to-zinc-950 p-8 md:p-16 text-center overflow-hidden shadow-2xl">
          {/* Accent Glow within card */}
          <div className="absolute -top-24 -left-24 w-80 h-80 bg-indigo-500/10 rounded-full blur-[80px] pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-purple-500/10 rounded-full blur-[80px] pointer-events-none" />
          
          <div className="relative z-10 max-w-xl mx-auto">
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-4">
              Scale Your Brand <br />
              <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">Without the Grind</span>
            </h2>
            
            <p className="text-sm sm:text-base text-zinc-400 mb-10 leading-relaxed">
              Unlock cross-platform publishing, real-time analytics, and collaborative workspaces today.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 items-center justify-center">
              <input 
                type="email" 
                placeholder="Enter your email address" 
                className="w-full sm:w-auto flex-1 px-5 py-3.5 rounded-xl border border-white/5 bg-zinc-900/80 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
              />
              <Link 
                href="/register" 
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-semibold bg-white text-zinc-950 hover:bg-zinc-200 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
              >
                Join Free Trial
              </Link>
            </div>
            
            <p className="text-xs text-zinc-500 mt-4">
              No credit card required. Cancel anytime.
            </p>
          </div>
        </div>
      </section>

      {/* ─── Footer ────────────────────────────────────────────────── */}
      <footer className="relative z-20 border-t border-white/5 bg-[#030303] pt-16 pb-8">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8 mb-12">
          
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="flex items-center gap-2 mb-4 group">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg">
                <ZapIcon size={16} className="text-white" />
              </div>
              <span className="text-base font-bold tracking-tight text-white">
                Creatacial
              </span>
            </Link>
            <p className="text-xs text-zinc-500 leading-relaxed max-w-[200px]">
              The premium command center for creators who mean business. Optimize, schedule, and grow.
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">
              Product
            </h4>
            <ul className="space-y-2 text-xs text-zinc-500">
              <li><Link href="#features" className="hover:text-zinc-300 transition-colors">Features</Link></li>
              <li><Link href="#stats" className="hover:text-zinc-300 transition-colors">Analytics</Link></li>
              <li><Link href="#platforms" className="hover:text-zinc-300 transition-colors">Integrations</Link></li>
              <li><Link href="/login" className="hover:text-zinc-300 transition-colors">Pricing</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">
              Company
            </h4>
            <ul className="space-y-2 text-xs text-zinc-500">
              <li><span className="hover:text-zinc-300 transition-colors cursor-pointer">About Us</span></li>
              <li><span className="hover:text-zinc-300 transition-colors cursor-pointer">Careers</span></li>
              <li><span className="hover:text-zinc-300 transition-colors cursor-pointer">Security</span></li>
              <li><span className="hover:text-zinc-300 transition-colors cursor-pointer">Privacy Policy</span></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-4">
              Connect
            </h4>
            <div className="flex gap-3 mb-4">
              <Link href="#" className="w-7 h-7 rounded-lg border border-white/5 bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white hover:border-white/10 transition-all"><TwitterIcon size={14} /></Link>
              <Link href="#" className="w-7 h-7 rounded-lg border border-white/5 bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white hover:border-white/10 transition-all"><InstagramIcon size={14} /></Link>
              <Link href="#" className="w-7 h-7 rounded-lg border border-white/5 bg-zinc-900 flex items-center justify-center text-zinc-400 hover:text-white hover:border-white/10 transition-all"><LinkedInIcon size={14} /></Link>
            </div>
            <p className="text-xs text-zinc-500">
              Support: help@creatacial.com
            </p>
          </div>
          
        </div>

        <div className="max-w-6xl mx-auto px-6 pt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-zinc-600">
            © {new Date().getFullYear()} Creatacial. All rights reserved.
          </p>
          <p className="text-xs text-zinc-600 flex items-center gap-1.5">
            Designed with <span className="text-indigo-400">♥</span> for the open web.
          </p>
        </div>
      </footer>
      
    </div>
  );
}
