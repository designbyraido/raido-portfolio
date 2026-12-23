import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import { BrowserRouter as Router, Routes, Route, NavLink, Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useFrame } from '@react-three/fiber'
import { OrthographicCamera, MeshDistortMaterial } from '@react-three/drei'
import { useMagiStore, scannerInput } from './store'
import { DataIngestion } from './DataIngestion'
import React, { useRef, useState, useEffect, useMemo, Suspense } from 'react'
import * as THREE from 'three'
import { ArchiveCylinder, preloadLogos } from './archivecylinder'
import { ProjectExpandedView } from './ProjectExpandedView'
import { PROJECTS_DATA } from './projectsData'
import { hasWebGL } from './webgl'
import { TRACKS, usePlayer } from './player'
import { BANDS, createSongHistory } from './songHistory'
import { GROUND_GLSL } from './ground'
import { Drive, drive } from './Drive'
import { Glass, glassBounce, kickColor } from './Glass'
import { Scanner, useScanner } from './Scanner'
import { SafeCanvas, StaticBackdrop, ScannerFallback, ArchiveIndex } from './SafeCanvas'
import { CopyEmail, LinkBlock, LinkCell, CONTACT_EMAIL, LINKEDIN_URL, RESUME_PATH } from './CopyEmail'

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const SELECTED_WORK = ['ohm', 'tiki'].map((id) => PROJECTS_DATA.find((p) => p.id === id))

const RaidoLogo = ({ className }) => (
  <svg viewBox="0 0 100 100" className={className} fill="currentColor">
    <path d="M89.83.21H10.17v99.58h9.38V19.8l58.37,79.99h11.91l-36.28-49.22L89.83.21ZM71.08,9.97l-15.11,21.02-15.3-20.98,30.41-.04ZM47.69,42.32L24.24,9.95h4.86l20.98,29.09-2.39,3.29Z" />
  </svg>
)

const Reticle = ({ className }) => (
  <svg className={className} viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M6 0V12M0 6H12" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

const hash = (x, y) => {
  let pX = x - Math.floor(x);
  let pY = y - Math.floor(y);
  pX *= 0.6180339887;
  pY *= 0.6180339887;
  pX -= Math.floor(pX);
  pY -= Math.floor(pY);
  pX *= 25.0;
  pY *= 25.0;
  let result = pX * pY * (pX + pY);
  return result - Math.floor(result);
};

const noise = (x, y) => {
  const iX = Math.floor(x);
  const iY = Math.floor(y);
  const fX = x - iX;
  const fY = y - iY;
  const uX = fX * fX * (3.0 - 2.0 * fX);
  const uY = fY * fY * (3.0 - 2.0 * fY);

  const a = hash(iX, iY);
  const b = hash(iX + 1.0, iY);
  const c = hash(iX, iY + 1.0);
  const d = hash(iX + 1.0, iY + 1.0);

  return a * (1.0 - uX) + b * uX + (c - a) * uY * (1.0 - uX) + (d - b) * uX * uY;
};

// Phones and tablets: the main pointer is a finger.
const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches

// Smoothing that feels the same at 30, 60 or 120 frames a second.
const damp = (rate, delta) => 1 - Math.exp(-rate * delta)

// 1 up to `near`, then fades to 0 at `far`.
const falloff = (distance, near, far) => THREE.MathUtils.clamp((far - distance) / (far - near), 0, 1)

const rollAxis = new THREE.Vector3()
const rollStep = new THREE.Quaternion()
function rollSphere(group, turnX, turnY) {
  const angle = Math.hypot(turnX, turnY)
  if (!group || angle < 1e-5) return
  group.quaternion.premultiply(rollStep.setFromAxisAngle(rollAxis.set(turnX / angle, turnY / angle, 0), angle))
}

// The full terrain is 800x800 units with 512x512 cells, but a phone only ever shows a narrow strip.
// This is that strip of the same grid with the same UVs, so it looks identical with about 3% of the points.
function createTerrainStrip() {
  const cell = 800 / 512
  const [left, right, bottom, top] = [-40, 40, -90, 125].map((edge) => Math.round((edge + 400) / cell))
  const geometry = new THREE.PlaneGeometry((right - left) * cell, (top - bottom) * cell, right - left, top - bottom)
  geometry.translate(((left + right) / 2) * cell - 400, ((bottom + top) / 2) * cell - 400, 0)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / 800 + 0.5, position.getY(i) / 800 + 0.5)
  return geometry
}

