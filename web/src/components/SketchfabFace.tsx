import { useEffect, useRef, useState } from 'react';
import type { FaceStatus } from './HoloFace';

const MODEL_UID = '4695fd3bc70b4ab598a8fc88b4f91082';
const VIEWER_URL = 'https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js';

type SketchfabAPI = any;

type Props = { status: FaceStatus; subtitle?: string };

export function SketchfabFace({ status, subtitle }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const apiRef = useRef<SketchfabAPI | null>(null);
  const [scriptReady, setScriptReady] = useState<boolean>(!!(window as any).Sketchfab);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const animUidsRef = useRef<string[]>([]);

  // Load script once and set ready flag
  useEffect(() => {
    if (scriptReady) return;
    const existing = document.querySelector(`script[src='${VIEWER_URL}']`) as HTMLScriptElement | null;
    if (existing && (window as any).Sketchfab) {
      setScriptReady(true);
      return;
    }
    const s = existing || document.createElement('script');
    if (!existing) {
      s.src = VIEWER_URL;
      s.async = true;
      document.head.appendChild(s);
    }
    const onLoad = () => setScriptReady(true);
    s.addEventListener('load', onLoad);
    return () => s.removeEventListener('load', onLoad);
  }, [scriptReady]);

  // Init viewer once script is ready
  useEffect(() => {
    if (!scriptReady || !mountRef.current || apiRef.current) return;
    const Sketchfab: any = (window as any).Sketchfab;
    if (!Sketchfab) return;

    const iframe = document.createElement('iframe');
    iframe.className = 'skf-iframe';
    iframeRef.current = iframe;
    mountRef.current.appendChild(iframe);

    const client = new Sketchfab(iframe);
    client.init(
      MODEL_UID,
      {
        transparent: 1,
        dnt: 1,
        autostart: 1,
        preload: 1,
        ui_infos: 0,
        ui_controls: 0,
        ui_watermark_link: 0,
        camera: 0,
        control: 0,
        graph_optimizer: 1,
      },
      (api: any) => {
        apiRef.current = api;
        api.start();
        api.addEventListener('viewerready', () => {
          api.getAnimations((err: any, anims: Array<{ uid: string }>) => {
            if (!err && Array.isArray(anims)) animUidsRef.current = anims.map((a) => a.uid);
            if (animUidsRef.current.length > 0) {
              api.setCurrentAnimationByUID(animUidsRef.current[0]);
              api.resume();
            }
            setReady(true);
          });
        });
      },
      (e: any) => {
        setError('Failed to load viewer');
        // eslint-disable-next-line no-console
        console.error('Sketchfab viewer error', e);
      }
    );
  }, [scriptReady]);

  // Map status to animation behavior
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !ready) return;

    const [idle, talk, alt] = animUidsRef.current;
    try {
      if (status === 'speaking') {
        if (talk) api.setCurrentAnimationByUID(talk);
        api.setAnimationSpeed && api.setAnimationSpeed(1.2);
        api.resume();
      } else if (status === 'processing') {
        if (alt) api.setCurrentAnimationByUID(alt);
        api.setAnimationSpeed && api.setAnimationSpeed(0.6);
        api.resume();
      } else {
        if (idle) api.setCurrentAnimationByUID(idle);
        api.setAnimationSpeed && api.setAnimationSpeed(0.8);
        api.resume();
      }
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn('Sketchfab animation switch failed', e);
    }
  }, [status, ready]);

  return (
    <div className={`skf-container status-${status}`}>
      <div ref={mountRef} className="skf-mount" />
      {!ready && !error && <div className="subtitle">Loading hologram…</div>}
      {error && <div className="subtitle">{error}</div>}
      {subtitle && ready && <div className="subtitle">{subtitle}</div>}
    </div>
  );
} 