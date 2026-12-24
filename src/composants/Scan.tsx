import { useEffect, useRef, useState } from 'react';
import wasm from 'zxing-wasm/reader/zxing_reader.wasm?url';
import { chercherCodeBarres, type ProduitScanne } from '../services';

/** Lecture de codes-barres sur l'appareil. L'image ne part nulle part, seul le numéro est envoyé à Open Food Facts. */
export function Scan({ trouve }: { trouve: (p: ProduitScanne) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [message, setMessage] = useState('Démarrage de la caméra…');
  const [code, setCode] = useState('');
  const dernier = useRef('');
  const signaler = useRef(trouve);
  signaler.current = trouve;

  const chercher = async (numero: string) => {
    setMessage('Recherche du produit…');
    try {
      const p = await chercherCodeBarres(numero);
      if (p) {
        signaler.current(p);
        setMessage(`${p.nom} ajouté. Vous pouvez scanner le suivant.`);
      } else setMessage('Produit inconnu. Fermez le scan et tapez son nom.');
    } catch {
      dernier.current = '';
      setMessage('Pas de réponse. Vérifiez votre connexion et réessayez.');
    }
  };

  useEffect(() => {
    let fini = false;
    let flux: MediaStream | undefined;
    void (async () => {
      try {
        flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
      } catch {
        setMessage("La caméra n'est pas disponible. Tapez le numéro écrit sous le code-barres.");
        return;
      }
      if (fini || !video.current) { flux.getTracks().forEach((t) => t.stop()); return; }
      video.current.srcObject = flux;
      await video.current.play().catch(() => {});
      const { prepareZXingModule, readBarcodes } = await import('zxing-wasm/reader');
      prepareZXingModule({ overrides: { locateFile: (chemin: string, base: string) => (chemin.endsWith('.wasm') ? wasm : base + chemin) } });
      setMessage('Placez le code-barres dans le cadre.');
      const toile = document.createElement('canvas');
      const ctx = toile.getContext('2d', { willReadFrequently: true })!;
      while (!fini) {
        const v = video.current;
        if (v?.videoWidth) {
          toile.width = v.videoWidth;
          toile.height = v.videoHeight;
          ctx.drawImage(v, 0, 0);
          const lus = await readBarcodes(ctx.getImageData(0, 0, toile.width, toile.height), { formats: ['EAN-13', 'EAN-8', 'UPC-A'], maxNumberOfSymbols: 1 }).catch(() => []);
          const lu = lus[0]?.text;
          if (lu && lu !== dernier.current && !fini) {
            dernier.current = lu;
            navigator.vibrate?.(60);
            await chercher(lu);
          }
        }
        await new Promise((r) => setTimeout(r, 220));
      }
    })();
    return () => { fini = true; flux?.getTracks().forEach((t) => t.stop()); };
  }, []);

  return (
    <div className="scan">
      <div className="scan-image"><video ref={video} muted playsInline aria-label="Image de la caméra" /><i aria-hidden /></div>
      <p role="status">{message}</p>
      <form onSubmit={(e) => { e.preventDefault(); if (code.trim()) void chercher(code.trim()); setCode(''); }}>
        <input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="Numéro du code-barres" aria-label="Numéro du code-barres" maxLength={14} />
        <button className="bouton">Chercher</button>
      </form>
    </div>
  );
}
