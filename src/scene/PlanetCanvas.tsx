import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CameraMode } from '../types/discord';
import { createPlanetTextures } from './planetTextures';

interface PlanetCanvasProps {
  cameraMode: CameraMode;
  memberCount: number;
  warpSignal: number;
  pulseSignal: number;
  scrollProgress: number;
  entered: boolean;
}

// Module-scoped scratch helpers for zero GC inside render loop
const _targetPos = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3();
const _dummyColor = new THREE.Color();

const CAMERA_PRESETS: Record<CameraMode, { pos: [number, number, number]; look: [number, number, number]; fov: number }> = {
  hero: { pos: [0.4, 1.35, 8.2], look: [0, -0.05, 0], fov: 46 },
  top: { pos: [0.2, 7.6, 4.4], look: [0, 0, 0], fov: 44 },
  rim: { pos: [5.4, 0.75, 4.9], look: [-0.2, 0.1, 0], fov: 48 },
  warp: { pos: [0, 0.2, 4.75], look: [0, 0, -2.5], fov: 66 },
};

export function PlanetCanvas({
  cameraMode,
  memberCount,
  warpSignal,
  pulseSignal,
  scrollProgress,
  entered,
}: PlanetCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  const propsRef = useRef({
    cameraMode,
    memberCount,
    scrollProgress,
    entered,
  });

  const fxStateRef = useRef({
    warpBurst: 0,
    pulseQueue: 0,
    lastWarpSignal: warpSignal,
    lastPulseSignal: pulseSignal,
    pointerX: 0,
    pointerY: 0,
  });

  useEffect(() => {
    propsRef.current = {
      cameraMode,
      memberCount,
      scrollProgress,
      entered,
    };
  }, [cameraMode, memberCount, scrollProgress, entered]);

  useEffect(() => {
    if (warpSignal !== fxStateRef.current.lastWarpSignal) {
      fxStateRef.current.lastWarpSignal = warpSignal;
      fxStateRef.current.warpBurst = 1.0;
    }
  }, [warpSignal]);

  useEffect(() => {
    if (pulseSignal !== fxStateRef.current.lastPulseSignal) {
      fxStateRef.current.lastPulseSignal = pulseSignal;
      fxStateRef.current.pulseQueue += 1;
    }
  }, [pulseSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.setClearColor(0x06040c, 1);
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setFallbackActive(true);
    };
    const handleContextRestored = () => {
      setFallbackActive(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06040c);
    scene.fog = new THREE.FogExp2(0x06040c, 0.032);

    const camera = new THREE.PerspectiveCamera(
      46,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      140,
    );
    camera.position.set(0.4, 1.35, 11.4);

    // Studio RoomEnvironment reflection for sharp brushed-silver metallic rings
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const textures = createPlanetTextures(maxAnisotropy);

    // Lighting rig (balanced warm/silver key + cool violet hemisphere + magenta rim)
    const hemiLight = new THREE.HemisphereLight(0xd9ccff, 0x160a2c, 1.1);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf6f0ff, 2.5);
    keyLight.position.set(6, 5, 7);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe626c6, 2.1);
    rimLight.position.set(-6, -2.5, -5);
    scene.add(rimLight);

    const coreAccentLight = new THREE.PointLight(0x9b51e0, 14, 18, 1.5);
    coreAccentLight.position.set(2.5, 2.2, 4.2);
    scene.add(coreAccentLight);

    // =====================================================
    // COMPOSITE HERO PLANET GROUP (كوكب نجوم أشرف)
    // =====================================================
    const planetGroup = new THREE.Group();
    planetGroup.rotation.z = -0.18;
    planetGroup.rotation.x = 0.16;
    scene.add(planetGroup);

    // 1. Primary obsidian celestial body
    const planetGeo = new THREE.SphereGeometry(1.75, 56, 40);
    const planetMat = new THREE.MeshStandardMaterial({
      map: textures.surfaceColor,
      bumpMap: textures.surfaceBump,
      bumpScale: 0.06,
      roughness: 0.56,
      metalness: 0.34,
    });
    const planetMesh = new THREE.Mesh(planetGeo, planetMat);
    planetGroup.add(planetMesh);

    // 2. Fresnel violet-magenta atmosphere shell
    const atmosGeo = new THREE.SphereGeometry(1.88, 48, 36);
    const atmosMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorInner: { value: new THREE.Color(0x9b51e0) },
        uColorOuter: { value: new THREE.Color(0xe626c6) },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPosition.xyz;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColorInner;
        uniform vec3 uColorOuter;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 viewDir = normalize(vViewPos);
          float fresnel = pow(1.0 - max(0.0, dot(viewDir, vNormal)), 2.8);
          float pulse = 0.88 + 0.12 * sin(uTime * 1.4);
          vec3 glow = mix(uColorInner, uColorOuter, fresnel * 0.72) * fresnel * 1.25 * pulse;
          gl_FragColor = vec4(glow, fresnel * 0.82);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
    });
    const atmosMesh = new THREE.Mesh(atmosGeo, atmosMat);
    planetGroup.add(atmosMesh);

    // 3. Swirling concentric nebula ring disc
    const ringGeo = new THREE.RingGeometry(2.22, 4.15, 96, 1);
    const posAttr = ringGeo.attributes.position;
    const uvAttr = ringGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const radius = Math.sqrt(vx * vx + vy * vy);
      uvAttr.setXY(i, (radius - 2.22) / (4.15 - 2.22), 0.5);
    }
    const ringMat = new THREE.MeshBasicMaterial({
      map: textures.ringTexture,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mainRing = new THREE.Mesh(ringGeo, ringMat);
    mainRing.rotation.x = Math.PI / 2;
    planetGroup.add(mainRing);

    // 4. Sculpted brushed-silver metallic orbital gimbal rings
    const silverMetalMat = new THREE.MeshStandardMaterial({
      color: 0xe6e0f5,
      metalness: 0.94,
      roughness: 0.18,
    });
    const violetMetalMat = new THREE.MeshStandardMaterial({
      color: 0x8b46d9,
      metalness: 0.86,
      roughness: 0.28,
      emissive: 0x421678,
      emissiveIntensity: 0.65,
    });

    const outerGimbal = new THREE.Mesh(new THREE.TorusGeometry(2.98, 0.028, 16, 128), silverMetalMat);
    outerGimbal.rotation.x = Math.PI / 2.25;
    planetGroup.add(outerGimbal);

    const innerGimbal = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.02, 12, 108), violetMetalMat);
    innerGimbal.rotation.x = Math.PI / 1.85;
    innerGimbal.rotation.y = 0.45;
    planetGroup.add(innerGimbal);

    // 5. Signature magenta smiling arc :) inspired directly by the server emblem
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.98, -0.82, 2.04),
      new THREE.Vector3(-0.52, -1.16, 2.26),
      new THREE.Vector3(0, -1.28, 2.34),
      new THREE.Vector3(0.52, -1.16, 2.26),
      new THREE.Vector3(0.98, -0.82, 2.04),
    ]);
    const smileGeo = new THREE.TubeGeometry(smileCurve, 44, 0.048, 12, false);
    const smileMat = new THREE.MeshStandardMaterial({
      color: 0xff62e4,
      emissive: 0xe626c6,
      emissiveIntensity: 1.55,
      roughness: 0.2,
      metalness: 0.4,
    });
    const smileBeaconGroup = new THREE.Group();
    const smileMesh = new THREE.Mesh(smileGeo, smileMat);
    smileBeaconGroup.add(smileMesh);

    // Twin star spark dots hovering subtly near the outer corners of the smile arc
    const sparkGeo = new THREE.OctahedronGeometry(0.085, 0);
    const sparkMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2fa,
      emissive: 0xe626c6,
      emissiveIntensity: 1.3,
      roughness: 0.15,
      metalness: 0.85,
    });
    const sparkLeft = new THREE.Mesh(sparkGeo, sparkMat);
    sparkLeft.position.set(-0.62, -0.58, 2.24);
    const sparkRight = new THREE.Mesh(sparkGeo, sparkMat);
    sparkRight.position.set(0.62, -0.58, 2.24);
    smileBeaconGroup.add(sparkLeft, sparkRight);
    planetGroup.add(smileBeaconGroup);

    // 6. Orbiting member star beacons (real member count from Discord!)
    const nodeCount = Math.max(9, Math.min(24, memberCount));
    const nodeGroup = new THREE.Group();
    planetGroup.add(nodeGroup);
    const nodeGeo = new THREE.OctahedronGeometry(0.095, 1);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2fa,
      metalness: 0.9,
      roughness: 0.16,
      emissive: 0x9b51e0,
      emissiveIntensity: 0.9,
    });
    const nodesData: Array<{
      mesh: THREE.Mesh;
      radius: number;
      speed: number;
      phase: number;
      tilt: number;
      yOffset: number;
    }> = [];

    for (let i = 0; i < nodeCount; i++) {
      const m = new THREE.Mesh(nodeGeo, i % 3 === 0 ? sparkMat : nodeMat);
      const scale = 0.72 + ((i * 37) % 10) * 0.06;
      m.scale.setScalar(scale);
      nodeGroup.add(m);
      nodesData.push({
        mesh: m,
        radius: 2.55 + (i % 4) * 0.42,
        speed: 0.18 + (i % 5) * 0.055,
        phase: (i / nodeCount) * Math.PI * 2,
        tilt: (i % 2 === 0 ? 1 : -1) * (0.14 + (i % 3) * 0.08),
        yOffset: ((i % 3) - 1) * 0.18,
      });
    }

    // 7. Warp Tunnel Gate Rings (rush outward during hyperspace entrance / jump)
    const warpRingsGroup = new THREE.Group();
    scene.add(warpRingsGroup);
    const warpRings: Array<{ mesh: THREE.Mesh; baseZ: number; speed: number }> = [];
    const warpRingGeo = new THREE.TorusGeometry(4.4, 0.025, 10, 72);
    const warpRingMat = new THREE.MeshBasicMaterial({
      color: 0xb06bff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(warpRingGeo, warpRingMat.clone());
      const baseZ = -18 + i * 3.8;
      mesh.position.z = baseZ;
      mesh.scale.setScalar(0.85 + i * 0.12);
      warpRingsGroup.add(mesh);
      warpRings.push({ mesh, baseZ, speed: 9.5 + i * 0.4 });
    }

    // 8. Shockwave Ring Pool (triggered by clicks / Pulse button)
    const shockwaves: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; age: number; active: boolean }> = [];
    const shockGeo = new THREE.RingGeometry(1.75, 1.94, 72);
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xe626c6 : 0xb988ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(shockGeo, mat);
      mesh.rotation.x = Math.PI / 2 - 0.18;
      mesh.visible = false;
      planetGroup.add(mesh);
      shockwaves.push({ mesh, mat, age: 0, active: false });
    }

    const triggerShockwave = () => {
      const available = shockwaves.find((s) => !s.active) ?? shockwaves[0];
      available.active = true;
      available.age = 0;
      available.mesh.visible = true;
      available.mesh.scale.setScalar(1);
      available.mat.opacity = 0.85;
    };

    // 9. Parallax Starfield (GPU points)
    const starCount = 1900;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 6 + Math.random() * 44;
      const z = (Math.random() - 0.5) * 90;
      starPositions[i * 3] = Math.cos(angle) * dist;
      starPositions[i * 3 + 1] = Math.sin(angle) * dist;
      starPositions[i * 3 + 2] = z;

      const cPick = Math.random();
      if (cPick > 0.86) _dummyColor.setHex(0xe626c6);
      else if (cPick > 0.55) _dummyColor.setHex(0xc8adff);
      else _dummyColor.setHex(0xf4f2fa);

      starColors[i * 3] = _dummyColor.r;
      starColors[i * 3 + 1] = _dummyColor.g;
      starColors[i * 3 + 2] = _dummyColor.b;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.24,
      map: textures.starSprite,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const starField = new THREE.Points(starGeo, starMat);
    scene.add(starField);

    // 10. Warp Streak Lines (visible when surging through warp)
    const streakCount = 120;
    const streakPositions = new Float32Array(streakCount * 6);
    const streakSpeeds = new Float32Array(streakCount);
    for (let i = 0; i < streakCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 1.6 + Math.random() * 9.5;
      const z = -45 + Math.random() * 58;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      streakPositions[i * 6] = x;
      streakPositions[i * 6 + 1] = y;
      streakPositions[i * 6 + 2] = z;
      streakPositions[i * 6 + 3] = x;
      streakPositions[i * 6 + 4] = y;
      streakPositions[i * 6 + 5] = z + 2.8;
      streakSpeeds[i] = 28 + Math.random() * 32;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
    const streakMat = new THREE.LineBasicMaterial({
      color: 0xd9a8ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const streakLines = new THREE.LineSegments(streakGeo, streakMat);
    scene.add(streakLines);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer parallax handler
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      fxStateRef.current.pointerX = nx;
      fxStateRef.current.pointerY = ny;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    const currentLookAt = new THREE.Vector3(0, 0, 0);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 6);
    }

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const motionScale = prefersReduced ? 0.18 : 1;
      elapsed += dt * motionScale;

      const { cameraMode: mode, scrollProgress: sp, entered: hasEntered } = propsRef.current;
      const fx = fxStateRef.current;

      // Consume queued shockwaves
      if (fx.pulseQueue > 0) {
        fx.pulseQueue -= 1;
        triggerShockwave();
      }

      // Decay warp burst
      if (fx.warpBurst > 0) {
        fx.warpBurst = Math.max(0, fx.warpBurst - dt * 0.65);
      }

      const activeWarp = mode === 'warp' ? Math.max(fx.warpBurst, 0.72) : fx.warpBurst;

      // Update atmosphere shader time
      atmosMat.uniforms.uTime.value = elapsed;

      // Planet continuous rotation
      planetMesh.rotation.y += dt * (0.095 + activeWarp * 0.65) * motionScale;
      mainRing.rotation.z -= dt * (0.14 + activeWarp * 0.5) * motionScale;
      outerGimbal.rotation.z += dt * (0.18 + activeWarp * 0.9) * motionScale;
      innerGimbal.rotation.z -= dt * (0.28 + activeWarp * 1.1) * motionScale;

      // Subtle breathing bob on planet + scroll shift
      planetGroup.position.y = Math.sin(elapsed * 0.9) * 0.08 + sp * 0.7;
      planetGroup.position.x = THREE.MathUtils.damp(
        planetGroup.position.x,
        mode === 'hero' ? (hasEntered ? 1.15 - sp * 1.65 : 0) : 0,
        3.2,
        dt,
      );

      // Smile beacon gentle hover facing viewer
      smileBeaconGroup.rotation.y = THREE.MathUtils.damp(
        smileBeaconGroup.rotation.y,
        fx.pointerX * 0.25,
        4,
        dt,
      );
      sparkLeft.rotation.y += dt * 1.8 * motionScale;
      sparkRight.rotation.y -= dt * 1.8 * motionScale;

      // Orbit member star beacons
      for (let i = 0; i < nodesData.length; i++) {
        const n = nodesData[i];
        const a = n.phase + elapsed * (n.speed + activeWarp * 0.9);
        n.mesh.position.set(
          Math.cos(a) * n.radius,
          Math.sin(a * 1.5 + n.phase) * n.tilt + n.yOffset,
          Math.sin(a) * n.radius,
        );
        n.mesh.rotation.y += dt * 1.2 * motionScale;
        n.mesh.rotation.x += dt * 0.8 * motionScale;
      }

      // Animate active shockwaves
      for (let i = 0; i < shockwaves.length; i++) {
        const sw = shockwaves[i];
        if (!sw.active) continue;
        sw.age += dt;
        const t = sw.age / 1.35;
        if (t >= 1) {
          sw.active = false;
          sw.mesh.visible = false;
        } else {
          const eased = 1 - Math.pow(1 - t, 3);
          sw.mesh.scale.setScalar(1 + eased * 4.2);
          sw.mat.opacity = (1 - t) * 0.78;
        }
      }

      // Animate warp tunnel rings
      for (let i = 0; i < warpRings.length; i++) {
        const wr = warpRings[i];
        const wm = wr.mesh.material as THREE.MeshBasicMaterial;
        wm.opacity = THREE.MathUtils.damp(wm.opacity, activeWarp * 0.42, 6, dt);
        if (wm.opacity > 0.01) {
          wr.mesh.position.z += dt * wr.speed * (0.4 + activeWarp * 2.2) * motionScale;
          wr.mesh.rotation.z += dt * 0.35 * (i % 2 === 0 ? 1 : -1) * motionScale;
          if (wr.mesh.position.z > 10) {
            wr.mesh.position.z = -19;
          }
        }
      }

      // Animate starfield drift
      starField.rotation.z += dt * (0.012 + activeWarp * 0.14) * motionScale;
      starField.rotation.y = THREE.MathUtils.damp(starField.rotation.y, fx.pointerX * 0.07, 2.2, dt);

      // Animate hyperspace streaks during warp
      streakMat.opacity = THREE.MathUtils.damp(streakMat.opacity, activeWarp * 0.72, 6, dt);
      if (streakMat.opacity > 0.015) {
        const sAttr = streakGeo.attributes.position as THREE.BufferAttribute;
        const arr = sAttr.array as Float32Array;
        const len = 2.6 + activeWarp * 6.5;
        for (let i = 0; i < streakCount; i++) {
          let z = arr[i * 6 + 2] + dt * streakSpeeds[i] * (0.5 + activeWarp * 1.4);
          if (z > 14) z = -45 - Math.random() * 8;
          arr[i * 6 + 2] = z;
          arr[i * 6 + 5] = z + len;
        }
        sAttr.needsUpdate = true;
      }

      // Smooth damped camera target with cursor parallax + scroll travel
      const preset = CAMERA_PRESETS[mode];
      const entryPull = hasEntered ? 0 : 2.3;
      const scrollZ = mode === 'hero' ? Math.sin(sp * Math.PI) * 1.45 : 0;
      const scrollY = mode === 'hero' ? sp * -1.4 : 0;

      _targetPos.set(
        preset.pos[0] + fx.pointerX * 0.65,
        preset.pos[1] - fx.pointerY * 0.35 + scrollY,
        preset.pos[2] + entryPull + scrollZ - activeWarp * 1.85,
      );
      _lookAtPos.set(
        preset.look[0] + fx.pointerX * 0.25,
        preset.look[1] - fx.pointerY * 0.12,
        preset.look[2],
      );

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 3.0, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 3.0, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 2.8, dt);

      currentLookAt.x = THREE.MathUtils.damp(currentLookAt.x, _lookAtPos.x, 3.4, dt);
      currentLookAt.y = THREE.MathUtils.damp(currentLookAt.y, _lookAtPos.y, 3.4, dt);
      currentLookAt.z = THREE.MathUtils.damp(currentLookAt.z, _lookAtPos.z, 3.4, dt);
      camera.lookAt(currentLookAt);

      const targetFov = preset.fov + activeWarp * 14;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 4.0, dt);
        camera.updateProjectionMatrix();
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      textures.dispose();
      envTarget.dispose();
      planetGeo.dispose();
      planetMat.dispose();
      atmosGeo.dispose();
      atmosMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      silverMetalMat.dispose();
      violetMetalMat.dispose();
      smileGeo.dispose();
      smileMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      warpRingGeo.dispose();
      warpRingMat.dispose();
      shockGeo.dispose();
      starGeo.dispose();
      starMat.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      warpRings.forEach((w) => (w.mesh.material as THREE.Material).dispose());
      shockwaves.forEach((s) => s.mat.dispose());

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#06040c]"
      aria-hidden="true"
    >
      {/* Graceful cosmic CSS gradient backdrop behind/under WebGL */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 62% 45%, rgba(155, 81, 224, 0.24) 0%, rgba(230, 38, 198, 0.08) 38%, rgba(6, 4, 12, 0) 72%)',
        }}
      />
      <div ref={mountRef} className={`absolute inset-0 ${fallbackActive ? 'opacity-0' : 'opacity-100'}`} />
    </div>
  );
}