function useScannerInput() {
  useEffect(() => {
    const input = scannerInput
    let lastTouch = -Infinity

    const onMouse = (e) => {
      // Phones send a made-up mouse move after every tap.
      if (performance.now() - lastTouch < 1000) return
      input.kind = 'mouse'
      input.x = e.clientX
      input.y = e.clientY
    }
    const onMouseLeave = () => { if (input.kind === 'mouse') input.kind = 'none' }
    const onTouchStart = (e) => {
      const touch = e.touches[0]
      lastTouch = performance.now()
      Object.assign(input, { kind: 'touch', down: true, holdUntil: lastTouch + 160, x: touch.clientX, y: touch.clientY, dx: 0, dy: 0 })
      const { sphere } = input
      input.grabbed = !!sphere && Math.hypot(input.x - sphere.x, input.y - sphere.y) < sphere.r * 1.4
    }
    const onTouchMove = (e) => {
      const touch = e.touches[0]
      lastTouch = performance.now()
      input.dx += touch.clientX - input.x
      input.dy += touch.clientY - input.y
      input.x = touch.clientX
      input.y = touch.clientY
    }
    const onTouchEnd = (e) => {
      lastTouch = performance.now()
      if (e.touches.length) return
      input.down = false
      input.grabbed = false
    }

    const passive = { passive: true }
    window.addEventListener('mousemove', onMouse)
    document.documentElement.addEventListener('mouseleave', onMouseLeave)
    window.addEventListener('touchstart', onTouchStart, passive)
    window.addEventListener('touchmove', onTouchMove, passive)
    window.addEventListener('touchend', onTouchEnd)
    window.addEventListener('touchcancel', onTouchEnd)
    return () => {
      window.removeEventListener('mousemove', onMouse)
      document.documentElement.removeEventListener('mouseleave', onMouseLeave)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [])
}

function BackgroundRadar() {
  const meshRef = useRef()
  const groupRef = useRef()

  const displacementTexture = useMagiStore((state) => state.displacementTexture)
  const theme = useMagiStore((state) => state.theme)

  const activeTheme = {
    infilAlt: theme?.infilAlt || '#42ea96',
    breach: theme?.breach || '#FF3333'
  };

  const smoothedActivity = useRef(0)

  const previousEnergy = useRef(0)

  const impactEnvelope = useRef(0)
  const glowEnvelope = useRef(0)
  const lastWaveTime = useRef(0)
  const waveIndex = useRef(0)

  const smoothedImpact = useRef(0)
  const smoothedGlow = useRef(0)

  const waveRadii = useMemo(() => new THREE.Vector3(1000, 1000, 1000), [])
  const waveIntensities = useMemo(() => new THREE.Vector3(0, 0, 0), [])


  const song = useMemo(() => createSongHistory(), [])
  useEffect(() => () => song.texture.dispose(), [song])

  const phoneTerrain = useMemo(() => isCoarsePointer ? createTerrainStrip() : null, [])

  const seedX = useMemo(() => Math.random() * 1000.0, [])
  const seedY = useMemo(() => Math.random() * 1000.0, [])

  const shaderArgs = useMemo(() => {
    const colorArray = [
      parseInt(activeTheme.infilAlt.slice(1, 3), 16) / 255,
      parseInt(activeTheme.infilAlt.slice(3, 5), 16) / 255,
      parseInt(activeTheme.infilAlt.slice(5, 7), 16) / 255
    ];
    const breachArray = [
      parseInt(activeTheme.breach.slice(1, 3), 16) / 255,
      parseInt(activeTheme.breach.slice(3, 5), 16) / 255,
      parseInt(activeTheme.breach.slice(5, 7), 16) / 255
    ];

    return {
      uniforms: {
        uColor: { value: colorArray },
        uBreachColor: { value: breachArray },
        uBgColor: { value: [0.035, 0.039, 0.047] },
        uDisplacement: { value: null },
        uGravityRadius: { value: 0 },
        uAudioImpact: { value: 0 },
        uAudioGlow: { value: 0 },
        uTracerAudioPump: { value: 0 },
        uBlurSpread: { value: 6.0 },
        uSeedX: { value: seedX },
        uSeedY: { value: seedY },
        uTime: { value: 0 },
        uIntroFade: { value: 0.0 },
        uActivity: { value: 0.0 },
        uWaveRadii: { value: waveRadii },
        uWaveIntensities: { value: waveIntensities },
        uSong: { value: song.texture },
        uSongHead: { value: 0 },
        uSongAmount: { value: 0 },
        uHasImage: { value: 0 },
        uSongWidth: { value: 17 },
        uScan: { value: 0 },
        uLayers: { value: new THREE.Vector2() }, // sweep, wave
        uSweep: { value: new THREE.Vector4(0, 0.4, 1, 1) }, // turn so far, width, beams, direction
        uWave: { value: new THREE.Vector4(0, 1, 1, 0) }, // time so far, height, direction and size
        uShift: { value: new THREE.Vector2() },
        uFrac: { value: new THREE.Vector2() },
        uLow: { value: 0 },
        uThump: { value: 0 },
        uCenter: { value: new THREE.Vector2(-6, -5) },
        uKick: { value: 0 },
        uLamp: { value: new THREE.Color(0.86, 0.94, 1) },
        uHot: { value: kickColor(activeTheme) },
        uPings: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 99)) }
      },
      vertexShader: `
      ${GROUND_GLSL}
      varying vec2 vUv;
      void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy - uFrac, position.z + groundAt(position.xy), 1.0);
      }
      `,
      fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uBreachColor;
      uniform vec3 uBgColor;
      uniform float uTime;
      uniform float uIntroFade;
      uniform float uActivity;
      uniform float uTracerAudioPump; 
      varying float vElevation;
      varying vec2 vUv;
      varying float vCraterDip;
      varying float vLandSignal; 
      varying float vActivityGlow; 
      varying float vTravelingGlow;
      varying float vCraterAudioGlow; 
      varying float vSongGlow;
      varying float vSongKick;
      uniform float uScan;
      uniform vec2 uLayers;
      uniform vec4 uSweep;
      uniform vec2 uCenter;
      uniform float uKick;
      uniform float uThump;
      uniform vec3 uLamp;
      uniform vec3 uHot;
      uniform vec3 uPings[4];
      uniform vec2 uShift;
      uniform vec2 uFrac;

      void main() {
          float lineFrequency = mix(1.75, 1.1, uScan); 
          float val = vElevation * lineFrequency; 
          float rawDf = clamp(fwidth(val), 0.0001, 10.0); 
          float df = clamp(rawDf, 0.01, 0.45); 
          float pixelDist = abs(fract(val - 0.5) - 0.5) / df;
          float greenLine = 1.0 - smoothstep(0.5, 1.5, pixelDist);
          float cliffGlow = smoothstep(0.15, 0.35, rawDf * mix(1.0, 0.6, uScan));
          greenLine = max(greenLine, cliffGlow);
          float landAlpha = smoothstep(0.0, 0.45, vLandSignal);
          float beachGlow = smoothstep(0.0, 0.18, vLandSignal) * (1.0 - smoothstep(0.18, 0.60, vLandSignal));
          greenLine *= mix(landAlpha, smoothstep(0.004, 0.02, rawDf), uScan); 
          vec3 waterColor = uColor * 0.35; 
          vec3 brightBeachColor = uColor * 0.9; 
          vec3 baseSurface = mix(waterColor, uBgColor, landAlpha);
          baseSurface = mix(baseSurface, brightBeachColor, beachGlow);
          // With the HUD off the ground goes black, so only the lines are left.
          baseSurface = mix(baseSurface, uBgColor * 0.5, uScan);
          vec2 ground = (vUv - 0.5) * 800.0 - uFrac;
          vec3 finalColor = mix(baseSurface, uColor, greenLine);

          // One thin red line a bar.
          float kickDist = abs(vSongKick - 0.4) / max(fwidth(vSongKick), 0.0005);
          // The solid is the lamp: it lights the slopes and lines around it, flares on the kick, and the rest falls into the dark.
          vec2 under = ground - uCenter;
          float away = length(under);
          float pool = exp(-away * away / 300.0);
          float spread = exp(-away / 48.0);
          finalColor *= mix(1.0, 0.42 + 0.58 * spread, uScan);
          finalColor = mix(finalColor, uBreachColor * mix(0.45, 1.0, spread), (1.0 - smoothstep(0.7, 1.6, kickDist)) * step(0.05, vSongKick));
          vec3 place = vec3(ground, vElevation);
          vec3 slope = normalize(cross(dFdx(place), dFdy(place)));
          slope *= sign(slope.z + 0.0001);
          float lit = max(0.0, dot(slope, normalize(vec3(-under, 9.0 - vElevation))));
          vec3 lamp = mix(uLamp, uHot, uKick * 0.35);
          float flare = 0.6 + uThump * 0.6;
          finalColor += lamp * lit * pool * flare * 0.22;
          finalColor += lamp * greenLine * pool * flare * 0.75;
          // Taps: the lines turn red where the ring passes.
          if (uPings[0].z < 2.5) for (int i = 0; i < 4; i++) {
              float age = uPings[i].z;
              if (age < 2.5) {
                  float band = exp(-pow((distance(ground, uPings[i].xy) - age * 18.0) / 2.4, 2.0)) * (1.0 - age / 2.5);
                  finalColor = mix(finalColor, uBreachColor * 1.5, clamp(band * 1.6, 0.0, 1.0) * greenLine);
                  finalColor += uBreachColor * band * 0.12;
              }
          }
          // Sweep layer: a beam turns around the sphere, lights the ground it crosses and leaves an afterglow.
          // The rest of the ground dims, so the light has something to stand out from.
          if (uLayers.x > 0.0) {
              vec2 toSpot = ground - uCenter;
              float reach = length(toSpot);
              float turn = fract((atan(toSpot.y * 0.6, toSpot.x) / 6.2831853 + uSweep.x) * uSweep.w * uSweep.z);
              float near = smoothstep(2.0, 7.0, reach);
              float trail = pow(1.0 - turn, mix(14.0, 1.1, uSweep.y)) * near;
              // How far behind the leading edge this spot is, along the ground.
              float behind = turn / uSweep.z * 6.2831853 * reach;
              float front = exp(-behind / 1.6) * near;
              float wide = 1.0 - smoothstep(0.8, 2.6, pixelDist);
              float lines = mix(greenLine, max(greenLine, wide * step(0.004, rawDf)), trail);
              vec3 hot = mix(uColor, vec3(1.0), 0.65);
              vec3 swept = finalColor * mix(0.4, 1.0, trail);
              swept += mix(uColor * 1.5, hot * 1.9, front) * lines * trail;
              swept += uColor * trail * (0.14 + 0.32 * (1.0 - slope.z)) + hot * front * 0.4;
              finalColor = mix(finalColor, swept, uLayers.x);
          }
          
          vec2 worldUv = vUv + uShift / 800.0;
          float across = worldUv.x + worldUv.y; 
          
          float numTracks = 240.0;
          float trackId = floor(across * numTracks);
          float trackCenter = fract(across * numTracks);
          
          float trackPos = trackId / numTracks - (uShift.x + uShift.y) / 800.0;
          float centerBias = smoothstep(0.0, 1.0, 1.0 - abs(trackPos - 0.5) * 2.0);
          float threshold = 0.65 - (centerBias * 0.6); 
          float isActiveTrack = step(threshold, fract(sin(trackId * 12.9898) * 43758.5453));
          
          float along = mod(worldUv.x - worldUv.y + 1.0, 2.0) - 1.0;
          float speed = 0.035;
          float trackPhase = fract(sin(trackId * 78.39) * 43758.5453);
          float progress1 = fract(uTime * speed + trackPhase) * 4.0 - 2.0; 
          float progress2 = fract(uTime * speed + trackPhase + 0.5) * 4.0 - 2.0; 
          float distToHead1 = progress1 - along;
          float distToHead2 = progress2 - along;
          float tail = max(smoothstep(0.8, 0.0, distToHead1) * step(0.0, distToHead1), smoothstep(0.8, 0.0, distToHead2) * step(0.0, distToHead2));
          float head = max(smoothstep(0.015, 0.0, distToHead1) * step(0.0, distToHead1), smoothstep(0.015, 0.0, distToHead2) * step(0.0, distToHead2));
          float px = fwidth(across * numTracks); 
          float thickness = mix(px * (1.0 + uActivity * 1.5), px * (4.0 + uActivity * 4.0), head);
          float isLaserLine = smoothstep(thickness + px, thickness - px, abs(trackCenter - 0.5));
          
          float beam = isLaserLine * isActiveTrack; 
          
          vec3 redTracer = uBreachColor;
          
          float audioBoost = 1.0 + (uTracerAudioPump * 2.0); 
          
          float tailPulse = (3.0 + (uActivity * 6.0)) * audioBoost;
          float headPulse = (8.0 + (uActivity * 12.0)) * audioBoost; 
          tailPulse = mix(tailPulse, 0.55, uScan);
          headPulse = mix(headPulse, 1.1, uScan);
          
          finalColor = mix(finalColor, redTracer * tailPulse, beam * tail);
          finalColor = mix(finalColor, redTracer * headPulse, beam * head);

          finalColor += uColor * (vActivityGlow * 0.10 + vTravelingGlow * 0.6) * mix(1.0, greenLine, uScan);

          finalColor += uColor * vSongGlow * (0.22 + greenLine * 1.3) * (1.0 - uScan);

          vec3 flashColor = uColor * 2.5; 
          finalColor += flashColor * vCraterAudioGlow * (1.0 - uScan);

          finalColor *= (0.955 + 0.045 * sin(uTime * 142.5));
          
          float depthFade = mix(0.4, 1.0, smoothstep(-35.0, 20.0, vElevation));
          finalColor *= depthFade;
          
          float craterShadow = 1.0 - (smoothstep(0.0, 20.0, vCraterDip) * 0.6);
          finalColor *= craterShadow;
          
          float uvDistFromCenter = distance(vUv, vec2(0.5));
          float alphaFade = 1.0 - smoothstep(0.35, 0.5, uvDistFromCenter);
          
          gl_FragColor = vec4(finalColor, alphaFade * uIntroFade);
      }
      `,
      transparent: true,
      depthWrite: true,
      depthTest: true
    };
  }, [seedX, seedY, waveRadii, waveIntensities, song])

  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.material.uniforms.uSeedX.value = Math.random() * 1000.0;
      meshRef.current.material.uniforms.uSeedY.value = Math.random() * 1000.0;
    }
  }, [displacementTexture])

  useEffect(() => {
    if (meshRef.current) {
      const colorArray = [
        parseInt(activeTheme.infilAlt.slice(1, 3), 16) / 255,
        parseInt(activeTheme.infilAlt.slice(3, 5), 16) / 255,
        parseInt(activeTheme.infilAlt.slice(5, 7), 16) / 255
      ];
      meshRef.current.material.uniforms.uColor.value = colorArray;

      if (meshRef.current.material.uniforms.uBreachColor) {
        const breachArray = [
          parseInt(activeTheme.breach.slice(1, 3), 16) / 255,
          parseInt(activeTheme.breach.slice(3, 5), 16) / 255,
          parseInt(activeTheme.breach.slice(5, 7), 16) / 255
        ];
        meshRef.current.material.uniforms.uBreachColor.value = breachArray;
        meshRef.current.material.uniforms.uHot.value = kickColor(activeTheme);
      }
    }
  }, [activeTheme.infilAlt, activeTheme.breach])

  useFrame((state, delta) => {
    if (!meshRef.current || !groupRef.current) return
    const { kickData } = useMagiStore.getState()

    const currentEnergy = kickData && kickData.length > 2 ? (kickData[2] || 0) / 255 : 0;
    const flux = Math.max(0, currentEnergy - previousEnergy.current);
    previousEnergy.current = currentEnergy;

    let kickTrigger = false;

    if (flux > 0.05 && currentEnergy > 0.15) {
      if (state.clock.elapsedTime - lastWaveTime.current > 0.22) {
        kickTrigger = true;
        impactEnvelope.current = 0.08;
        glowEnvelope.current = 0.70;

        waveIndex.current = (waveIndex.current + 1) % 3;
        const axis = waveIndex.current === 0 ? 'x' : waveIndex.current === 1 ? 'y' : 'z';
        waveRadii[axis] = 0.0;
        waveIntensities[axis] = 1.0;
        lastWaveTime.current = state.clock.elapsedTime;
      }
    }

    if (!kickTrigger) {
      impactEnvelope.current = impactEnvelope.current * Math.exp(-6.0 * delta);
      glowEnvelope.current = glowEnvelope.current * Math.exp(-4.0 * delta);
    }

    const isOpening = impactEnvelope.current > smoothedImpact.current;
    const easeSpeed = isOpening ? 15.0 : 3.5;
    smoothedImpact.current = THREE.MathUtils.lerp(smoothedImpact.current, impactEnvelope.current, 1.0 - Math.exp(-easeSpeed * delta));
    const glowEaseSpeed = isOpening ? 10.0 : 2.5;
    smoothedGlow.current = THREE.MathUtils.lerp(smoothedGlow.current, glowEnvelope.current, 1.0 - Math.exp(-glowEaseSpeed * delta));

    waveRadii.x += 1.5;
    waveRadii.y += 1.5;
    waveRadii.z += 1.5;
    waveIntensities.x *= Math.exp(-0.15 * delta);
    waveIntensities.y *= Math.exp(-0.15 * delta);
    waveIntensities.z *= Math.exp(-0.15 * delta);

    if (!prefersReducedMotion) {
      const scanning = useScanner.getState()
      const { uniforms } = meshRef.current.material
      // The view pulls back with the HUD off, to take in more of the landscape.
      const zoom = scanning.on ? 22 : 34
      if (Math.abs(state.camera.zoom - zoom) > 0.01) {
        state.camera.zoom += (zoom - state.camera.zoom) * damp(2.2, delta)
        state.camera.updateProjectionMatrix()
      }
      const { sweep, wave } = scanning.options
      uniforms.uSweep.value.x = (uniforms.uSweep.value.x + sweep.speed * (sweep.reverse ? -1 : 1) * delta) % 1
      uniforms.uSweep.value.y = sweep.width
      uniforms.uSweep.value.z = sweep.beams
      uniforms.uSweep.value.w = sweep.reverse ? -1 : 1
      const angle = THREE.MathUtils.degToRad(wave.direction)
      uniforms.uWave.value.x += wave.speed * delta
      uniforms.uWave.value.y = wave.height
      uniforms.uWave.value.z = Math.cos(angle) / wave.size
      uniforms.uWave.value.w = Math.sin(angle) / wave.size
      song.update(delta)
      uniforms.uSongHead.value = song.head
      const { uLayers, uPings, uCenter } = uniforms
      ;['sweep', 'wave'].forEach((name, i) => {
        const target = scanning.on && scanning.layers[name] ? 1 : 0
        const next = uLayers.value.getComponent(i) + (target - uLayers.value.getComponent(i)) * (1 - Math.exp(-4 * delta))
        uLayers.value.setComponent(i, target === 0 && next < 0.01 ? 0 : next)
      })
      uniforms.uLow.value += ((song.now[0] + song.now[1] + song.now[2]) / 3 - uniforms.uLow.value) * (1 - Math.exp(-6 * delta))
      // The flat-ground point drawn at a spot on the screen.
      song.unproject = (x, y) => {
        const { width, height } = state.size
        const ray = (z) => meshRef.current.worldToLocal(new THREE.Vector3(x / width * 2 - 1, 1 - y / height * 2, z).unproject(state.camera))
        const a = ray(-0.5)
        const b = ray(0.5)
        return a.lerp(b, a.z / (a.z - b.z))
      }
      if (scannerInput.sphere) {
        const center = song.unproject(scannerInput.sphere.x, scannerInput.sphere.y + scannerInput.sphere.r)
        uCenter.value.set(center.x, center.y)
      }
      uPings.value.forEach((ping, i) => {
        const from = song.pings[i]
        if (from) ping.set(from.x - drive.pan.x, from.y - drive.pan.y, performance.now() / 1000 - from.t)
      })
      uniforms.uScan.value += ((scanning.on ? 1 : 0) - uniforms.uScan.value) * (1 - Math.exp(-3 * delta))
      song.project = (x, y, z) => {
        const point = meshRef.current.localToWorld(new THREE.Vector3(x, y, z)).project(state.camera)
        return { x: (point.x + 1) / 2 * window.innerWidth, y: (1 - point.y) / 2 * window.innerHeight }
      }
      uniforms.uSongAmount.value = song.amount
      uniforms.uKick.value = song.now[BANDS]
      uniforms.uThump.value = song.thump
      uniforms.uHasImage.value = displacementTexture ? 1 : 0
      uniforms.uSongWidth.value = Math.max(8, state.size.width / state.camera.zoom * 0.55)
    }

    meshRef.current.material.uniforms.uTime.value = state.clock.elapsedTime;
    meshRef.current.material.uniforms.uAudioImpact.value = smoothedImpact.current;
    meshRef.current.material.uniforms.uAudioGlow.value = smoothedGlow.current;

    const normalizedPump = Math.min(1.0, impactEnvelope.current * 8.0);
    meshRef.current.material.uniforms.uTracerAudioPump.value = normalizedPump;

    meshRef.current.material.uniforms.uGravityRadius.value = displacementTexture ? useMagiStore.getState().gravityRadius : 0;
    meshRef.current.material.uniforms.uDisplacement.value = displacementTexture
    meshRef.current.material.uniforms.uIntroFade.value = Math.min(1.0, meshRef.current.material.uniforms.uIntroFade.value + 0.003);

    const isHoveringUi = document.body.classList.contains('hovering-ui');

    // Next to the sphere the two react together. On other pages the middle of the window is the target.
    const isMouse = scannerInput.kind === 'mouse' && !isHoveringUi;
    const px = isMouse ? (scannerInput.x / window.innerWidth) * 2 - 1 : 0;
    const py = isMouse ? -(scannerInput.y / window.innerHeight) * 2 + 1 : 0;
    let targetActivity = 0;
    if (scannerInput.sphere) targetActivity = isHoveringUi ? 0 : scannerInput.level;
    else if (isMouse) targetActivity = falloff(Math.hypot(px, py), 0.25, 0.7);

    smoothedActivity.current += (targetActivity - smoothedActivity.current) * damp(8, delta);
    meshRef.current.material.uniforms.uActivity.value = smoothedActivity.current;

    // Tipping toward the top would hide the crater under the solid behind its own front edge.
    const crater = Math.max(useScanner.getState().on ? 1 : 0, song.amount);
    const targetGroupX = isCoarsePointer ? 0 : (py * (py > 0 ? -0.3 + 0.26 * crater : -0.3));
    const targetGroupY = isCoarsePointer ? 0 : (px * 0.3);

    groupRef.current.rotation.x += (targetGroupX - groupRef.current.rotation.x) * 0.02;
    groupRef.current.rotation.y += (targetGroupY - groupRef.current.rotation.y) * 0.02;
    const targetMeshX = -1.2;
    meshRef.current.rotation.x += (targetMeshX - meshRef.current.rotation.x) * 0.006;
  })

  return (
    <group ref={groupRef}>
      <mesh ref={meshRef} position={[0, -10, -25]} frustumCulled={false}>
        {isCoarsePointer ? <primitive object={phoneTerrain} attach="geometry" /> : <planeGeometry args={[800, 800, 512, 512]} />}
        <shaderMaterial args={[shaderArgs]} extensions={{ derivatives: true }} />
        <Drive terrain={meshRef} uniforms={shaderArgs.uniforms} color={activeTheme.breach} />
      </mesh>
    </group>
  )
}

function TopologyGrid({ frameRef, centered }) {
  const meshRef = useRef()
  const groupRef = useRef()
  const matRef = useRef()
  const setSphereScale = useMagiStore((state) => state.setSphereScale)
  const setSphereActivity = useMagiStore((state) => state.setSphereActivity)

  const theme = useMagiStore((state) => state.theme)
  const displacementTexture = useMagiStore((state) => state.displacementTexture)
  const shapeIndex = useMagiStore((state) => state.shapeIndex)

  const activeTheme = {
    infil: theme?.infil || '#FFB000',
    infilAlt: theme?.infilAlt || '#42ea96',
    breach: theme?.breach || '#FF3333'
  };

  const colorActivity = useRef(0)
  const placed = useRef(null)

  const highThreshold = useRef(0.15)
  const impactLerp = useRef(0)
  const glowLerp = useRef(0)
  const lastHitTime = useRef(0)

  // The frame the sphere belongs in, and the canvas it is drawn on. With the HUD off on a phone the
  // canvas covers the whole screen, so the sphere can move and distort without being cut off.
  const spinRef = useRef()
  const spin = useRef({ x: 0, y: 0 })
  const offset = useRef({ x: 0, y: 0 })
  const float = useRef({ x: 0, y: 0 })

  useEffect(() => () => { scannerInput.sphere = null; scannerInput.level = 0 }, [])

  const activeEmissive = useMemo(() => new THREE.Color(activeTheme.breach), [activeTheme.breach])
  const idleEmissive = useMemo(() => new THREE.Color(activeTheme.infilAlt), [activeTheme.infilAlt])

  const stripeTexture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 4
    canvas.height = 1024
    const ctx = canvas.getContext('2d')

    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, 4, 1024)

    ctx.fillStyle = '#ffffff'
    const numRings = 12;
    const thickness = 10;
    for (let i = 0; i < numRings; i++) {
      ctx.fillRect(0, Math.floor((i / numRings) * 1024), 4, thickness)
    }

    const tex = new THREE.CanvasTexture(canvas)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.magFilter = THREE.NearestFilter
    tex.minFilter = THREE.NearestFilter
    return tex
  }, [])

  useFrame((state, rawDelta) => {
    if (!meshRef.current || !matRef.current || !groupRef.current) return

    meshRef.current.rotation.order = 'YXZ';
    groupRef.current.rotation.order = 'YXZ';
    const delta = Math.min(rawDelta, 0.1);
    const now = performance.now();

    // Fit the sphere to its frame, and work out where it is on screen.
    const canvas = state.gl.domElement.getBoundingClientRect();
    const frame = centered || !frameRef.current ? canvas : frameRef.current.getBoundingClientRect();
    const targetZoom = THREE.MathUtils.clamp(Math.min(frame.width, frame.height) / 4.3, 46, 80) * (useScanner.getState().on ? 0.62 : 0.92);
    const camera = state.camera;
    if (Math.abs(targetZoom - camera.zoom) > 0.05) {
      camera.zoom += (targetZoom - camera.zoom) * (placed.current ? damp(2.2, delta) : 1);
      camera.updateProjectionMatrix();
    }
    const canvasX = canvas.left + canvas.width / 2;
    const canvasY = canvas.top + canvas.height / 2;
    const home = { x: frame.left + frame.width / 2 - canvasX, y: frame.top + frame.height / 2 - canvasY };
    if (!placed.current) {
      offset.current = home;
      placed.current = { width: canvas.width, height: canvas.height, x: canvasX, y: canvasY };
    } else if (Math.abs(placed.current.height - canvas.height) > 1 || Math.abs(placed.current.width - canvas.width) > 1) {
      // The canvas was resized: keep the sphere where it was on screen, then let it glide.
      offset.current = { x: offset.current.x + placed.current.x - canvasX, y: offset.current.y + placed.current.y - canvasY };
      placed.current.width = canvas.width;
      placed.current.height = canvas.height;
    }
    placed.current.x = canvasX;
    placed.current.y = canvasY;
    offset.current.x += (home.x - offset.current.x) * damp(5, delta);
    offset.current.y += (home.y - offset.current.y) * damp(5, delta);

    const input = scannerInput;
    const radius = 1.5 * camera.zoom;
    if (!input.sphere) input.sphere = { x: 0, y: 0, r: radius };
    input.sphere.x = canvasX + offset.current.x;
    input.sphere.y = canvasY + offset.current.y;
    input.sphere.r = radius;

    const { audioData } = useMagiStore.getState()
    let highMax = 0;
    if (audioData && audioData.length > 0) {
      for (let i = 40; i < 120; i++) {
        if (audioData[i] > highMax) highMax = audioData[i];
      }
    }
    const highRaw = highMax / 255;

    let hitTrigger = 0;
    if (highRaw > highThreshold.current && highRaw > 0.15) {
      const transient = highRaw - highThreshold.current;
      let rawHit = Math.pow(transient * 12.0, 1.2);

      rawHit = Math.min(1.0, rawHit) * 0.8;

      if (rawHit > 0.2 && state.clock.elapsedTime - lastHitTime.current > 0.3) {
        hitTrigger = rawHit;
        highThreshold.current = highRaw * 1.2;
        lastHitTime.current = state.clock.elapsedTime;
      }
    }
    highThreshold.current = Math.max(0.15, highThreshold.current * 0.94);

    impactLerp.current += (hitTrigger - impactLerp.current) * (hitTrigger > 0 ? 0.6 : 0.06);
    glowLerp.current += (hitTrigger - glowLerp.current) * (hitTrigger > 0 ? 0.5 : 0.05);

    // How close the pointer is to the sphere itself, in sphere radii.
    const fromX = (input.x - input.sphere.x) / radius;
    const fromY = -(input.y - input.sphere.y) / radius;
    const reach = Math.hypot(fromX, fromY);
    const isTouch = input.kind === 'touch';
    let engaged = 0;
    if (isTouch) engaged = input.down || now < input.holdUntil ? falloff(reach, 1.3, 2.2) : 0;
    else if (input.kind === 'mouse') engaged = falloff(reach, 1.5, 4.2);

    // Quick to wake up. After a touch it settles over a couple of seconds.
    const settle = isTouch ? 1.6 : 6;
    input.level += (engaged - input.level) * damp(engaged > input.level ? 16 : settle, delta);
    const mouseExcitement = input.level < 0.002 ? 0 : input.level;
    const px = THREE.MathUtils.clamp(fromX / (isTouch ? 1.5 : 4.2), -1, 1);
    const py = THREE.MathUtils.clamp(fromY / (isTouch ? 1.5 : 4.2), -1, 1);

    // A finger on the sphere rolls it like a trackball, and it keeps rolling after letting go.
    if (input.grabbed && (input.dx || input.dy)) {
      const turnY = input.dx / radius;
      const turnX = input.dy / radius;
      const blend = damp(25, delta);
      spin.current.x += (turnX / delta - spin.current.x) * blend;
      spin.current.y += (turnY / delta - spin.current.y) * blend;
      rollSphere(spinRef.current, turnX, turnY);
    } else {
      if (!input.down) rollSphere(spinRef.current, spin.current.x * delta, spin.current.y * delta);
      const drag = 1 - damp(input.down ? 12 : 1.4, delta);
      spin.current.x *= drag;
      spin.current.y *= drag;
    }
    input.dx = 0;
    input.dy = 0;

    const activity = Math.min(1.0, mouseExcitement + impactLerp.current);
    const glowActivity = Math.min(1.0, mouseExcitement + glowLerp.current);

    if (setSphereActivity) {
      setSphereActivity(activity);
    }

    meshRef.current.rotation.x += 0.18 * delta;
    meshRef.current.rotation.y += 0.3 * delta;

    // Space left around the sphere, so it never leans or swells past the edge of its canvas.
    const room = Math.max(0, Math.min(canvas.width, canvas.height) / camera.zoom / 2 - 1.65);
    const reachable = Math.min(1, room / 1.6);

    const lean = mouseExcitement * (isTouch ? 0.35 : 1);
    const drift = 1 - mouseExcitement;
    const time = state.clock.elapsedTime;
    const targetX = -0.2 + Math.sin(time * 0.2) * 0.05 * drift - (py * 1.5 * lean);
    const targetY = Math.cos(time * 0.15) * 0.05 * drift + (px * 2.5 * lean);
    const parallaxX = px * mouseExcitement * reachable;
    const parallaxY = py * mouseExcitement * reachable;

    const follow = damp(mouseExcitement > 0.05 ? 7 : 3, delta);
    groupRef.current.rotation.x += (targetX - groupRef.current.rotation.x) * follow;
    groupRef.current.rotation.y += (targetY - groupRef.current.rotation.y) * follow;

    const hoverY = Math.sin(time * 1.2) * 0.25 * Math.min(1, room / 0.5);
    float.current.x += (parallaxX - float.current.x) * follow;
    float.current.y += (parallaxY + hoverY - float.current.y) * follow;
    groupRef.current.position.x = float.current.x + offset.current.x / camera.zoom;
    groupRef.current.position.y = float.current.y + glassBounce.y * Math.min(1, reachable + 0.2) - offset.current.y / camera.zoom;

    const targetScale = 1.0 + (impactLerp.current * 0.3) + (activity * 0.1);

    meshRef.current.scale.x += (targetScale - meshRef.current.scale.x) * damp(17, delta);
    meshRef.current.scale.y = meshRef.current.scale.x;
    meshRef.current.scale.z = meshRef.current.scale.x;
    setSphereScale(meshRef.current.scale.x)

    if (matRef.current) {
      colorActivity.current += (glowActivity - colorActivity.current) * damp(12, delta);
      const colorBlend = Math.min(1.0, colorActivity.current * 4.0);
      matRef.current.emissive.copy(idleEmissive).lerp(activeEmissive, colorBlend);

      const targetDistort = 0.1 + ((impactLerp.current * 2.5) + (activity * 0.9)) * (0.3 + 0.7 * reachable);
      const targetSpeed = 2.0 + (impactLerp.current * 20.0) + (activity * 6.0);

      matRef.current.distort += (targetDistort - matRef.current.distort) * damp(17, delta);
      matRef.current.speed += (targetSpeed - matRef.current.speed) * damp(17, delta);

      const baseIntensity = 0.5 + (glowActivity * 0.5);
      const humAmplitude = 0.1;

      matRef.current.emissiveIntensity = baseIntensity + humAmplitude * Math.sin(state.clock.elapsedTime * 150.0);
    }
  })

  const geometries = [
    <sphereGeometry key="0" args={[1.5, 64, 48]} />,
    <boxGeometry key="1" args={[2.0, 2.0, 2.0, 32, 32, 32]} />,
    <tetrahedronGeometry key="2" args={[2.0, 0]} />,
    <octahedronGeometry key="3" args={[2.0, 0]} />,
    <dodecahedronGeometry key="4" args={[1.8, 0]} />,
    <icosahedronGeometry key="5" args={[1.8, 0]} />
  ];

  return (
    <group ref={groupRef}>
      <group ref={spinRef}>
        <mesh ref={meshRef}>
          {geometries[shapeIndex]}

          <MeshDistortMaterial
            ref={matRef}
            color="#090A0C"
            emissiveIntensity={1.0}
            speed={4}
            distort={0.4}
            wireframe={false}
            emissiveMap={stripeTexture}
            transparent={true}
            opacity={1.0}
            roughness={1.0}
            metalness={0.0}
            envMapIntensity={0.0}
            toneMapped={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <Glass shape={shapeIndex} source={meshRef} coarse={isCoarsePointer} />
      </group>
    </group>
  )
}

function DataTicker() {
  const tickerRef = useRef(null);

  const strings = [
    "GRAPHIC DESIGN \u00A0\u2022\u00A0 ART DIRECTION \u00A0\u2022\u00A0 2D \u00A0\u2022\u00A0 3D \u00A0\u2022\u00A0 SOUND \u00A0\u2022\u00A0 GRAPHIC DESIGN \u00A0\u2022\u00A0 ART DIRECTION \u00A0\u2022\u00A0 2D \u00A0\u2022\u00A0 3D \u00A0\u2022\u00A0 SOUND \u00A0\u2022\u00A0 ",
    "GRAPHIC DESIGN \u00A0\u2022\u00A0 ART DIRECTION \u00A0\u2022\u00A0 2D \u00A0\u2022\u00A0 3D \u00A0\u2022\u00A0 SOUND \u00A0\u2022\u00A0 GRAPHIC DESIGN \u00A0\u2022\u00A0 ART DIRECTION \u00A0\u2022\u00A0 2D \u00A0\u2022\u00A0 3D \u00A0\u2022\u00A0 SOUND \u00A0\u2022\u00A0 ",
    "GRAPHIC DESIGN \u00A0\u2022\u00A0 ART DIRECTION \u00A0\u2022\u00A0 2D \u00A0\u2022\u00A0 3D \u00A0\u2022\u00A0 SOUND \u00A0\u2022\u00A0 GRAPHIC DESIGN \u00A0\u2022\u00A0 ART DIRECTION \u00A0\u2022\u00A0 2D \u00A0\u2022\u00A0 3D \u00A0\u2022\u00A0 SOUND \u00A0\u2022\u00A0 "
  ];

  const [text, setText] = useState(strings[0]);

  useGSAP(() => {
    if (prefersReducedMotion) return;
    gsap.to(tickerRef.current, { xPercent: -50, ease: "none", duration: 30, repeat: -1 })
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const chars = "!<>-_\\/[]{}==+*^?#________"; let currentIndex = 0; let scrambleInterval;
    const scramble = () => {
      currentIndex = (currentIndex + 1) % strings.length; const target = strings[currentIndex]; let revealOrder = Array.from({ length: target.length }, (_, i) => i).sort(() => Math.random() - 0.5); let resolvedCount = 0; let tickCount = 0;
      clearInterval(scrambleInterval); scrambleInterval = setInterval(() => { tickCount++; if (tickCount % 2 === 0) resolvedCount++; const resolvedIndices = new Set(revealOrder.slice(0, resolvedCount)); setText(() => target.split("").map((char, index) => { if (resolvedIndices.has(index)) return target[index]; return chars[Math.floor(Math.random() * chars.length)]; }).join("")); if (resolvedCount >= target.length) clearInterval(scrambleInterval); }, 15);
    };

    let masterLoop;
    const ignitionPrimer = setTimeout(() => {
      scramble();
      masterLoop = setInterval(scramble, 15000);
    }, 3000);

    return () => {
      clearTimeout(ignitionPrimer);
      clearInterval(masterLoop);
      clearInterval(scrambleInterval);
    };
  }, []);

  return (
    <div className="flex-1 min-w-0 overflow-hidden py-1 lg:py-1.5 select-none flex items-center whitespace-nowrap">
      <div ref={tickerRef} className="font-mono text-xs lg:text-sm text-infil tracking-widest uppercase flex items-center">
        <span>{text.repeat(3)}</span><span>{text.repeat(3)}</span>
      </div>
    </div>
  )
}

// Appears on every page once music has played, so it can be paused without going back to Home.
// The tap area reaches past the bar's edges to stay finger-sized.
function MusicButton() {
  const { playing, current, toggle } = usePlayer()
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={playing ? 'Pause music' : 'Play music'}
      className="relative shrink-0 self-stretch flex items-center gap-2 px-3 bg-infil text-[#090A0C] font-mono font-bold text-xs lg:text-sm tracking-widest uppercase whitespace-nowrap before:absolute before:-inset-y-2 before:inset-x-0"
    >
      <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
        {playing ? <path d="M1 0h4v12H1zM7 0h4v12H7z" /> : <path d="M1 0l11 6-11 6z" />}
      </svg>
      <span className="!text-[#090A0C]">{playing ? 'Pause' : 'Play'}<span className="hidden md:inline !text-[#090A0C]"> {TRACKS[current].name}</span></span>
    </button>
  )
}

function StatusBar() {
  const started = usePlayer((state) => state.started)
  return (
    <div className={`w-full border-t border-b border-infil bg-[#090A0C] shadow-infil shrink-0 flex items-center ${started ? '' : '[@media(max-height:500px)]:hidden'}`}>
      <DataTicker />
      {started && <MusicButton />}
    </div>
  )
}

function TerminalPanel({ title, children, flexClass = "shrink-0", footer = null }) {
  return (
    <div className={`border border-infil flex flex-col p-3 bg-[#090A0C] w-full ${flexClass}`}>
      <h2 className="font-mono text-[12px] md:text-[13px] font-bold tracking-widest uppercase text-infil leading-none pb-2.5 shrink-0">
        {title}
      </h2>
      <div className="h-[1px] w-full bg-infil mb-3.5 shadow-infil-tight shrink-0"></div>

      <div className="font-sans text-[14px] md:text-[15px] text-[#E0E0E0] leading-relaxed flex-1 min-h-0 flex flex-col w-full">
        {children}
      </div>
      {footer && (
        <div className="pt-2 mt-auto shrink-0 border-t border-infil/30 mt-2">
          {footer}
        </div>
      )}
    </div>
  );
}

function Navigation({ bar = false }) {
  const location = useLocation();
  const isHome = location.pathname === '/';

  const navClass = `flex items-center justify-center uppercase font-sans font-bold tracking-widest transition-colors duration-100 whitespace-nowrap flex-1 bg-[#090A0C] border-infil hud-btn ${bar ? 'min-h-[44px] text-[13px]' : 'px-2 py-1 text-xs lg:text-sm border md:min-h-0'}`

  return (
    <nav className={`flex flex-row animate-crt-flicker relative z-50 w-full ${bar ? 'divide-x divide-infil' : 'mb-1 lg:mb-2 gap-2 lg:gap-3'}`}>
      {isHome ? (
        <NavLink to="/archive" className={navClass}>Projects<span className="hidden sm:inline"> // Archive</span></NavLink>
      ) : (
        <NavLink to="/" className={navClass}>Home<span className="hidden sm:inline"> // Telemetry</span></NavLink>
      )}
      <a href={`mailto:${CONTACT_EMAIL}`} className={navClass}>Contact<span className="hidden sm:inline"> // Quotes</span></a>
    </nav>
  )
}

const NETWORK_LINKS = [
  ['LinkedIn', LINKEDIN_URL],
  ['Instagram', 'https://www.instagram.com/designbyraido/'],
  ['3D Projects', 'https://www.artstation.com/raidosounds'],
  ['Music', 'https://raidosounds.bandcamp.com/'],
]

function ProfileLinks({ className = '' }) {
  const links = [['Resume', RESUME_PATH], ['LinkedIn', LINKEDIN_URL]]
  return (
    <div className={`gap-2 ${className}`}>
      {links.map(([label, href]) => (
        <a key={label} href={href} target="_blank" rel="noreferrer" className="flex-1 md:flex-none flex items-center justify-center min-h-[44px] md:min-h-0 px-3 py-1 border border-infil bg-[#090A0C] font-mono font-bold text-xs lg:text-sm tracking-widest uppercase whitespace-nowrap transition-colors duration-100 hud-btn">
          {label}
        </a>
      ))}
    </div>
  )
}

function NotFound() {
  useEffect(() => {
    document.title = 'Page not found | Giancarlo Renzi'
    return () => { document.title = DEFAULT_TITLE }
  }, [])

  return (
    <section className="flex-1 flex flex-col items-center justify-center gap-5 px-6 text-center bg-[#090A0C]/90 border border-breach shadow-breach pointer-events-auto">
      <h2 className="font-orbitron font-black text-3xl md:text-5xl tracking-[0.14em] text-breach">NO SIGNAL</h2>
      <p className="font-body text-[15px] md:text-base text-[#E0E0E0] max-w-sm">There's nothing at this address. The projects are all still here, though.</p>
      <div className="flex flex-wrap justify-center gap-2">
        {[['[ PROJECTS ]', '/archive'], ['[ HOME ]', '/']].map(([label, to]) => (
          <Link key={to} to={to} className="flex items-center min-h-[44px] px-4 border border-infil font-mono font-bold text-xs tracking-widest hud-btn">{label}</Link>
        ))}
      </div>
    </section>
  )
}

function BackgroundFadeOverlay() {
  const location = useLocation();
  const isArchive = location.pathname.startsWith('/archive');

  return (
    <div
      className={`absolute inset-0 bg-[#090A0C] pointer-events-none transition-opacity duration-1000 ease-in-out ${isArchive ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}

function Home({ uiVisible, setUiVisible }) {
  const [isMouseIdle, setIsMouseIdle] = useState(false);
  const [hasManuallyDisabled, setHasManuallyDisabled] = useState(false);

  const [sidebarScrollbarVisible, setSidebarScrollbarVisible] = useState(true);
  const [hasScrolled, setHasScrolled] = useState(false);
  const [canScroll, setCanScroll] = useState(false);
  const pageRef = useRef(null);
  const frameRef = useRef(null);

  // Below xl, hiding the HUD hands the sphere the whole screen. The switch waits for the panels to
  // fade out, and on the way back for the sphere to return to its frame.
  const [fullScreen, setFullScreen] = useState(null);
  const hudHasShown = useRef(false);
  useEffect(() => {
    if (uiVisible) hudHasShown.current = true;
    if (!hudHasShown.current) return;
    const update = () => {
      if (uiVisible || window.innerWidth >= 1280) return setFullScreen(null);
      const frame = frameRef.current.getBoundingClientRect();
      setFullScreen({ left: -frame.left - frameRef.current.clientLeft, top: -frame.top - frameRef.current.clientTop, width: window.innerWidth, height: window.innerHeight });
    };
    const timer = setTimeout(update, uiVisible ? 900 : 800);
    window.addEventListener('resize', update);
    return () => { clearTimeout(timer); window.removeEventListener('resize', update); };
  }, [uiVisible]);
  const sidebarRef = useRef(null);
  const sidebarScrollTimeoutRef = useRef(null);

  const handleSidebarScroll = (e) => {
    setSidebarScrollbarVisible(true);
    if (sidebarScrollTimeoutRef.current) clearTimeout(sidebarScrollTimeoutRef.current);
    sidebarScrollTimeoutRef.current = setTimeout(() => {
      setSidebarScrollbarVisible(false);
    }, 6000);

    if (e && e.target) {
      if (e.target.scrollTop > 20) {
        setHasScrolled(true);
      } else {
        setHasScrolled(false);
      }
    }
  };

  useEffect(() => {
    handleSidebarScroll();
    return () => {
      if (sidebarScrollTimeoutRef.current) clearTimeout(sidebarScrollTimeoutRef.current);
    };
  }, []);

  // Below xl the whole page scrolls; from xl up only the sidebar does.
  useEffect(() => {
    const measure = () => setCanScroll([pageRef.current, sidebarRef.current].some((el) => el && el.scrollHeight - el.clientHeight > 40));
    const observer = new ResizeObserver(measure);
    [pageRef.current, sidebarRef.current, ...sidebarRef.current.children].forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!uiVisible) pageRef.current.scrollTo({ top: 0, behavior: 'smooth' });
  }, [uiVisible]);

  useEffect(() => {
    let timeoutId;
    // How long the scanner controls stay up. A finger needs longer to reach the next button.
    const wait = window.matchMedia('(pointer: coarse)').matches ? 3000 : 2000;
    const handleActivity = (e) => {
      // Browsers also report a move when the page changes under a pointer that is still.
      if (e.type === 'mousemove' && !e.movementX && !e.movementY) return;
      setIsMouseIdle(false);
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => setIsMouseIdle(true), wait);
    };
    // Not the keyboard: steering with keys keeps the screen clear.
    window.addEventListener('mousemove', handleActivity);
    window.addEventListener('mousedown', handleActivity);
    window.addEventListener('touchstart', handleActivity, { passive: true });
    window.addEventListener('touchmove', handleActivity, { passive: true });
    timeoutId = setTimeout(() => setIsMouseIdle(true), wait);

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('touchmove', handleActivity);
      clearTimeout(timeoutId);
    };
  }, []);

  return (
    <div className="flex-1 h-full relative z-10 pointer-events-none min-h-0">

      {!uiVisible && hasManuallyDisabled && <Scanner idle={isMouseIdle} onExit={() => setUiVisible(true)} />}

      <div ref={pageRef} onScroll={handleSidebarScroll} className={`w-full h-full flex flex-col xl:grid xl:grid-cols-12 gap-2 pointer-events-auto xl:pointer-events-none ${fullScreen ? 'overflow-visible' : 'overflow-y-auto overflow-x-hidden'} xl:overflow-visible custom-scrollbar ${sidebarScrollbarVisible ? 'scrollbar-visible' : ''}`}>

      <section className={`transition-all duration-1000 ease-in-out h-[36vh] min-h-[180px] md:h-[42vh] xl:h-full xl:col-span-8 flex flex-col pointer-events-none relative shrink-0 min-h-0`}>
        <div ref={frameRef} style={{ touchAction: uiVisible ? 'pan-y' : 'none' }} className={`xl:absolute xl:inset-0 flex-1 w-full h-full relative min-h-0 min-w-0 pointer-events-auto transition-colors duration-1000 ease-in-out border ${uiVisible ? 'border-infil' : 'border-transparent'}`}>
          <div className={`absolute ${fullScreen ? (uiVisible ? 'pointer-events-none' : '') : 'inset-0'}`} style={fullScreen || undefined}>
            <SafeCanvas fallback={<ScannerFallback />}><ambientLight intensity={1.0} /><OrthographicCamera makeDefault position={[0, 0, 5]} zoom={80} /><TopologyGrid frameRef={frameRef} centered={!!fullScreen && !uiVisible} /></SafeCanvas>
          </div>
          <div className={`absolute top-2 left-2 lg:top-4 lg:left-4 pointer-events-none transition-all duration-1000 ease-in-out ${uiVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-4'}`}><div className="px-2 py-1 text-infil font-mono text-[10px] lg:text-xs tracking-[0.2em] uppercase">{hasWebGL ? '[ SCANNING TOPOLOGY... ]' : '[ STATIC MODE ]'}</div></div>
        </div>
      </section>

      <section id="telemetry-sidebar" className="w-full xl:col-span-4 flex flex-col shrink-0 xl:shrink xl:h-full xl:min-h-0 relative pointer-events-none">

        <div ref={sidebarRef} onScroll={handleSidebarScroll} className={`flex flex-col gap-2 md:gap-3 transition-all duration-1000 ease-in-out pointer-events-auto w-full xl:h-full xl:min-h-0 xl:overflow-y-auto overflow-x-hidden custom-scrollbar pb-2 xl:pb-0 ${uiVisible ? 'translate-y-0' : 'invisible pointer-events-none translate-y-4'} ${sidebarScrollbarVisible ? 'scrollbar-visible' : ''}`}>

          <TerminalPanel title="OPERATIVE DATA" flexClass={`shrink-0 transition-all duration-700 ease-in-out ${uiVisible ? 'delay-0 opacity-100 translate-x-0' : 'delay-[400ms] opacity-0 translate-x-8'}`}>
            {/* The location line sets the width of this block, and the name is sized to fill it exactly. */}
            <div className="flex flex-col gap-1.5 leading-tight w-fit">
              <div className="[container-type:inline-size] mb-1">
                <span className="block font-orbitron font-black uppercase leading-none text-white whitespace-nowrap text-[9.45cqw]">Giancarlo Renzi</span>
              </div>
              <span className="text-[clamp(13px,3.9vw,15px)] md:text-[16px]">Brand designer and art director</span>
              <span className="flex items-center gap-2 whitespace-nowrap text-[clamp(10px,calc((100vw-100px)/21.6),13px)] md:text-[14px]">
                <img src="/Flag_of_Costa_Rica.svg" alt="" className="w-4 h-[10px] shrink-0" />
                From Costa Rica, based in Albany, NY
              </span>
            </div>
            <span className="mt-5 flex items-center gap-2 leading-tight text-[clamp(10px,calc((100vw-100px)/21.6),13px)] md:text-[14px]" style={{ color: 'var(--theme-infil-alt)' }}>
              <span className="w-2 h-2 shrink-0 animate-pulse" style={{ backgroundColor: 'var(--theme-infil-alt)' }}></span>
              Open to full-time and freelance work
            </span>
            <LinkBlock className="md:hidden mt-3">
              <LinkCell href={RESUME_PATH}>Resume</LinkCell>
              <LinkCell href={LINKEDIN_URL}>LinkedIn</LinkCell>
            </LinkBlock>
          </TerminalPanel>

          <TerminalPanel title="SELECTED WORK" flexClass={`shrink-0 transition-all duration-700 ease-in-out ${uiVisible ? 'delay-[40ms] opacity-100 translate-x-0' : 'delay-[350ms] opacity-0 translate-x-8'}`}>
            <div className="grid grid-cols-2 gap-2 pb-1">
              {SELECTED_WORK.map((project) => (
                <Link key={project.id} to={`/archive/${project.id}`} state={{ fromHome: true }} className="group flex flex-col border border-[#333] hover:border-infil bg-[#050505] transition-colors duration-200">
                  <div className="aspect-[16/10] overflow-hidden border-b border-[#222]">
                    <img src={project.cover} alt="" width="800" height="500" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  </div>
                  <div className="flex flex-col gap-1.5 p-2.5 flex-1">
                    <span className="font-mono text-[12px] font-bold tracking-widest uppercase text-infil">{project.title}</span>
                    <span className="font-mono text-[11px] tracking-wider uppercase text-[#9a9a9a]">{project.facts.role} · {project.facts.year}</span>
                    <p className="font-body text-[13px] leading-snug text-[#E0E0E0]">{project.summary}</p>
                    <span className="mt-auto pt-1 font-mono text-[11px] tracking-widest uppercase text-infil">[ VIEW PROJECT ]</span>
                  </div>
                </Link>
              ))}
            </div>
          </TerminalPanel>

          <TerminalPanel title="BIO" flexClass={`flex flex-col shrink-0 transition-all duration-700 ease-in-out ${uiVisible ? 'delay-75 opacity-100 translate-x-0' : 'delay-300 opacity-0 translate-x-8'}`}>
            <div className="flex flex-col gap-3 tracking-normal font-body">
              <p>I'm a brand designer and art director with ten years of experience. Most of my projects start with an identity and grow into posters, websites, motion, signage or whatever else they need.</p>
              <p>These days I'm the co-founder and art director of OHM, an electronic music and digital arts nonprofit in Albany. I also freelance, and I've worked with studios and clients in Costa Rica, Mexico, Panama and the US.</p>
              <p>I trained as an industrial designer, first at Universidad Veritas in Costa Rica and then at ELISAVA in Barcelona for my Master's. I also make music as Raido.</p>
              <p>Brands I've worked on: Honda, Motorola, Marriott, tiki, The Night Owl, Café Olympia, Kinkara, Nucleo and The Publica.</p>
            </div>
          </TerminalPanel>

          <TerminalPanel title="NETWORK LINKS" flexClass={`shrink-0 transition-all duration-700 ease-in-out ${uiVisible ? 'delay-150 opacity-100 translate-x-0' : 'delay-200 opacity-0 translate-x-8'}`}>
            <LinkBlock>
              {NETWORK_LINKS.map(([label, href]) => (
                <LinkCell key={label} href={href} className="justify-between">{label}<span aria-hidden="true">↗</span></LinkCell>
              ))}
              <CopyEmail className="justify-start" />
            </LinkBlock>
          </TerminalPanel>

          <div className={`flex flex-col sm:flex-row gap-2 w-full shrink-0 mb-0.5 pointer-events-auto transition-all duration-700 ease-in-out ${uiVisible ? 'delay-200 opacity-100 translate-x-0' : 'delay-150 opacity-0 translate-x-8'}`}>
            <a href={RESUME_PATH} target="_blank" rel="noreferrer" className="flex-1 group block focus:outline-none w-full">
              <div className="bg-infil p-[1px] transition-transform duration-100 group-hover:scale-[0.99] h-full" style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}>
                <div className="bg-[#090A0C] py-2.5 md:py-3 px-2 flex items-center justify-center hover:bg-infil transition-colors duration-100 h-full" style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}>
                  <span className="font-mono text-xs md:text-[14px] text-infil hover:text-[#090A0C] font-bold tracking-widest uppercase truncate whitespace-nowrap">[ RESUME ]</span>
                </div>
              </div>
            </a>

            <Link to="/archive" className="flex-1 group block focus:outline-none w-full">
              <div className="bg-breach p-[1px] transition-transform duration-100 group-hover:scale-[0.99] h-full" style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}>
                <div className="bg-[#090A0C] py-2.5 md:py-3 px-2 flex items-center justify-center hover:bg-breach transition-colors duration-100 h-full" style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}>
                  <span className="font-mono text-xs md:text-[14px] text-breach hover:!text-[#090A0C] font-bold tracking-widest uppercase truncate whitespace-nowrap">[ PROJECTS ]</span>
                </div>
              </div>
            </Link>
          </div>

          <TerminalPanel
            title="SOUND AND IMAGE"
            flexClass={`flex flex-col w-full shrink-0 h-[31rem] md:h-[25rem] xl:h-auto xl:flex-1 xl:min-h-[320px] transition-all duration-700 ease-in-out ${uiVisible ? 'delay-300 opacity-100 translate-x-0' : 'delay-75 opacity-0 translate-x-8'}`}
          >
            <div className="uppercase w-full flex flex-col flex-1 min-h-0">
              <DataIngestion uiVisible={uiVisible} />
            </div>
          </TerminalPanel>

          <button
            onClick={() => { setUiVisible(false); setHasManuallyDisabled(true); }}
            className={`w-full shrink-0 min-h-[44px] md:min-h-0 border border-infil p-1.5 md:p-2 text-xs font-mono tracking-widest transition-all duration-700 ease-in-out bg-[#090A0C] focus:outline-none hud-btn ${uiVisible ? 'delay-[400ms] opacity-100 translate-x-0' : 'delay-0 opacity-0 translate-x-8'}`}
          >
            [ DISABLE HUD OVERLAY ]
          </button>

        </div>

      </section>

      </div>

      <div className={`absolute bottom-0 right-0 w-full xl:w-[calc((100%-5.5rem)/3+1.5rem)] h-14 bg-gradient-to-t from-[#090A0C] via-[#090A0C]/80 to-transparent pointer-events-none flex items-end justify-center pb-2 transition-all duration-700 ease-in-out ${uiVisible && canScroll && !hasScrolled ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}>
        <div className="text-infil font-mono text-[11px] tracking-[0.2em] uppercase animate-pulse">
          [ SCROLL \/ ]
        </div>
      </div>

    </div>
  )
}

function ArchiveHUD() {
  const theme = useMagiStore((state) => state.theme)
  const activeArchiveIndex = useMagiStore((state) => state.activeArchiveIndex)
  const expandedProject = useMagiStore((state) => state.expandedProject)

  const numProjects = PROJECTS_DATA.length;
  const radius = 36;
  const center = 48;

  return (
    <div className={`absolute top-10 md:top-8 left-1/2 -translate-x-1/2 z-40 pointer-events-none transition-opacity duration-700 ease-in-out scale-[0.65] md:scale-100 origin-top [@media(max-height:500px)]:hidden ${expandedProject !== null ? 'opacity-0' : 'opacity-100'}`}>
      <svg width="96" height="96" viewBox="0 0 96 96" className="overflow-visible">
        {/* Central solid circle */}
        <circle cx={center} cy={center} r={18} fill={theme.breach} />

        {/* Ring of small circles */}
        {PROJECTS_DATA.map((_, i) => {
          const angle = -Math.PI / 2 + (i / numProjects) * Math.PI * 2;
          const x = center + Math.cos(angle) * radius;
          const y = center + Math.sin(angle) * radius;
          const isActive = i === activeArchiveIndex;

          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={isActive ? 6 : 4.5}
              fill={isActive ? theme.breach : 'transparent'}
              stroke={theme.breach}
              strokeWidth={1.5}
              className="transition-all duration-300 ease-out"
            />
          );
        })}
      </svg>
    </div>
  )
}

const DEFAULT_TITLE = 'Giancarlo Renzi | Visual Designer & Art Director'
const ARCHIVE_VIEW_KEY = 'archiveView'

// Projects that no longer have their own page, so old links still land on the work.
const MOVED_PROJECTS = { 'sav-says': 'other-brands' }

const readArchiveView = () => {
  try {
    return localStorage.getItem(ARCHIVE_VIEW_KEY) === 'index' ? 'index' : 'carousel'
  } catch {
    return 'carousel'
  }
}

function Archive() {
  const expandedProject = useMagiStore((state) => state.expandedProject)
  const setExpandedProject = useMagiStore((state) => state.setExpandedProject)
  const navigate = useNavigate()
  const { projectId } = useParams()
  const location = useLocation()
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768)
  const [isShort, setIsShort] = useState(window.innerHeight < 500)
  // A sideways phone gets a tight lens, or the centered card is a few pixels tall.
  const cameraFov = isShort ? 30 : isMobile ? 42 : 60
  const [view, setView] = useState(readArchiveView)
  const showIndex = !hasWebGL || view === 'index'

  const chooseView = (next) => {
    setView(next)
    try {
      localStorage.setItem(ARCHIVE_VIEW_KEY, next)
    } catch {
      // Remembering the view is a convenience; private windows may block storage.
    }
  }

  // The URL decides which project is open, so project links and the Back button work.
  useEffect(() => {
    const index = projectId ? PROJECTS_DATA.findIndex((p) => p.id === projectId) : -1
    if (projectId && index === -1) {
      const moved = MOVED_PROJECTS[projectId]
      navigate(moved ? `/archive/${moved}` : '/archive', { replace: true })
      return
    }
    const target = index === -1 ? null : index
    if (useMagiStore.getState().expandedProject !== target) {
      if (target !== null) useMagiStore.setState({ activeArchiveIndex: target })
      setExpandedProject(target)
    }
  }, [projectId])

  // Opening or closing a project from the carousel, index, or Return button updates the store; mirror it into the URL.
  const previousExpanded = useRef(expandedProject)
  useEffect(() => {
    if (previousExpanded.current === expandedProject) return
    previousExpanded.current = expandedProject
    const id = expandedProject === null ? undefined : PROJECTS_DATA[expandedProject].id
    if (id !== projectId) navigate(id ? `/archive/${id}` : '/archive')
  }, [expandedProject])

  useEffect(() => {
    document.title = expandedProject === null
      ? 'Projects | Giancarlo Renzi'
      : `${PROJECTS_DATA[expandedProject].title} | Giancarlo Renzi`
  }, [expandedProject])

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768)
      setIsShort(window.innerHeight < 500)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const handleReturn = () => {
    const state = useMagiStore.getState()
    if (state.lightboxMedia !== null) {
      state.setLightboxMedia(null)
    } else if (expandedProject !== null && !location.state?.fromHome) {
      setExpandedProject(null)
    } else {
      navigate('/')
    }
  }

  // Escape backs out one level at a time: viewer, then project.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && (expandedProject !== null || useMagiStore.getState().lightboxMedia !== null)) handleReturn()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  })

  // FIX: Robust cleanup that kills the weird shadow-border glitch
  // If you navigate away while a project is open, forcefully reset the state and theme globally.
  useEffect(() => {
    return () => {
      const state = useMagiStore.getState();
      if (state.expandedProject !== null) {
        state.setExpandedProject(null);
      }
      if (state.lightboxMedia !== null) {
        state.setLightboxMedia(null);
      }
      // Hand the colors back
      state.resetTheme();
      document.title = DEFAULT_TITLE;
    }
  }, [])

  return (
    <section
      onPointerEnter={() => document.body.classList.add('hovering-ui')}
      onPointerLeave={() => document.body.classList.remove('hovering-ui')}
      className="flex-1 w-full h-full flex flex-col min-h-0 border border-breach relative shadow-breach pointer-events-auto"
    >
      <div className="flex-1 bg-[#090A0C] relative overflow-hidden flex items-center justify-center min-h-0" style={{ touchAction: showIndex ? 'auto' : 'none' }}>

        {!showIndex && <ArchiveHUD />}

        {showIndex ? (
          <ArchiveIndex />
        ) : (
          <SafeCanvas key={cameraFov} camera={{ position: [0, 0, 5], fov: cameraFov }} fallback={<ArchiveIndex />}>
            <ambientLight intensity={1.0} />
            <Suspense fallback={null}>
              <ArchiveCylinder />
            </Suspense>
          </SafeCanvas>
        )}

        <ProjectExpandedView expandedProjectIndex={expandedProject} />

        <div className="absolute top-2 left-2 lg:top-4 lg:left-4 pointer-events-none z-30 flex flex-row items-center gap-2">
          <div className={`px-2 py-1 text-breach font-mono text-[11px] lg:text-xs tracking-[0.2em] uppercase ${hasWebGL ? 'hidden sm:block' : ''}`}>
            [ ARCHIVE ACCESS ]
          </div>
          {hasWebGL && (
            <div role="group" aria-label="Archive view" className={`flex transition-opacity duration-500 ${expandedProject !== null ? 'opacity-0 invisible' : 'opacity-100 pointer-events-auto'}`}>
              {['carousel', 'index'].map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => chooseView(option)}
                  className={`min-h-[40px] md:min-h-0 px-2 py-1 font-mono text-[11px] lg:text-xs tracking-[0.2em] max-[359px]:tracking-normal uppercase border border-breach -ml-px first:ml-0 transition-colors duration-300 ${view === option ? 'bg-breach font-bold' : 'bg-[#090A0C] text-breach'}`}
                  style={view === option ? { color: '#090A0C' } : undefined}
                >
                  {option}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="absolute top-2 right-2 lg:top-4 lg:right-4 pointer-events-none z-30 flex flex-col items-end">
          <button onClick={handleReturn} className="bg-[#090A0C] min-h-[40px] md:min-h-0 px-3 md:px-2 py-1 text-breach font-mono text-[11px] lg:text-xs tracking-[0.2em] uppercase border border-breach [@media(hover:hover)]:hover:!bg-[color:var(--theme-breach)] [@media(hover:hover)]:hover:!text-[#090A0C] transition-colors duration-300 pointer-events-auto">
            [ RETURN ]
          </button>
        </div>

        {!showIndex && (
          <>
            <div className={`absolute bottom-4 right-4 [@media(max-height:500px)]:hidden text-breach font-mono text-[9px] md:text-[10px] pointer-events-none z-10 flex flex-col items-end transition-opacity duration-500 ${expandedProject !== null ? 'opacity-0' : 'opacity-100'}`}>
              <span className="animate-crt-flicker opacity-80">[ DRAG OR SCROLL ]</span>
            </div>
            {[['<', -1, 'Previous project', 'left-4'], ['>', 1, 'Next project', 'left-[4.25rem] md:left-auto md:right-4']].map(([symbol, dir, label, side]) => (
              <button
                key={symbol}
                type="button"
                aria-label={label}
                onClick={() => useMagiStore.getState().stepArchive(dir)}
                className={`absolute bottom-4 md:bottom-auto md:top-1/2 ${side} md:-translate-y-1/2 z-10 w-11 h-11 md:h-20 flex items-center justify-center bg-[#090A0C]/80 border border-breach text-breach [@media(hover:hover)]:hover:!bg-[color:var(--theme-breach)] [@media(hover:hover)]:hover:!text-[#090A0C] font-mono text-2xl font-black transition-all duration-300 ${expandedProject !== null ? 'opacity-0 invisible' : 'opacity-100'}`}
              >
                {symbol}
              </button>
            ))}
          </>
        )}
      </div>
    </section>
  )
}

