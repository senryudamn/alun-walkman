import React, { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';

interface BootSequenceProps {
  onDone: () => void;
}

export const BootSequence: React.FC<BootSequenceProps> = ({ onDone }) => {
  const { t } = useI18n();
  const [phase, setPhase] = useState<'loading' | 'clamping' | 'ready' | 'leaving'>('loading');
  const [counter, setCounter] = useState('0000');

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setCounter('0088');
      setPhase('ready');
      const doneTimer = window.setTimeout(onDone, 220);
      return () => window.clearTimeout(doneTimer);
    }

    const counterInterval = window.setInterval(() => {
      setCounter((prev) => {
        const next = Math.min(88, Number.parseInt(prev, 10) + 11);
        return String(next).padStart(4, '0');
      });
    }, 115);

    const t1 = window.setTimeout(() => setPhase('clamping'), 440);
    const t2 = window.setTimeout(() => setPhase('ready'), 1020);
    const t3 = window.setTimeout(() => setPhase('leaving'), 1460);
    const t4 = window.setTimeout(onDone, 1780);

    return () => {
      window.clearInterval(counterInterval);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [onDone]);

  return (
    <div
      className={`boot-overlay ${phase === 'leaving' ? 'is-leaving' : ''}`}
      role="status"
      aria-label={t.boot.ariaLabel}
    >
      <div className={`boot-card tps-boot-card phase-${phase}`}>
        <div className="boot-head-bar">
          <div className="boot-brand">
            <span className={`boot-led ${phase === 'ready' || phase === 'leaving' ? 'is-lit' : ''}`} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span className="boot-title">ALUN · TPS-L2 3D</span>
              <span className="boot-sub">{t.boot.subtitle}</span>
            </div>
          </div>
          <div className="boot-meter-group">
            <span className="boot-counter mono">{counter}</span>
          </div>
        </div>

        <div className={`boot-logo-stage phase-${phase}`}>
          <div className="boot-speaker-grill" aria-hidden="true" />
          <svg
            className="boot-crest-svg walkman-boot-svg"
            viewBox="0 0 512 512"
            width="216"
            height="216"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="bootTpsBlue" x1="84" y1="54" x2="314" y2="478" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#275592" />
                <stop offset="55%" stopColor="#1B3D6E" />
                <stop offset="100%" stopColor="#122849" />
              </linearGradient>
              <linearGradient id="bootTpsSilver" x1="314" y1="54" x2="416" y2="478" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#F2EFE9" />
                <stop offset="60%" stopColor="#DDD9CE" />
                <stop offset="100%" stopColor="#BFC4CE" />
              </linearGradient>
              <linearGradient id="bootCopperKey" x1="406" y1="152" x2="454" y2="236" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#EC8556" />
                <stop offset="100%" stopColor="#C85324" />
              </linearGradient>
              <clipPath id="bootDoorClip">
                <path d="M118 54 H314 V478 H118 Q84 478 84 444 V88 Q84 54 118 54 Z" />
              </clipPath>
            </defs>

            {/* Top Orange HOTLINE Button (clicks smoothly during clamping) */}
            <g className={`boot-key-hotline ${phase !== 'loading' ? 'is-pressed' : ''}`}>
              <rect x="122" y="22" width="78" height="36" rx="11" fill="url(#bootCopperKey)" stroke="#12161E" strokeWidth="6" />
            </g>
            <rect x="220" y="30" width="24" height="24" rx="5" fill="#D59A4B" stroke="#12161E" strokeWidth="5" />
            <rect x="256" y="30" width="24" height="24" rx="5" fill="#D59A4B" stroke="#12161E" strokeWidth="5" />

            {/* Right Protruding Mechanical Transport Keys */}
            <g className={`boot-key-play ${phase === 'ready' || phase === 'leaving' ? 'is-pressed' : ''}`}>
              <rect x="406" y="152" width="48" height="84" rx="13" fill="url(#bootCopperKey)" stroke="#12161E" strokeWidth="6" />
            </g>
            <rect x="406" y="250" width="38" height="60" rx="11" fill="#CFD5DF" stroke="#12161E" strokeWidth="6" />
            <rect x="406" y="324" width="38" height="60" rx="11" fill="#9FA7B5" stroke="#12161E" strokeWidth="6" />

            {/* Outer Chassis + Dual-Tone Body */}
            <rect x="78" y="48" width="344" height="436" rx="40" fill="#12161E" />
            <path d="M278 54 H382 Q416 54 416 88 V444 Q416 478 382 478 H278 Z" fill="url(#bootTpsSilver)" />
            <path d="M118 54 H314 V478 H118 Q84 478 84 444 V88 Q84 54 118 54 Z" fill="url(#bootTpsBlue)" />

            {/* TPS-L2 Diagonal Stripes */}
            <g clipPath="url(#bootDoorClip)">
              <polygon points="88,478 124,478 158,54 122,54" fill="#6F98D1" opacity="0.92" />
              <polygon points="104,478 118,478 152,54 138,54" fill="#D86A3B" opacity="0.95" />
              <polygon points="118,478 130,478 164,54 152,54" fill="#78C7B8" opacity="0.92" />
            </g>

            <line x1="314" y1="54" x2="314" y2="478" stroke="#12161E" strokeWidth="7" />

            {/* OPR Indicator LED */}
            <circle
              cx="284"
              cy="100"
              r="11"
              className={`boot-svg-opr ${phase === 'clamping' || phase === 'ready' || phase === 'leaving' ? 'is-on' : ''}`}
              stroke="#12161E"
              strokeWidth="4"
            />
            <circle cx="281" cy="97" r="3.2" fill="#FFF3EE" opacity="0.85" />

            {/* Recessed Vertical Cassette Window */}
            <rect x="142" y="122" width="132" height="252" rx="22" fill="#0D1016" stroke="#4D5B70" strokeWidth="6" />
            <rect x="164" y="144" width="88" height="208" rx="12" fill="#151922" />
            <path d="M180 188 L174 248 L180 308" stroke="#D86A3B" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M236 188 L242 248 L236 308" stroke="#D86A3B" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />

            {/* Twin Kinetic 6-Tooth Cassette Spools */}
            <g className="boot-crest-reel-left" style={{ transformOrigin: '208px 188px' }}>
              <circle cx="208" cy="188" r="33" fill="#1B202A" stroke="#F2EFE9" strokeWidth="9" />
              <circle cx="208" cy="188" r="18" fill="none" stroke="#6E788A" strokeWidth="4" strokeDasharray="5 6" />
              <circle cx="208" cy="188" r="10" fill="#D86A3B" />
            </g>
            <g className="boot-crest-reel-right" style={{ transformOrigin: '208px 308px' }}>
              <circle cx="208" cy="308" r="33" fill="#1B202A" stroke="#F2EFE9" strokeWidth="9" />
              <circle cx="208" cy="308" r="18" fill="none" stroke="#6E788A" strokeWidth="4" strokeDasharray="5 6" />
              <circle cx="208" cy="308" r="10" fill="#D86A3B" />
            </g>

            {/* Playback Direction Arrow & Copper Badge */}
            <path d="M208 402 L226 432 H190 Z" fill="#F2EFE9" />
            <rect x="172" y="444" width="72" height="8" rx="4" fill="#D86A3B" />

            {/* Control Shoulder Details */}
            <rect x="344" y="128" width="42" height="122" rx="16" fill="#212630" />
            <rect x="351" y="144" width="28" height="44" rx="9" fill="#D86A3B" />
            <circle cx="352" cy="306" r="5.5" fill="#5D6575" />
            <circle cx="374" cy="306" r="5.5" fill="#5D6575" />
            <circle cx="352" cy="330" r="5.5" fill="#5D6575" />
            <circle cx="374" cy="330" r="5.5" fill="#5D6575" />
            <circle cx="352" cy="354" r="5.5" fill="#5D6575" />
            <circle cx="374" cy="354" r="5.5" fill="#5D6575" />
            <rect x="344" y="394" width="42" height="24" rx="7" fill="#212630" />
          </svg>

          <div className="boot-crest-wordmark-row">
            <span className="boot-crest-wordmark">ALUN</span>
            <span className="boot-tape-label mono">{t.boot.tapeSpec}</span>
          </div>
        </div>

        <div className="boot-status-row">
          <span className="boot-step-text">
            {phase === 'loading' && t.boot.step1}
            {phase === 'clamping' && t.boot.step2}
            {(phase === 'ready' || phase === 'leaving') && t.boot.step3}
          </span>
          <button type="button" className="boot-skip-btn" onClick={onDone}>
            {t.boot.skip}
          </button>
        </div>
      </div>
    </div>
  );
};
