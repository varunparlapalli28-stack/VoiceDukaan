import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useMotionPreference } from '../../hooks/useMotionPreference';
import { useViewportVisibility } from '../../hooks/useViewportVisibility';
import { damp } from '../../lib/motionUtilities';

export type WebGLOrbState =
  | 'idle'
  | 'listening'
  | 'processing'
  | 'responding'
  | 'success'
  | 'error';

interface VoiceSphereWebGLProps {
  state?: WebGLOrbState;
  size?: number;
  scrollProgressRef?: React.MutableRefObject<number>;
  interactivePointer?: boolean;
  onWebGLError?: () => void;
  className?: string;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uAmp;
  uniform float uSpeed;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisplacement;

  // Lightweight procedural harmonic + trigonometric 3D surface displacement
  float surfaceNoise(vec3 p, float t) {
    float n1 = sin(p.x * 2.6 + t * uSpeed) * cos(p.y * 2.4 - t * uSpeed * 0.8) * sin(p.z * 2.8 + t * 0.6);
    float n2 = sin(p.y * 4.5 - t * uSpeed * 1.3) * cos(p.z * 4.2 + p.x * 3.1) * 0.45;
    return n1 + n2;
  }

  void main() {
    float disp = surfaceNoise(normal, uTime) * uAmp;
    vDisplacement = disp;
    vec3 displaced = position + normal * disp;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uAccentColor;
  uniform vec3 uRimColor;
  uniform float uGlowIntensity;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisplacement;

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPos);
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 2.4);

    // Directional studio rim + soft top-left specular highlight
    vec3 lightDir = normalize(vec3(-0.6, 0.8, 0.7));
    float diff = max(dot(normal, lightDir), 0.0);
    vec3 halfDir = normalize(lightDir + viewDir);
    float spec = pow(max(dot(normal, halfDir), 0.0), 28.0);

    float waveMix = clamp(vDisplacement * 2.4 + 0.5, 0.0, 1.0);
    vec3 body = mix(uCoreColor, uAccentColor, diff * 0.72 + waveMix * 0.35);
    vec3 finalColor = body + uRimColor * fresnel * uGlowIntensity + vec3(0.85, 1.0, 0.9) * spec * 0.48;

    gl_FragColor = vec4(finalColor, 0.96);
  }
