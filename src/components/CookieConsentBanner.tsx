import React from 'react';
import { Cookie, ShieldCheck } from 'lucide-react';
import { LegalPageId } from '../utils/seo';

interface CookieConsentBannerProps {
  visible: boolean;
  onAcceptAll: () => void;
  onEssentialOnly: () => void;
  onOpenCookiePolicy: (page: LegalPageId) => void;
}

export const CookieConsentBanner: React.FC<CookieConsentBannerProps> = ({
  visible,
  onAcceptAll,
  onEssentialOnly,
  onOpenCookiePolicy,
}) => {
  if (!visible) return null;

  return (
    <aside
      aria-label="Cookie and Privacy Consent"
      className="fixed bottom-18 sm:bottom-4 left-4 z-40 max-w-[370px] w-[calc(100vw-2rem)] bg-[#34205F]/95 backdrop-blur-md text-white rounded-[24px] px-4 py-3.5 shadow-[0_18px_40px_rgba(12,6,30,0.7)] border border-[#A06AFF]/45"
    >
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-[#8750ED] flex items-center justify-center shrink-0 mt-0.5">
          <Cookie className="w-4 h-4 text-white" />
        </div>
        <div className="space-y-2 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-display font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span>Your Privacy &amp; Cookies</span>
          </div>
          <p className="text-[11px] text-[#F0E6FF] leading-snug">
            Essential storage saves local drafts &amp; login. Optional analytics activates only if accepted.{' '}
            <a
              href="/cookies"
              onClick={(e) => {
                e.preventDefault();
                onOpenCookiePolicy('cookies');
              }}
              className="underline text-[#DCC9FF] hover:text-white"
            >
              Cookie Policy
            </a>
            .
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAcceptAll}
              className="px-3.5 py-1.5 rounded-full bg-white text-[#34205F] font-semibold text-[11px] hover:bg-[#F0E6FF] transition-colors cursor-pointer"
            >
              Accept Analytics
            </button>
            <button
              type="button"
              onClick={onEssentialOnly}
              className="px-3.5 py-1.5 rounded-full bg-[#49366F] hover:bg-[#8750ED] text-[#F0E6FF] font-semibold text-[11px] transition-colors cursor-pointer"
            >
              Essential Only
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
