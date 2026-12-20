import * as THREE from 'three';

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface PlanetTextureBundle {
  surfaceColor: THREE.CanvasTexture;
  surfaceBump: THREE.CanvasTexture;
  ringTexture: THREE.CanvasTexture;
  starSprite: THREE.CanvasTexture;
  dispose: () => void;
}

export function createPlanetTextures(maxAnisotropy: number): PlanetTextureBundle {
  const rand = createSeededRandom(15350499);

  // 1. Obsidian-violet swirled planet surface (Albedo)
  const w = 1024;
  const h = 512;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const actx = albedoCanvas.getContext('2d')!;

  const baseGrad = actx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, '#120a24');
  baseGrad.addColorStop(0.28, '#1a0f33');
  baseGrad.addColorStop(0.5, '#0b0716');
  baseGrad.addColorStop(0.75, '#1d1038');
  baseGrad.addColorStop(1, '#0d071c');
  actx.fillStyle = baseGrad;
  actx.fillRect(0, 0, w, h);

  // Subtle metallic storm bands
  for (let i = 0; i < 42; i++) {
    const y = rand() * h;
    const bandH = 6 + rand() * 30;
    const alpha = 0.04 + rand() * 0.12;
    const isMagenta = rand() > 0.78;
    const g = actx.createLinearGradient(0, y - bandH / 2, 0, y + bandH / 2);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(
      0.5,
      isMagenta
        ? `rgba(230, 38, 198, ${alpha * 0.85})`
        : rand() > 0.45
          ? `rgba(155, 81, 224, ${alpha})`
          : `rgba(218, 208, 245, ${alpha * 0.6})`,
    );
    g.addColorStop(1, 'rgba(0,0,0,0)');
    actx.fillStyle = g;
    actx.fillRect(0, y - bandH / 2, w, bandH);
  }

  // Luminous swirl filaments
  for (let i = 0; i < 80; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rx = 30 + rand() * 140;
    const ry = 4 + rand() * 16;
    actx.save();
    actx.translate(cx, cy);
    actx.rotate((rand() - 0.5) * 0.15);
    actx.fillStyle =
      rand() > 0.7
        ? 'rgba(230, 38, 198, 0.09)'
        : 'rgba(196, 173, 255, 0.08)';
    actx.beginPath();
    actx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    actx.fill();
    actx.restore();
  }

  // Tiny metallic dust flecks / city-like starlight veins
  for (let i = 0; i < 240; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.6 + rand() * 1.9;
    actx.fillStyle =
      rand() > 0.82
        ? 'rgba(244, 242, 250, 0.55)'
        : 'rgba(196, 173, 255, 0.28)';
    actx.beginPath();
    actx.arc(x, y, r, 0, Math.PI * 2);
    actx.fill();
  }

  const surfaceColor = new THREE.CanvasTexture(albedoCanvas);
  surfaceColor.colorSpace = THREE.SRGBColorSpace;
  surfaceColor.anisotropy = maxAnisotropy;
  surfaceColor.wrapS = THREE.RepeatWrapping;

  // 2. Linear bump map matching surface swirls
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 256;
  const bctx = bumpCanvas.getContext('2d')!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 120; i++) {
    const cx = rand() * 512;
    const cy = rand() * 256;
    const rx = 18 + rand() * 80;
    const ry = 2 + rand() * 14;
    const shade = Math.floor(90 + rand() * 90);
    bctx.fillStyle = `rgba(${shade},${shade},${shade},0.22)`;
    bctx.beginPath();
    bctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    bctx.fill();
  }

  const surfaceBump = new THREE.CanvasTexture(bumpCanvas);
  surfaceBump.colorSpace = THREE.NoColorSpace;
  surfaceBump.anisotropy = maxAnisotropy;
  surfaceBump.wrapS = THREE.RepeatWrapping;

  // 3. Concentric radial orbital ring texture (matches emblem swirls)
  const rSize = 512;
  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = rSize;
  ringCanvas.height = 64;
  const rctx = ringCanvas.getContext('2d')!;
  rctx.clearRect(0, 0, rSize, 64);

  for (let x = 0; x < rSize; x++) {
    const t = x / rSize;
    const edgeFade = Math.sin(t * Math.PI);
    const waveA = Math.pow(Math.sin(t * Math.PI * 18) * 0.5 + 0.5, 2);
    const waveB = Math.pow(Math.cos(t * Math.PI * 7.5 + 0.8) * 0.5 + 0.5, 3);
    const density = (waveA * 0.55 + waveB * 0.65) * Math.pow(edgeFade, 0.7);

    const isMagenta = t > 0.36 && t < 0.52;
    const isSilver = t > 0.72 && t < 0.86;
    const r = isSilver ? 238 : isMagenta ? 230 : 162;
    const g = isSilver ? 232 : isMagenta ? 52 : 96;
    const b = isSilver ? 255 : isMagenta ? 204 : 235;
    const a = Math.min(1, density * (isSilver ? 0.92 : isMagenta ? 0.88 : 0.78));

    rctx.fillStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
    rctx.fillRect(x, 0, 1, 64);
  }

  const ringTexture = new THREE.CanvasTexture(ringCanvas);
  ringTexture.colorSpace = THREE.SRGBColorSpace;
  ringTexture.anisotropy = maxAnisotropy;

  // 4. Soft glowing circular star sprite
  const sSize = 64;
  const starCanvas = document.createElement('canvas');
  starCanvas.width = sSize;
  starCanvas.height = sSize;
  const sctx = starCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(sSize / 2, sSize / 2, 0, sSize / 2, sSize / 2, sSize / 2);
  sg.addColorStop(0, 'rgba(255,255,255,1)');
  sg.addColorStop(0.22, 'rgba(238,225,255,0.88)');
  sg.addColorStop(0.55, 'rgba(155,81,224,0.28)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, sSize, sSize);

  const starSprite = new THREE.CanvasTexture(starCanvas);
  starSprite.colorSpace = THREE.SRGBColorSpace;

  return {
    surfaceColor,
    surfaceBump,
    ringTexture,
    starSprite,
    dispose: () => {
      surfaceColor.dispose();
      surfaceBump.dispose();
      ringTexture.dispose();
      starSprite.dispose();
    },
  };
}
