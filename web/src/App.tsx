import { useEffect, useRef, useState } from 'react';
import './holo.css';
import { get, post, API_BASE_URL } from './lib/api';
import { getSocket } from './lib/sockets';
import { HoloFace } from './components/HoloFace';
import { SketchfabFace } from './components/SketchfabFace';
import type { FaceStatus, MouthShape } from './components/HoloFace';

function useVoice(onFinalText: (text: string) => void) {
  const recognitionRef = useRef<any | null>(null);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    const SR = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    if (!SR) return;
    const rec: any = new SR();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (e: any) => {
      const t = e.results[0][0].transcript;
      onFinalText(t);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
  }, [onFinalText]);

  const start = () => {
    if (!recognitionRef.current) return;
    setListening(true);
    recognitionRef.current.start();
  };

  const stop = () => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
  };

  return { start, stop, listening } as const;
}

function App() {
  const [status, setStatus] = useState<FaceStatus>('idle');
  const [subtitle, setSubtitle] = useState<string>('');
  const [mouth, setMouth] = useState<MouthShape>('rest');
  const [useSketchfab, setUseSketchfab] = useState(false); // SVG face by default
  const [input, setInput] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const spaceHeldRef = useRef<boolean>(false);
  const bufferedRef = useRef<string>('');
  const lastSpokenIdxRef = useRef<number>(0);
  const streamDoneRef = useRef<boolean>(false);

  // Simple TTS queue
  const ttsQueueRef = useRef<string[]>([]);
  const speakingRef = useRef<boolean>(false);

  function enqueueSpeak(text: string) {
    if (!('speechSynthesis' in window)) return;
    const trimmed = text.trim();
    if (!trimmed) return;
    ttsQueueRef.current.push(trimmed);
    if (!speakingRef.current) playNext();
  }

  function playNext() {
    const next = ttsQueueRef.current.shift();
    if (!next) {
      speakingRef.current = false;
      if (streamDoneRef.current) {
        setMouth('rest');
        setStatus('idle');
        streamDoneRef.current = false;
      }
      return;
    }
    speakingRef.current = true;
    const utter = new SpeechSynthesisUtterance(next);
    utter.rate = 1.0;
    utter.pitch = 1.0;
    utter.volume = 1.0;
    utter.onboundary = (e: any) => {
      const ch = next.slice(e.charIndex, e.charIndex + (e.charLength || 1));
      if (/[,\.\?!]/.test(ch)) setMouth('closed');
      else if (/[ao]/i.test(ch)) setMouth('open');
      else if (/[eiy]/i.test(ch)) setMouth('narrow');
      else if (/[uwo]/i.test(ch)) setMouth('wide');
      else setMouth('rest');
    };
    utter.onend = () => {
      setMouth('rest');
      playNext();
    };
    window.speechSynthesis.speak(utter);
  }

  const { start: startVoice, stop: stopVoice, listening } = useVoice((text) => {
    setInput('');
    send(text);
  });

  useEffect(() => {
    get<{ models: string[] }>('/api/assistant/models').catch(() => undefined);

    const s = getSocket();
    s.on('assistant:message', (p: any) => {
      const chunk = String(p.text || '');
      if (p.append) {
        setStatus('speaking');
        bufferedRef.current += chunk;
        setSubtitle(bufferedRef.current);
        // speak complete sentences while streaming
        const tail = bufferedRef.current.slice(lastSpokenIdxRef.current);
        const lastTerm = Math.max(tail.lastIndexOf('.'), tail.lastIndexOf('!'), tail.lastIndexOf('?'), tail.lastIndexOf('\n'));
        if (lastTerm >= 0) {
          const toSpeak = tail.slice(0, lastTerm + 1);
          enqueueSpeak(toSpeak);
          lastSpokenIdxRef.current += toSpeak.length;
        }
      } else {
        setStatus('speaking');
        bufferedRef.current = chunk;
        setSubtitle(bufferedRef.current);
      }
      if (p.done) {
        // speak the remaining tail
        const remaining = bufferedRef.current.slice(lastSpokenIdxRef.current);
        if (remaining.trim()) enqueueSpeak(remaining);
        streamDoneRef.current = true;
      }
    });
    s.on('alarm:trigger', (a: any) => {
      setStatus('speaking');
      const text = `Alarm: ${a.message} (${a.timeIso})`;
      bufferedRef.current = text;
      setSubtitle(text);
      enqueueSpeak(text);
      streamDoneRef.current = true;
    });
    return () => {
      s.off('assistant:message');
      s.off('alarm:trigger');
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (document.activeElement === inputRef.current) return;
      if (spaceHeldRef.current) return;
      e.preventDefault();
      spaceHeldRef.current = true;
      setStatus('listening');
      setSubtitle('Listening...');
      setMouth('rest');
      startVoice();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (!spaceHeldRef.current) return;
      e.preventDefault();
      spaceHeldRef.current = false;
      stopVoice();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [startVoice, stopVoice]);

  async function send(message: string) {
    setStatus('processing');
    setSubtitle('Processing...');
    bufferedRef.current = '';
    lastSpokenIdxRef.current = 0;
    streamDoneRef.current = false;
    try {
      await post('/api/assistant/chat', { messages: [{ role: 'user', content: message }] });
    } catch (e) {
      setStatus('idle');
      setSubtitle('');
    }
  }

  const listeningSubtitle = listening ? 'Listening...' : subtitle;
  const faceStatus: FaceStatus = listening ? 'listening' : status;

  return (
    <div className="holo-app">
      <div className="status">API {API_BASE_URL} · {faceStatus.toUpperCase()} · Hold Space to talk</div>
      <div className="center">
        {useSketchfab ? (
          <SketchfabFace status={faceStatus} subtitle={listeningSubtitle} />
        ) : (
          <HoloFace status={faceStatus} mouth={mouth} subtitle={listeningSubtitle} />
        )}
      </div>
      <div className="bottom-bar">
        <input
          ref={inputRef}
          className="input"
          placeholder="Type a command... (Hold Space to speak)"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && input.trim()) { const msg = input; setInput(''); send(msg); } }}
        />
        <button className="button" onClick={() => send(input || 'Hi')}>Send</button>
      </div>
    </div>
  );
}

export default App;
