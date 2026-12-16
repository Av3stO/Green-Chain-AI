"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Leaf } from "lucide-react";

/**
 * Module-level flag: resets on fresh page load or browser refresh,
 * but stays true during Next.js client-side navigation between internal routes.
 */
let hasPlayedThisLoad = false;

const PHRASES = [
  {
    lang: "hi",
    text: "हरित भविष्य, भरोसेमंद बदलाव।",
    className: "font-semibold tracking-normal",
  },
  {
    lang: "en-IN",
    text: "Harit Soch. Verified Impact.",
    className: "font-semibold tracking-tight text-[#A8D8B9]",
  },
  {
    lang: "en",
    text: "Measure. Improve. Verify. Grow.",
    className: "font-bold tracking-tight text-[#E1F5A9]",
  },
] as const;

export function CinematicIntro() {
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [phraseIdx, setPhraseIdx] = useState<number>(-1);

  useEffect(() => {
    if (hasPlayedThisLoad) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      hasPlayedThisLoad = true;
      return;
    }

    hasPlayedThisLoad = true;
    const t0 = setTimeout(() => setVisible(true), 0);
    const t1 = setTimeout(() => setPhraseIdx(0), 900);
    const t2 = setTimeout(() => setPhraseIdx(1), 2250);
    const t3 = setTimeout(() => setPhraseIdx(2), 3600);
    const tEnd = setTimeout(() => setVisible(false), 5000);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setVisible(false);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(tEnd);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  if (reduceMotion) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label="GreenChain AI Brand Introduction"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.02 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#08120C] via-[#0E2116] to-[#08120C] px-6 text-white select-none"
        >
          {/* Restrained ambient emerald glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[380px] w-[380px] rounded-full bg-[#4C8C4A]/25 blur-[96px]"
          />

          {/* Skip Intro */}
          <button
            type="button"
            onClick={() => setVisible(false)}
            className="absolute right-6 top-6 z-20 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-white/75 backdrop-blur-xs transition hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-[#E1F5A9]"
          >
            Skip Intro
          </button>

          {/* Scene 1: Brand Reveal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex flex-col items-center text-center"
          >
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#A8D8B9]/30 bg-[#14261A] shadow-[0_0_40px_rgba(76,140,74,0.45)]">
              <Leaf className="h-8 w-8 text-[#E1F5A9]" />
            </div>

            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              GreenChain <span className="text-[#A8D8B9]">AI</span>
            </h2>

            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mt-2.5 text-[11px] sm:text-xs font-bold uppercase tracking-[0.28em] text-[#A8D8B9]/85"
            >
              VERIFIABLE SME SUSTAINABILITY
            </motion.p>
          </motion.div>

          {/* Scene 2: Multilingual Brand Message */}
          <div className="relative z-10 mt-10 flex h-16 w-full max-w-2xl items-center justify-center text-center">
            <AnimatePresence mode="wait">
              {phraseIdx >= 0 && PHRASES[phraseIdx] && (
                <motion.p
                  key={PHRASES[phraseIdx].text}
                  lang={PHRASES[phraseIdx].lang}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    fontFamily:
                      '"Noto Sans Devanagari", "Nirmala UI", "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif',
                  }}
                  className={`text-xl sm:text-3xl ${PHRASES[phraseIdx].className}`}
                >
                  {PHRASES[phraseIdx].text}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default CinematicIntro;
