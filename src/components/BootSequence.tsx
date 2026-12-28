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
            className="boot-crest-svg"
            viewBox="0 0 320 220"
            width="280"
            height="192"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="bootChassis" x1="32" y1="16" x2="288" y2="204" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#2A303C" />
                <stop offset="55%" stopColor="#1A1E25" />
                <stop offset="100%" stopColor="#111318" />
              </linearGradient>
              <linearGradient id="bootCopper" x1="72" y1="100" x2="248" y2="132" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#EE8D60" />
                <stop offset="50%" stopColor="#D86A3B" />
                <stop offset="100%" stopColor="#B84C22" />
              </linearGradient>
            </defs>

            {/* Walkman Chassis Card */}
            <rect
              x="54"
              y="14"
              width="212"
              height="192"
              rx="38"
              fill="url(#bootChassis)"
              stroke="#484F5D"
              strokeWidth="3"
            />
            <rect
              x="64"
              y="24"
              width="192"
              height="172"
              rx="30"
              fill="none"
              stroke="#313640"
              strokeWidth="1.5"
            />

            {/* OPR Indicator LED */}
            <circle
              cx="236"
              cy="44"
              r="5.5"
              className={`boot-svg-opr ${phase === 'clamping' || phase === 'ready' || phase === 'leaving' ? 'is-on' : ''}`}
            />

            {/* Recessed Cassette Well */}
            <rect
              x="80"
              y="52"
              width="160"
              height="114"
              rx="18"
              fill="#0E1014"
              stroke="#343A46"
              strokeWidth="2.5"
            />

            {/* Tape Path Reference Guide */}
            <line x1="94" y1="138" x2="226" y2="138" stroke="#252A33" strokeWidth="2.5" strokeLinecap="round" />

            {/* Animated Ivory Structural "A" Frame */}
            <path
              d="M118 138 L153 74 Q160 63 167 74 L202 138"
              className="boot-crest-frame"
              stroke="#F2EFE9"
              strokeWidth="11"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Animated Copper Acoustic Tape Ribbon Crossbar */}
            <path
              d="M95 110 H129 C143 110 148 93 160 93 C172 93 177 110 191 110 H225"
              className="boot-crest-ribbon"
              stroke="url(#bootCopper)"
              strokeWidth="7.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Twin Kinetic 6-Tooth Cassette Hub Sprockets */}
            <g className="boot-crest-reel-left" style={{ transformOrigin: '118px 138px' }}>
              <circle cx="118" cy="138" r="15.5" fill="#181B20" stroke="#F2EFE9" strokeWidth="4" />
              <circle
                cx="118"
                cy="138"
                r="8.2"
                fill="none"
                stroke="#646D7E"
                strokeWidth="2"
                strokeDasharray="2.5 3.5"
              />
              <circle cx="118" cy="138" r="4.5" fill="#D86A3B" />
            </g>
            <g className="boot-crest-reel-right" style={{ transformOrigin: '202px 138px' }}>
              <circle cx="202" cy="138" r="15.5" fill="#181B20" stroke="#F2EFE9" strokeWidth="4" />
              <circle
                cx="202"
                cy="138"
                r="8.2"
                fill="none"
                stroke="#646D7E"
                strokeWidth="2"
                strokeDasharray="2.5 3.5"
              />
              <circle cx="202" cy="138" r="4.5" fill="#D86A3B" />
            </g>

            {/* Bottom Tape Guide Rail */}
            <rect x="134" y="179" width="52" height="4" rx="2" fill="#484F5D" />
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