`;

interface TargetVisuals {
  amp: number;
  speed: number;
  glow: number;
  ringSpeed: number;
  ringScale: number;
  core: THREE.Color;
  accent: THREE.Color;
  rim: THREE.Color;
}

const STATE_VISUALS: Record<WebGLOrbState, TargetVisuals> = {
  idle: {
    amp: 0.085,
    speed: 0.9,
    glow: 0.95,
    ringSpeed: 0.35,
    ringScale: 1.0,
    core: new THREE.Color('#0C281E'),
    accent: new THREE.Color('#16A34A'),
    rim: new THREE.Color('#86EFAC'),
  },
  listening: {
    amp: 0.22,
    speed: 2.8,
    glow: 1.55,
    ringSpeed: 1.35,
    ringScale: 1.16,
    core: new THREE.Color('#12372A'),
    accent: new THREE.Color('#22C55E'),
    rim: new THREE.Color('#BBF7D0'),
  },
  processing: {
    amp: 0.14,
    speed: 2.4,
    glow: 1.35,
    ringSpeed: 2.9,
    ringScale: 1.05,
    core: new THREE.Color('#422006'),
    accent: new THREE.Color('#D97706'),
    rim: new THREE.Color('#FDE68A'),
  },
  responding: {
    amp: 0.19,
    speed: 2.3,
    glow: 1.45,
    ringSpeed: 1.6,
    ringScale: 1.12,
    core: new THREE.Color('#0E3B2B'),
    accent: new THREE.Color('#10B981'),
    rim: new THREE.Color('#A7F3D0'),
  },
  success: {
    amp: 0.11,
    speed: 1.4,
    glow: 1.65,
    ringSpeed: 0.85,
    ringScale: 1.22,
    core: new THREE.Color('#14532D'),
    accent: new THREE.Color('#22C55E'),
    rim: new THREE.Color('#DCFCE7'),
  },
  error: {
    amp: 0.17,
    speed: 3.1,
    glow: 1.3,
    ringSpeed: 0.65,
    ringScale: 0.98,
    core: new THREE.Color('#4C0519'),
    accent: new THREE.Color('#E11D48'),
    rim: new THREE.Color('#FDA4AF'),
  },
};

export default function VoiceSphereWebGL({
  state = 'idle',
  size = 260,
  scrollProgressRef,
  interactivePointer = true,
  onWebGLError,
  className = '',
}: VoiceSphereWebGLProps) {
  const { reducedMotion } = useMotionPreference();
  const { ref: containerRef, isVisible } = useViewportVisibility<HTMLDivElement>({
    once: false,
    threshold: 0.02,
  });

  const stateRef = useRef<WebGLOrbState>(state);
  stateRef.current = state;

  const isVisibleRef = useRef(isVisible);
  isVisibleRef.current = isVisible;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebGLError?.();
      return;
    }

    const isMobile = window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(size, size);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    camera.position.set(0, 0, 4.35);

    const group = new THREE.Group();
    scene.add(group);

    // 1. Core procedural emerald fluid sphere
    const sphereGeo = new THREE.IcosahedronGeometry(1.08, isMobile ? 20 : 32);
    const initial = STATE_VISUALS[stateRef.current];
    const sphereMat = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uAmp: { value: initial.amp },
        uSpeed: { value: initial.speed },
        uCoreColor: { value: initial.core.clone() },
        uAccentColor: { value: initial.accent.clone() },
        uRimColor: { value: initial.rim.clone() },
        uGlowIntensity: { value: initial.glow },
      },
    });
    const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
    group.add(sphereMesh);

    // 2. Dimensional orbital sound-wave rings
    const ringConfigs = [
      { radius: 1.44, tube: 0.012, tiltX: 1.08, tiltY: 0.35, opacity: 0.6 },
      { radius: 1.66, tube: 0.009, tiltX: -0.82, tiltY: 0.64, opacity: 0.38 },
      { radius: 1.88, tube: 0.007, tiltX: 0.42, tiltY: -1.15, opacity: 0.22 },
    ];
    const rings: Array<{ mesh: THREE.Mesh; geo: THREE.TorusGeometry; mat: THREE.MeshBasicMaterial }> = [];
    for (const cfg of ringConfigs) {
      const geo = new THREE.TorusGeometry(cfg.radius, cfg.tube, 10, 72);
      const mat = new THREE.MeshBasicMaterial({
        color: '#4ADE80',
        transparent: true,
        opacity: cfg.opacity,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.set(cfg.tiltX, cfg.tiltY, 0);
      group.add(mesh);
      rings.push({ mesh, geo, mat });
    }

    // 3. Ambient floating voice particle field
    const particleCount = isMobile ? 55 : 130;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const r = 1.55 + Math.random() * 0.95;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: '#86EFAC',
      size: 0.036,
      transparent: true,
      opacity: 0.72,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    group.add(particles);

    // Pointer tracking
    let targetRotX = 0;
    let targetRotY = 0;
    let currentRotX = 0;
    let currentRotY = 0;
    let currentRingScale = initial.ringScale;
    let currentRingSpeed = initial.ringSpeed;

    const onPointerMove = (e: PointerEvent) => {
      if (!interactivePointer || reducedMotion || e.pointerType === 'touch') return;
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / (rect.width || 1)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / (rect.height || 1)) * 2 - 1;
      targetRotY = THREE.MathUtils.clamp(nx, -1, 1) * 0.42;
      targetRotX = THREE.MathUtils.clamp(ny, -1, 1) * 0.32;
    };
    const onPointerLeave = () => {
      targetRotX = 0;
      targetRotY = 0;
    };

    if (interactivePointer) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      container.addEventListener('pointerleave', onPointerLeave);
    }

    let rafId: number | null = null;
    let lastTs = performance.now();
    let elapsed = 0;

    const renderFrame = (now: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      if (document.visibilityState === 'hidden' || !isVisibleRef.current) {
        lastTs = now;
        return;
      }

      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const target = STATE_VISUALS[stateRef.current];

      if (!reducedMotion) {
        elapsed += dt;
        sphereMat.uniforms.uTime.value = elapsed;
        sphereMat.uniforms.uAmp.value = damp(sphereMat.uniforms.uAmp.value, target.amp, 6.5, dt, 0.001);
        sphereMat.uniforms.uSpeed.value = damp(sphereMat.uniforms.uSpeed.value, target.speed, 6.5, dt, 0.005);
        sphereMat.uniforms.uGlowIntensity.value = damp(
          sphereMat.uniforms.uGlowIntensity.value,
          target.glow,
          6.5,
          dt,
          0.005,
        );

        currentRingSpeed = damp(currentRingSpeed, target.ringSpeed, 6, dt, 0.005);
        currentRingScale = damp(currentRingScale, target.ringScale, 6, dt, 0.001);

        currentRotX = damp(currentRotX, targetRotX, 8, dt, 0.001);
        currentRotY = damp(currentRotY, targetRotY, 8, dt, 0.001);

        const scrollP = scrollProgressRef?.current ?? 0;
        group.rotation.x = currentRotX + scrollP * 0.45;
        group.rotation.y = currentRotY + elapsed * 0.22 + scrollP * 1.1;
        group.position.y = Math.sin(elapsed * 1.15) * 0.06 - scrollP * 0.25;
        const scrollScale = 1 + scrollP * 0.22;
        group.scale.setScalar(scrollScale);
        camera.position.z = 4.35 - scrollP * 0.55;

        rings.forEach((r, idx) => {
          r.mesh.rotation.z += dt * currentRingSpeed * (idx % 2 === 0 ? 1 : -0.75);
          r.mesh.scale.setScalar(currentRingScale + Math.sin(elapsed * 1.8 + idx) * 0.025);
          r.mat.color.lerp(target.rim, 0.08);
        });

        particles.rotation.y -= dt * (0.14 + currentRingSpeed * 0.08);
        particles.rotation.x += dt * 0.06;
        particleMat.color.lerp(target.rim, 0.08);
      }

      sphereMat.uniforms.uCoreColor.value.lerp(target.core, 0.1);
      sphereMat.uniforms.uAccentColor.value.lerp(target.accent, 0.1);
      sphereMat.uniforms.uRimColor.value.lerp(target.rim, 0.1);

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (interactivePointer) {
        window.removeEventListener('pointermove', onPointerMove);
        container.removeEventListener('pointerleave', onPointerLeave);
      }
      sphereGeo.dispose();
      sphereMat.dispose();
      rings.forEach((r) => {
        r.geo.dispose();
        r.mat.dispose();
      });
      particleGeo.dispose();
      particleMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [size, reducedMotion, interactivePointer, onWebGLError, scrollProgressRef]);

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      className={`select-none ${className.includes('absolute') ? '' : 'relative'} ${className}`}
      aria-hidden="true"
    />
  );
}
