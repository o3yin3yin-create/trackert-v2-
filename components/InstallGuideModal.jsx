'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Apple,
  Check,
  Download,
  Globe,
  Monitor,
  PlusSquare,
  Share,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';

const EASE = [0.22, 1, 0.36, 1];

export default function InstallGuideModal({ isOpen, onClose }) {
  const [lang, setLang] = useState('en');
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem('daybase_guide_lang');
    if (saved === 'ar' || saved === 'en') {
      queueMicrotask(() => setLang(saved));
    }
    if (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator?.standalone) {
      queueMicrotask(() => setIsInstalled(true));
    }
    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handleDirectInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setIsInstalled(true);
    }
  };

  const handleLangChange = (next) => {
    setLang(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('daybase_guide_lang', next);
    }
  };

  const isAr = lang === 'ar';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          className="fixed inset-0 z-[100250] bg-black/90 backdrop-blur-xl overflow-y-auto antialiased text-white font-sans"
          dir={isAr ? 'rtl' : 'ltr'}
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="min-h-screen w-full max-w-4xl mx-auto px-5 sm:px-8 pt-[calc(env(safe-area-inset-top,0px)+1.5rem)] pb-[calc(env(safe-area-inset-bottom,0px)+3rem)] flex flex-col gap-8"
          >
            {/* Top Bar */}
            <header className="sticky top-0 z-20 -mx-5 sm:-mx-8 px-5 sm:px-8 py-4 bg-black/85 backdrop-blur-xl border-b border-white/[0.08] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/[0.07] border border-white/10 flex items-center justify-center text-white shrink-0">
                  <Globe size={16} strokeWidth={1.7} />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-semibold text-white leading-tight">
                    {isAr ? 'طريقة تثبيت bokra' : 'How to install bokra'}
                  </h2>
                  <p className="text-[11px] text-white/45 leading-tight mt-0.5">
                    {isAr ? 'تطبيق ويب مستقل (PWA) بدون تحميل ملفات' : 'Standalone Web App (PWA) · No downloads needed'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 bg-white/[0.05] border border-white/10 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => handleLangChange('en')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      lang === 'en' ? 'bg-white text-black' : 'text-white/45 hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLangChange('ar')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      lang === 'ar' ? 'bg-white text-black' : 'text-white/45 hover:text-white'
                    }`}
                  >
                    عربي
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="w-9 h-9 rounded-full bg-white/[0.07] hover:bg-white/15 border border-white/10 flex items-center justify-center text-white/75 hover:text-white transition-colors cursor-pointer"
                >
                  <X size={16} strokeWidth={2} />
                </button>
              </div>
            </header>

            {/* Intro & Direct One-Click PWA Install (if supported by browser) */}
            <div className="flex flex-col items-start gap-3">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#0d0d0f] border border-white/10 text-[11px] font-mono text-white/70">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                <span>{isAr ? 'تحديثات تلقائية فورية' : 'Instant automatic updates'}</span>
              </div>

              <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                {isAr ? 'ثبّت بكره على جهازك في 10 ثواني' : 'Install bokra on any device in 10 seconds'}
              </h3>

              <p className="text-xs sm:text-sm text-white/50 max-w-2xl leading-relaxed">
                {isAr
                  ? 'بكره يعمل كتطبيق مستقل بشاشة كاملة بدون شريط المتصفح، شغال أوفلاين، وبيتحدث تلقائياً من غير أي ملفات تثبيت خارجية.'
                  : 'bokra runs as a fullscreen standalone app across phone and desktop — offline cache, instant sync, and automatic updates without installer files.'}
              </p>

              {isInstalled ? (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.08] border border-white/15 text-xs font-medium text-white mt-1">
                  <Check size={14} strokeWidth={2.4} />
                  <span>{isAr ? 'التطبيق مثبّت بالفعل على هذا الجهاز' : 'Already installed on this device'}</span>
                </div>
              ) : deferredPrompt ? (
                <button
                  type="button"
                  onClick={handleDirectInstall}
                  className="mt-1 px-5 py-3 rounded-2xl bg-white hover:bg-white/90 text-black text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors active:scale-[0.98] cursor-pointer"
                >
                  <Download size={15} strokeWidth={2} />
                  <span>{isAr ? 'تثبيت الآن على هذا الجهاز' : 'Install now on this device'}</span>
                </button>
              ) : null}
            </div>

            {/* 1. iPhone & iPad (iOS) */}
            <div className="p-5 sm:p-6 rounded-3xl bg-[#0d0d0f] border border-white/10 flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-white shrink-0">
                    <Apple size={18} strokeWidth={1.7} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-semibold text-white">
                        {isAr ? 'آيفون وآيباد (iOS)' : 'iPhone & iPad (iOS)'}
                      </h4>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-white/[0.06] text-white/65">
                        Safari
                      </span>
                    </div>
                    <p className="text-xs text-white/45 mt-0.5">
                      {isAr ? 'شاشة كاملة + إشعارات الدفع من سفاري' : 'Fullscreen standalone app + push notifications via Safari'}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-white/35 hidden sm:inline">iOS 14+</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-2xl bg-black border border-white/[0.08] flex flex-col gap-2">
                  <span className="w-6 h-6 rounded-full bg-white/10 text-[11px] font-mono font-bold flex items-center justify-center text-white">
                    1
                  </span>
                  <div className="text-xs font-semibold text-white">
                    {isAr ? 'افتح الرابط في سفاري' : 'Open in Safari'}
                  </div>
                  <p className="text-[11px] text-white/45 leading-relaxed">
                    {isAr ? 'افتح بكره من متصفح Safari على الآيفون أو الآيباد.' : 'Open bokra inside Safari on your iPhone or iPad.'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-black border border-white/[0.08] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-white/10 text-[11px] font-mono font-bold flex items-center justify-center text-white">
                      2
                    </span>
                    <Share size={14} className="text-white/55" />
                  </div>
                  <div className="text-xs font-semibold text-white">
                    {isAr ? 'اضغط زر المشاركة' : 'Tap Share'}
                  </div>
                  <p className="text-[11px] text-white/45 leading-relaxed">
                    {isAr ? 'اضغط أيقونة المشاركة (المربع بسهم لفوق) في الشريط السفلي.' : 'Tap the Share icon (square with upward arrow) in the toolbar.'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-black border border-white/[0.08] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-white/10 text-[11px] font-mono font-bold flex items-center justify-center text-white">
                      3
                    </span>
                    <PlusSquare size={14} className="text-white/55" />
                  </div>
                  <div className="text-xs font-semibold text-white">
                    {isAr ? 'إضافة للشاشة الرئيسية' : 'Add to Home Screen'}
                  </div>
                  <p className="text-[11px] text-white/45 leading-relaxed">
                    {isAr ? 'اختر "Add to Home Screen" ثم اضغط Add.' : 'Choose "Add to Home Screen", then tap Add.'}
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Android, macOS, Windows, Linux Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Android */}
              <div className="p-5 rounded-3xl bg-[#0d0d0f] border border-white/10 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-white">
                    <Smartphone size={17} strokeWidth={1.7} />
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/60">
                    Chrome · Edge · Samsung
                  </span>
                </div>
                <div>
                  <h4 className="text-base font-semibold text-white">
                    {isAr ? 'أندرويد (Android)' : 'Android'}
                  </h4>
                  <p className="text-xs text-white/45 mt-1">
                    {isAr ? 'تثبيت مباشر من المتصفح بأيقونة مستقلة على الشاشة الرئيسية.' : 'Install straight from your browser as a standalone home-screen app.'}
                  </p>
                </div>
                <ol className="text-white/70 text-[11px] leading-relaxed list-decimal list-inside space-y-1.5 p-3.5 rounded-2xl bg-black border border-white/[0.08]">
                  <li>{isAr ? 'افتح بكره في Chrome أو Edge أو Samsung Internet.' : 'Open bokra in Chrome, Edge, or Samsung Internet.'}</li>
                  <li>{isAr ? 'اضغط قائمة الثلاث نقاط (⋮) في أعلى المتصفح.' : 'Tap the three-dots menu (⋮) in the top corner.'}</li>
                  <li>{isAr ? 'اختر "Install app" أو "إضافة إلى الشاشة الرئيسية".' : 'Tap "Install app" or "Add to Home screen" and confirm.'}</li>
                </ol>
              </div>

              {/* macOS */}
              <div className="p-5 rounded-3xl bg-[#0d0d0f] border border-white/10 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-white">
                    <Apple size={17} strokeWidth={1.7} />
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/60">
                    Safari · Chrome · Arc
                  </span>
                </div>
                <div>
                  <h4 className="text-base font-semibold text-white">
                    {isAr ? 'ماك (macOS)' : 'macOS'}
                  </h4>
                  <p className="text-xs text-white/45 mt-1">
                    {isAr ? 'نافذة مستقلة في الـ Dock و Launchpad.' : 'Runs in its own Dock & Launchpad window.'}
                  </p>
                </div>
                <ol className="text-white/70 text-[11px] leading-relaxed list-decimal list-inside space-y-1.5 p-3.5 rounded-2xl bg-black border border-white/[0.08]">
                  <li>{isAr ? 'في Safari: اختر File ← Add to Dock (أو Share ← Add to Dock).' : 'In Safari: click File > Add to Dock (or Share > Add to Dock).'}</li>
                  <li>{isAr ? 'في Chrome / Brave / Edge: اضغط أيقونة التثبيت في شريط العنوان.' : 'In Chrome / Brave / Edge: click the Install icon in the address bar.'}</li>
                  <li>{isAr ? 'اضغط Add ليظهر في الـ Dock فوراً.' : 'Click Add to pin bokra directly to your Dock.'}</li>
                </ol>
              </div>

              {/* Windows */}
              <div className="p-5 rounded-3xl bg-[#0d0d0f] border border-white/10 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-white">
                    <Monitor size={17} strokeWidth={1.7} />
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/60">
                    Edge · Chrome · Brave
                  </span>
                </div>
                <div>
                  <h4 className="text-base font-semibold text-white">
                    {isAr ? 'ويندوز (Windows)' : 'Windows'}
                  </h4>
                  <p className="text-xs text-white/45 mt-1">
                    {isAr ? 'يثبت كتطبيق ويندوز في Start Menu وشريط المهام.' : 'Installs cleanly to your Start Menu and Taskbar.'}
                  </p>
                </div>
                <ol className="text-white/70 text-[11px] leading-relaxed list-decimal list-inside space-y-1.5 p-3.5 rounded-2xl bg-black border border-white/[0.08]">
                  <li>{isAr ? 'افتح بكره في Microsoft Edge أو Google Chrome.' : 'Open bokra in Microsoft Edge or Google Chrome.'}</li>
                  <li>{isAr ? 'اضغط أيقونة التثبيت في يمين شريط العنوان أو القائمة (⋮ / ⋯) ← Apps ← Install.' : 'Click the Install icon in the address bar, or menu (⋮ / ⋯) > Apps > Install.'}</li>
                  <li>{isAr ? 'اختر Pin to Taskbar للوصول السريع.' : 'Confirm Install and optionally pin it to your Taskbar.'}</li>
                </ol>
              </div>

              {/* Linux */}
              <div className="p-5 rounded-3xl bg-[#0d0d0f] border border-white/10 flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="w-10 h-10 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center text-white">
                    <Terminal size={17} strokeWidth={1.7} />
                  </div>
                  <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/60">
                    Chrome · Chromium · Brave
                  </span>
                </div>
                <div>
                  <h4 className="text-base font-semibold text-white">
                    {isAr ? 'لينكس (Linux)' : 'Linux'}
                  </h4>
                  <p className="text-xs text-white/45 mt-1">
                    {isAr ? 'تطبيق سطح مكتب مستقل على كل التوزيعات.' : 'Standalone desktop app across Ubuntu, Fedora, Debian & Arch.'}
                  </p>
                </div>
                <ol className="text-white/70 text-[11px] leading-relaxed list-decimal list-inside space-y-1.5 p-3.5 rounded-2xl bg-black border border-white/[0.08]">
                  <li>{isAr ? 'افتح بكره في Chrome أو Chromium أو Brave أو Edge.' : 'Open bokra in Chrome, Chromium, Brave, or Edge.'}</li>
                  <li>{isAr ? 'اضغط أيقونة التثبيت في شريط العنوان أو القائمة (⋮) ← Install bokra.' : 'Click the Install icon in the address bar, or menu (⋮) > Install bokra.'}</li>
                  <li>{isAr ? 'هيظهر كأيقونة تطبيق في قائمة برامج النظام.' : 'bokra appears directly in your application launcher.'}</li>
                </ol>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
