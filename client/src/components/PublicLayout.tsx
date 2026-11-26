import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, ArrowUpRight, Layers } from 'lucide-react';
import { useAuth } from '../lib/auth';

const NAV_LINKS = [
  { to: '/solutions', label: 'Solutions' },
  { to: '/qr-tools', label: 'QR Business Tools' },
  { to: '/mini-website-builder', label: 'Website Builder' },
  { to: '/reseller-program', label: 'White-Label Program' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/how-it-works', label: 'How It Works' },
];

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, platform } = useAuth();
  const location = useLocation();

  const dashboardRoute =
    user?.role === 'super_admin' ? '/admin' : user?.role === 'end_client' ? '/client' : user ? '/reseller' : '/login';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#111315]">
      {platform.announcement && (
        <div className="bg-[#0E1113] text-[#FAF9F6] text-xs py-2 px-4 text-center border-b border-[#23282E]">
          <span className="font-mono uppercase tracking-wider text-[#6EE7B7] mr-2">Notice</span>
          {platform.announcement}
        </div>
      )}

      <header className="sticky top-0 z-40 bg-[#FAF9F6]/92 backdrop-blur-md border-b border-[#E5E1D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-8 h-8 rounded-lg bg-[#0F4C3A] text-white flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </span>
            <div className="leading-tight">
              <span className="font-bold text-sm tracking-tight text-[#111315] block">AR WEBSITE CREATORS</span>
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#525866] block">White-Label SaaS</span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6">
            {NAV_LINKS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`text-sm font-medium transition-colors ${
                    active ? 'text-[#0F4C3A] font-semibold' : 'text-[#525866] hover:text-[#111315]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-3">
            {user ? (
              <Link
                to={dashboardRoute}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B3B2D] transition-colors"
              >
                Open Workspace <ArrowUpRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="text-sm font-medium text-[#111315] hover:text-[#0F4C3A] px-3 py-2">
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0B3B2D] transition-colors"
                >
                  Become a Partner <ArrowUpRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg border border-[#E5E1D8] bg-white text-[#111315]"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E5E1D8] bg-white px-4 py-4 space-y-2">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-medium text-[#111315] border-b border-[#F2EFE9]"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-2 flex flex-col gap-2">
              <Link to="/about" onClick={() => setMobileOpen(false)} className="text-sm text-[#525866] py-1">About Us</Link>
              <Link to="/faq" onClick={() => setMobileOpen(false)} className="text-sm text-[#525866] py-1">FAQ</Link>
              <Link to="/contact" onClick={() => setMobileOpen(false)} className="text-sm text-[#525866] py-1">Contact</Link>
              <Link
                to={user ? dashboardRoute : '/login'}
                onClick={() => setMobileOpen(false)}
                className="w-full text-center rounded-lg border border-[#E5E1D8] py-2.5 text-sm font-semibold"
              >
                {user ? 'Open Dashboard' : 'Sign In'}
              </Link>
              {!user && (
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="w-full text-center rounded-lg bg-[#0F4C3A] text-white py-2.5 text-sm font-semibold"
                >
                  Become a Reseller Partner
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#0E1113] text-[#FAF9F6] border-t border-[#23282E]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            <div>
              <div className="flex items-center gap-2.5 mb-4">
                <span className="w-8 h-8 rounded-lg bg-[#0F4C3A] text-white flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </span>
                <span className="font-bold text-sm tracking-tight">AR WEBSITE CREATORS</span>
              </div>
              <p className="text-sm text-[#9CA3AF] leading-relaxed">
                White-label B2B SaaS infrastructure enabling agencies and digital consultants to deploy client mini-websites and 25 dynamic QR business tools under their own brand.
              </p>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-widest text-[#9CA3AF] mb-4">Platform</h3>
              <ul className="space-y-2.5 text-sm text-[#D1D5DB]">
                <li><Link to="/solutions" className="hover:text-white">25 Business Solutions</Link></li>
                <li><Link to="/qr-tools" className="hover:text-white">QR Business Tools</Link></li>
                <li><Link to="/mini-website-builder" className="hover:text-white">Mini Website Builder</Link></li>
                <li><Link to="/reseller-program" className="hover:text-white">White-Label Program</Link></li>
                <li><Link to="/pricing" className="hover:text-white">Partner Packages</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-widest text-[#9CA3AF] mb-4">Company &amp; Support</h3>
              <ul className="space-y-2.5 text-sm text-[#D1D5DB]">
                <li><Link to="/about" className="hover:text-white">About Us</Link></li>
                <li><Link to="/how-it-works" className="hover:text-white">How It Works</Link></li>
                <li><Link to="/faq" className="hover:text-white">FAQ</Link></li>
                <li><Link to="/contact" className="hover:text-white">Contact Desk</Link></li>
                <li><Link to="/r/apex-digital" className="hover:text-emerald-300">Live White-Label Demo</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-mono uppercase tracking-widest text-[#9CA3AF] mb-4">Compliance &amp; Legal</h3>
              <ul className="space-y-2.5 text-sm text-[#D1D5DB]">
                <li><Link to="/legal/terms" className="hover:text-white">Terms &amp; Conditions</Link></li>
                <li><Link to="/legal/privacy" className="hover:text-white">Privacy Policy</Link></li>
                <li><Link to="/legal/refund" className="hover:text-white">Refund Policy</Link></li>
                <li><Link to="/legal/billing" className="hover:text-white">Billing &amp; Payment Policy</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-8 border-t border-[#23282E] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#9CA3AF]">
            <p>© {new Date().getFullYear()} AR Website Creators. All rights reserved. Transparent annual licensing &amp; verified payment compliance.</p>
            <p className="font-mono">arwebsitecreators.com</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
