import React from 'react';
import { Capacitor } from '@capacitor/core';
import { ChevronDown, Globe } from 'lucide-react';
import { Language } from '../types';

interface WelcomeScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onStart: () => void;
  onSignIn: () => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  language,
  onChangeLanguage,
  onStart,
  onSignIn,
}) => {
  const isTr = language === 'tr';

  const isNative = Capacitor.isNativePlatform();
  return (
    <div
      className={
        isNative
          ? 'min-h-screen w-full bg-white dark:bg-[#0D0F12]'
          : 'min-h-screen w-full bg-neutral-100 dark:bg-neutral-950 flex items-center justify-center sm:p-4'
      }
    >
      <div
        className={
          isNative
            ? 'w-full min-h-screen bg-white dark:bg-[#0D0F12] text-neutral-900 dark:text-neutral-50 flex flex-col justify-between px-6 overflow-hidden'
            : 'w-full max-w-[430px] min-h-screen sm:min-h-[844px] sm:rounded-[40px] bg-white dark:bg-[#0D0F12] text-neutral-900 dark:text-neutral-50 shadow-2xl sm:border border-neutral-200 dark:border-neutral-800 flex flex-col justify-between px-6 overflow-hidden'
        }
        style={{
          paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))',
          paddingBottom: 'calc(2rem + env(safe-area-inset-bottom, 0px))',
        }}
      >
        {/* Top Right Language Selector Pill */}
        <div className="flex justify-end">
          <div className="relative inline-flex items-center">
            <Globe className="w-4 h-4 text-neutral-700 dark:text-neutral-200 absolute left-3 pointer-events-none" />
            <select
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as Language)}
              aria-label="Dil"
              className="appearance-none pl-9 pr-8 py-2 rounded-full bg-neutral-100 dark:bg-neutral-800 text-xs font-bold text-neutral-800 dark:text-neutral-100 cursor-pointer focus:outline-none"
            >
              <option value="tr">Türkçe</option>
              <option value="en">English</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-neutral-500 absolute right-2.5 pointer-events-none" />
          </div>
        </div>

        {/* Center Phone Mockup with AI Meal Scanner */}
        <div className="flex-1 flex flex-col items-center justify-center my-4">
          <div className="w-full max-w-[285px] rounded-[26px] bg-[#0B0C0E] p-3.5 pb-0 shadow-2xl border border-neutral-800/80 overflow-hidden relative">
            {/* Subtle top instruction */}
            <div className="text-center text-[10px] font-medium text-white/60 tracking-wide mb-2">
              {isTr ? 'Yemeği çerçeveye sığdır' : 'Fit the meal inside the frame'}
            </div>

            {/* Food Camera Viewport */}
            <div className="relative aspect-[4/4.35] w-full rounded-[22px] overflow-hidden bg-neutral-900">
              <img
                src="/hero-meal.jpg"
                alt={isTr ? 'Sağlıklı tabak analizi' : 'Healthy meal scan'}
                className="w-full h-full object-cover"
              />

              {/* Dark edge vignette */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/35" />

              {/* Top AI Pill */}
              <div className="absolute top-2.5 inset-x-0 flex justify-center z-20">
                <div className="px-4 py-1.5 rounded-full bg-white/95 text-neutral-900 text-xs font-extrabold shadow-md">
                  {isTr ? 'Yapay zekâ tanısın' : 'Let AI recognize it'}
                </div>
              </div>

              {/* Viewfinder 4 White Corners */}
              <div className="pointer-events-none absolute inset-2.5 z-10">
                <span className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-white/90 rounded-tl-2xl" />
                <span className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-white/90 rounded-tr-2xl" />
                <span className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-white/90 rounded-bl-2xl" />
                <span className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-white/90 rounded-br-2xl" />
              </div>

              {/* Floating AI Tag: Rice */}
              <div className="absolute top-[25%] left-3 z-20 px-2.5 py-1 rounded-full bg-white/95 text-neutral-900 text-[11px] font-bold shadow-md flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{isTr ? 'Pirinç' : 'Rice'}</span>
              </div>

              {/* Floating AI Tag: Potatoes */}
              <div className="absolute top-[28%] right-3 z-20 px-2.5 py-1 rounded-full bg-white/95 text-neutral-900 text-[11px] font-bold shadow-md flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{isTr ? 'Patates' : 'Potatoes'}</span>
              </div>

              {/* Floating AI Tag: Grilled Chicken */}
              <div className="absolute bottom-[24%] left-3.5 z-20 px-2.5 py-1 rounded-full bg-white/95 text-neutral-900 text-[11px] font-bold shadow-md flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>{isTr ? 'Izgara Tavuk' : 'Grilled Chicken'}</span>
              </div>

              {/* Animated Green AI Scan Laser Beam */}
              <div className="pointer-events-none absolute inset-x-2 z-10 animate-scan-sweep">
                <div className="h-[3px] w-full rounded-full bg-emerald-400 shadow-[0_0_16px_4px_rgba(52,211,153,0.85)]" />
                <div className="h-7 w-full -mt-7 bg-gradient-to-t from-emerald-400/35 to-transparent" />
              </div>
            </div>

            {/* Subtle Peeking Camera Shutter Ring */}
            <div className="h-5 flex items-end justify-center overflow-hidden">
              <div className="w-10 h-10 rounded-full border-2 border-white/80 bg-white/15 translate-y-6" />
            </div>
          </div>

          {/* Headline & Subtitle */}
          <h1 className="text-[28px] font-extrabold text-center leading-tight tracking-tight mt-7 mb-2.5 px-2">
            {isTr ? (
              <>
                Hayalindeki Kiloya
                <br />
                Kolayca Ulaş!
              </>
            ) : (
              <>
                Reach Your Dream
                <br />
                Weight Easily!
              </>
            )}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center leading-relaxed max-w-[300px]">
            {isTr
              ? 'Yemeğinin fotoğrafını çek, kalori ve makroları saniyeler içinde öğren.'
              : 'Snap a photo of your meal and learn its calories and macros in seconds.'}
          </p>

          {/* Segmented Onboarding Bar (Step 1 active) */}
          <div className="w-full flex items-center gap-1.5 mt-6 mb-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className={`h-[3px] flex-1 rounded-full ${
                  idx === 0
                    ? 'bg-neutral-900 dark:bg-white'
                    : 'bg-neutral-200 dark:bg-neutral-800'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Bottom CTA & Sign-in Link */}
        <div className="space-y-4">
          <button
            type="button"
            onClick={onStart}
            className="w-full py-4 rounded-2xl bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 font-bold text-base shadow-lg hover:opacity-95 active:scale-[0.99] transition"
          >
            {isTr ? 'Başlayalım' : "Let's Start"}
          </button>

          <button
            type="button"
            onClick={onSignIn}
            className="w-full text-center text-sm font-medium text-neutral-500 dark:text-neutral-400 underline underline-offset-4 hover:text-neutral-900 dark:hover:text-white transition"
          >
            {isTr ? 'Üyeliğin var mı? Giriş yap' : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
};
