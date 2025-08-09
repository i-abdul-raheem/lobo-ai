import React from 'react';

type FaceStatus = 'idle' | 'listening' | 'processing' | 'speaking';
type MouthShape = 'rest' | 'open' | 'wide' | 'narrow' | 'closed';

export function HoloFace({ status, subtitle, mouth = 'rest' }: { status: FaceStatus; subtitle?: string; mouth?: MouthShape }) {
  const isListening = status === 'listening';
  const isProcessing = status === 'processing';
  const isSpeaking = status === 'speaking';

  function mouthPath(shape: MouthShape): string {
    switch (shape) {
      case 'open':
        return 'M68 128 q32 20 64 0';
      case 'wide':
        return 'M60 128 q40 12 80 0';
      case 'narrow':
        return 'M75 129 q25 6 50 0';
      case 'closed':
        return 'M80 129 q20 0 40 0';
      case 'rest':
      default:
        return 'M70 129 q30 10 60 0';
    }
  }

  return (
    <div className={`holo-container status-${status}`}>
      <div className={`holo-glow ${isListening ? 'pulse' : ''} ${isSpeaking ? 'talk' : ''}`}></div>
      {/* Scanline overlay */}
      <div className="scanlines" aria-hidden />
      {/* Processing sweep overlay */}
      {isProcessing && <div className="sweep" aria-hidden />}
      <svg className="holo-face" viewBox="0 0 200 200" role="img" aria-label="Assistant face">
        <defs>
          <filter id="glow">
            <feGaussianBlur stdDeviation="2.5" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* Head outline */}
        <path
          d="M100 20c-38 0-68 26-68 64 0 30 18 49 40 61 3 2 6 7 6 11v6c0 6 5 10 11 10h22c6 0 11-4 11-10v-6c0-4 3-9 6-11 22-12 40-31 40-61 0-38-30-64-68-64z"
          className={`neon-stroke ${isSpeaking ? 'dash' : ''}`}
        />
        {/* Eyes */}
        <circle cx="70" cy="90" r="7" className="neon-fill" />
        <circle cx="130" cy="90" r="7" className="neon-fill" />
        {/* Eyebrows */}
        <path d="M58 78 q12-8 24 0" className="neon-stroke thin" />
        <path d="M118 78 q12-8 24 0" className="neon-stroke thin" />
        {/* Nose hint */}
        <path d="M100 100 q-3 6 0 12" className="neon-stroke thin" />
        {/* Mouth (lip-sync) */}
        <path d={mouthPath(mouth)} className="neon-stroke" />
        {/* Processing dots under mouth */}
        {isProcessing && (
          <g className="processing-dots">
            <circle cx="92" cy="142" r="2.2" className="neon-fill" />
            <circle cx="100" cy="142" r="2.2" className="neon-fill" />
            <circle cx="108" cy="142" r="2.2" className="neon-fill" />
          </g>
        )}
      </svg>
      {subtitle && <div className="subtitle">{subtitle}</div>}
    </div>
  );
}

export type { FaceStatus, MouthShape }; 