function AnimatedRoutes({ uiVisible, setUiVisible }) {
  const location = useLocation();
  const [displayLocation, setDisplayLocation] = useState(location);
  const [transitionState, setTransitionState] = useState('in');

  useEffect(() => {
    // Opening a project (/archive -> /archive/ohm) swaps content in place; only switching sections fades the page.
    const section = (pathname) => pathname.split('/')[1] || '';
    if (section(location.pathname) === section(displayLocation.pathname)) {
      if (location.pathname !== displayLocation.pathname) setDisplayLocation(location);
      return;
    }
    setTransitionState('out');
    const t1 = setTimeout(() => {
      setDisplayLocation(location);
      const t2 = setTimeout(() => {
        setTransitionState('in');
      }, 50);
      return () => clearTimeout(t2);
    }, 700);
    return () => clearTimeout(t1);
  }, [location.pathname, displayLocation.pathname]);

  return (
    // FIX: Removed the vertical translate/scale logic here to completely kill the "snapping" page transitions
    <div className={`w-full h-full flex flex-col min-h-0 transition-opacity duration-700 ease-in-out pointer-events-none ${transitionState === 'in' ? 'opacity-100' : 'opacity-0'}`}>
      <Routes location={displayLocation}>
        <Route path="/" element={<Home uiVisible={uiVisible} setUiVisible={setUiVisible} />} />
        <Route path="/archive/:projectId?" element={<Archive />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </div>
  );
}

export default function App() {
  const [uiVisible, setUiVisible] = useState(false);
  useScannerInput();
  useEffect(() => { if (hasWebGL) preloadLogos() }, []);
  const theme = useMagiStore((state) => state.theme);
  const activeTheme = { infil: theme?.infil || '#FFB000', infilAlt: theme?.infilAlt || '#42ea96', breach: theme?.breach || '#FF3333' };

  useEffect(() => {
    const timer = setTimeout(() => setUiVisible(true), 100);
    return () => clearTimeout(timer);
  }, []);

  const mainScrollRef = useRef(null);

  useEffect(() => {
    if (!uiVisible && mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [uiVisible]);

  return (
    <Router>
      <div className="relative w-full h-[100dvh] md:h-screen overflow-hidden bg-[#090A0C]" style={{ '--theme-infil': activeTheme.infil, '--theme-infil-alt': activeTheme.infilAlt, '--theme-breach': activeTheme.breach }}>

        <div className="absolute inset-0 z-0">
          <SafeCanvas fallback={<StaticBackdrop />}><OrthographicCamera makeDefault position={[0, 0, 10]} zoom={34} near={-1000} far={1000} /><BackgroundRadar /></SafeCanvas>
          <div className="absolute inset-0 scanlines opacity-30 pointer-events-none"></div>
          <BackgroundFadeOverlay />
        </div>

        <div className="absolute inset-0 p-3 md:p-5 lg:p-6 flex flex-col pointer-events-none z-10">
          <style>{`
            @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;700&family=Orbitron:wght@900&display=swap');

            .magi-glow { filter: url(#magi-glow); }
            .text-infil, .hover\\:text-infil:hover { color: var(--theme-infil) !important; text-shadow: 0 0 4px var(--theme-infil) !important; }
            .border-infil, .hover\\:border-infil:hover { border-color: var(--theme-infil) !important; }
            .bg-infil, .hover\\:bg-infil:hover { background-color: var(--theme-infil) !important; }
            .shadow-infil { box-shadow: 0 0 4px var(--theme-infil) !important; }
            .shadow-infil-tight { box-shadow: 0 0 2px var(--theme-infil) !important; }
            .text-breach, .hover\\:text-breach:hover { color: var(--theme-breach) !important; text-shadow: 0 0 4px var(--theme-breach) !important; }
            .border-breach, .hover\\:border-breach:hover { border-color: var(--theme-breach) !important; }
            .bg-breach, .hover\\:bg-breach:hover { background-color: var(--theme-breach) !important; }
            .shadow-breach { box-shadow: 4px 4px 0px var(--theme-breach) !important; }
            @keyframes crt-flicker { 0% { opacity: 0.95; } 5% { opacity: 0.85; } 10% { opacity: 0.95; } 15% { opacity: 1; } 100% { opacity: 1; } }
            .animate-crt-flicker { animation: crt-flicker 0.15s infinite; }
            @keyframes hud-fade-in { 0% { opacity: 0; } 100% { opacity: 1; } }
            .animate-hud-fade { animation: hud-fade-in 4.0s ease-out forwards; }
            @media (prefers-reduced-motion: reduce) {
              .animate-crt-flicker, .animate-pulse, .animate-pop-in { animation: none !important; }
            }
            .scanlines { background: linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0) 50%, rgba(0,0,0,0.3) 50%, rgba(0,0,0,0.3)); background-size: 100% 4px; }
            
            .custom-scrollbar {
              scrollbar-width: thin;
              scrollbar-color: transparent rgba(0, 0, 0, 0.3);
              transition: scrollbar-color 0.5s ease-in-out;
            }
            .custom-scrollbar.scrollbar-visible {
              scrollbar-color: var(--theme-infil) rgba(0, 0, 0, 0.3);
            }
            .custom-scrollbar::-webkit-scrollbar {
              width: 8px;
              height: 8px;
              -webkit-appearance: none;
              appearance: none;
              display: block;
            }
            .custom-scrollbar::-webkit-scrollbar-track {
              background: rgba(0, 0, 0, 0.3);
              border-radius: 4px;
            }
            .custom-scrollbar::-webkit-scrollbar-thumb {
              background: transparent;
              border-radius: 4px;
              border: 1px solid transparent;
              transition: background-color 0.5s ease-in-out, border-color 0.5s ease-in-out;
            }
            .custom-scrollbar.scrollbar-visible::-webkit-scrollbar-thumb {
              background: var(--theme-infil);
              border: 1px solid #090A0C;
            }
            .custom-scrollbar.scrollbar-visible::-webkit-scrollbar-thumb:hover {
              background: var(--theme-infil-alt);
            }

            .font-sans, .font-mono, p, span, a, div { font-family: 'IBM Plex Mono', monospace !important; }
            h2.font-mono { font-family: 'IBM Plex Mono', monospace !important; font-weight: 700; }
            .font-orbitron { font-family: 'Orbitron', sans-serif !important; }
            .font-body, .font-body p, .font-body span, .font-body div, .font-body li { font-family: 'IBM Plex Sans', sans-serif !important; }

            .data-ingest-wrapper * { white-space: nowrap !important; }
            .hud-btn { color: var(--theme-infil); text-shadow: 0 0 4px var(--theme-infil); }
            .hud-btn:hover, .hud-btn:active { background-color: var(--theme-infil) !important; color: #090A0C !important; text-shadow: none !important; }
          `}</style>

          <div className={`flex-1 relative flex flex-col text-[#E0E0E0] transition-colors duration-1000 ease-in-out border min-h-0 min-w-0 ${uiVisible ? 'border-infil magi-glow' : 'border-transparent'}`}>

            <div className={`absolute inset-0 pointer-events-none transition-all duration-1000 ease-in-out z-[60] ${uiVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}>
              <svg style={{ position: 'absolute', width: 0, height: 0 }}><filter id="magi-glow" x="-20%" y="-30%" width="140%" height="160%"><feColorMatrix type="matrix" values="1 0 0 0 -0.05 0 1 0 0 -0.05 0 0 1 0 -0.05 0 0 0 1 0" in="SourceGraphic" result="extracted" /><feGaussianBlur in="extracted" stdDeviation="0.6" result="tightGlow" /><feComponentTransfer in="tightGlow" result="clinicalFalloff"><feFuncA type="gamma" exponent="3" amplitude="2" /></feComponentTransfer><feBlend mode="screen" in="clinicalFalloff" in2="SourceGraphic" /></filter></svg>

              <Reticle className="absolute top-1 left-1 w-2 h-2 md:top-[7px] md:left-[7px] md:w-[10px] md:h-[10px] lg:top-2.5 lg:left-2.5 lg:w-3 lg:h-3 text-infil opacity-90" />
              <Reticle className="absolute top-1 right-1 w-2 h-2 md:top-[7px] md:right-[7px] md:w-[10px] md:h-[10px] lg:top-2.5 lg:right-2.5 lg:w-3 lg:h-3 text-infil opacity-90" />
              <Reticle className="absolute bottom-1 left-1 w-2 h-2 md:bottom-[7px] md:left-[7px] md:w-[10px] md:h-[10px] lg:bottom-2.5 lg:left-2.5 lg:w-3 lg:h-3 text-infil opacity-90" />
              <Reticle className="absolute bottom-1 right-1 w-2 h-2 md:bottom-[7px] md:right-[7px] md:w-[10px] md:h-[10px] lg:bottom-2.5 lg:right-2.5 lg:w-3 lg:h-3 text-infil opacity-90" />
            </div>

            <div ref={mainScrollRef} className={`absolute inset-0 flex flex-col gap-2 ${uiVisible ? 'overflow-hidden' : ''} pointer-events-none p-3 md:p-5 lg:p-6`}>

              {/* Stays above the page: content scrolled up behind the header would otherwise catch its taps. */}
              <div className={`relative z-20 transition-all duration-1000 ease-in-out pointer-events-auto shrink-0 flex flex-col gap-2 ${uiVisible ? 'opacity-100 translate-y-0' : 'opacity-0 !pointer-events-none -translate-y-4'}`}>

                <div className="animate-crt-flicker bg-[#090A0C] border border-infil w-full flex flex-col md:flex-row md:justify-between shrink-0">
                  <div className="flex md:hidden items-stretch justify-between">
                    <h1 className="flex items-center font-orbitron font-black text-[clamp(13px,calc((100vw-120px)/13.2),30px)] text-[#E0E0E0] leading-none px-3 tracking-[0.14em] whitespace-nowrap">DESIGN BY RAIDO</h1>
                    <Link to="/" aria-label="Home" className="w-14 h-14 shrink-0 border-l border-infil flex items-center justify-center p-2.5">
                      <RaidoLogo className="w-full h-full text-infil drop-shadow-[0_0_4px_var(--theme-infil)]" />
                    </Link>
                  </div>
                  <div className="md:hidden border-t border-infil"><Navigation bar /></div>

                  <div className="hidden md:flex py-3 px-4 flex-col justify-center gap-1.5 w-max max-w-full min-w-0">
                    <h1 className="font-orbitron font-black text-[32px] text-[#E0E0E0] leading-none m-0 tracking-[0.18em] truncate">
                      DESIGN BY RAIDO
                    </h1>
                    <Navigation />
                  </div>

                  <ProfileLinks className="hidden md:flex ml-auto mr-4 mb-4 lg:mb-5 self-end" />

                  <Link to="/" aria-label="Home" className="hidden md:flex w-24 [@media(max-height:500px)]:w-16 shrink-0 border-l border-infil items-center justify-center p-3">
                    <RaidoLogo className="w-full h-full text-infil drop-shadow-[0_0_4px_var(--theme-infil)]" />
                  </Link>
                </div>

                <StatusBar />
              </div>

              <main className="w-full flex-1 flex flex-col min-h-0 bg-transparent pointer-events-none">
                <AnimatedRoutes uiVisible={uiVisible} setUiVisible={setUiVisible} />
              </main>
            </div>
          </div>
        </div>
      </div>
    </Router>
  )
}