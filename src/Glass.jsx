import React, { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useMagiStore, scannerInput } from './store'
import { liveSong, BANDS, SONG_RATE, SONG_SIZE } from './songHistory'

// How far the kick has knocked the solid off its resting height. TopologyGrid adds it to the hover.
export const glassBounce = { y: 0, speed: 0 }

// The surface is moved by the same recording of the music as the ground. A sound starts at the top of the
// glass, runs down it, and leaves into the ground below.
const SHAPE = /* glsl */`
  uniform float uTime, uPush, uHats, uRoom;
  uniform sampler2D uSong; uniform float uSongHead, uSongAmount;
  vec3 hash3(vec3 p) { p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453); }
  float noise(vec3 p) {
      vec3 i = floor(p); vec3 f = fract(p); vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      #define G(o) dot(hash3(i + o), f - o)
      return mix(mix(mix(G(vec3(0,0,0)), G(vec3(1,0,0)), u.x), mix(G(vec3(0,1,0)), G(vec3(1,1,0)), u.x), u.y),
                 mix(mix(G(vec3(0,0,1)), G(vec3(1,0,1)), u.x), mix(G(vec3(0,1,1)), G(vec3(1,1,1)), u.x), u.y), u.z);
  }
  float reach(vec3 n) {
      vec3 w = normalize(mat3(modelMatrix) * n);
      float delay = (0.5 - 0.5 * w.y) * 0.3;
      vec4 song = texture2D(uSong, vec2((uSongHead - 1.0 - delay * ${SONG_RATE}.0) / ${SONG_SIZE}.0, 0.05 + abs(w.x) * 0.6)) * uSongAmount;
      float body = noise(n * 1.15 + uTime * 0.25) * 1.15 + noise(n * 2.3 - uTime * 0.3) * 0.3;
      return 1.5 + (body * uPush + song.g * 0.42 + song.r * 0.25 + noise(n * 3.5 + uTime * 1.5) * uHats * 0.14) * uRoom;
  }
`

// Each solid is a handful of flat faces, cut the same way as the ground. The shader finds the faces itself.
const BODY = /* glsl */`
  attribute vec3 aCorner;
  varying vec3 vView; varying vec3 vCorner;
  ${SHAPE}
  void main() {
      vec4 at = modelViewMatrix * vec4(position * reach(normalize(position)) / 1.5, 1.0);
      vView = at.xyz; vCorner = aCorner;
      gl_Position = projectionMatrix * at;
  }
`
const FACE = /* glsl */`
  varying vec3 vView; varying vec3 vCorner;
  vec3 face() { return normalize(cross(dFdx(vView), dFdy(vView))); }
  float seam(float wide) { vec3 d = vCorner / fwidth(vCorner); return 1.0 - smoothstep(wide * 0.5, wide * 0.5 + 1.0, min(d.x, min(d.y, d.z))); }
`
// The landscape behind, bent by each face.
const LENS = /* glsl */`
  uniform sampler2D uBehind; uniform vec4 uView; uniform vec2 uWindow; uniform float uBend, uKick;
  ${FACE}
  vec3 behind(vec2 px) { return texture2D(uBehind, clamp(px / uWindow, 0.0, 1.0)).rgb; }
  void main() {
      vec3 n = face();
      vec2 px = vec2(uView.x + gl_FragCoord.x / uView.w, uView.y - gl_FragCoord.y / uView.w);
      float edge = 1.0 - clamp(n.z, 0.0, 1.0);
      vec2 bend = vec2(-n.x, n.y) * (0.35 + edge * 1.5) * uBend;
      vec3 seen = behind(px + bend);
      gl_FragColor = vec4(min(seen * (1.0 + uKick * 0.3), 0.85) + vec3(0.008, 0.012, 0.022), 1.0);
  }
`
const SHEEN = /* glsl */`
  uniform float uInner, uKick, uLine; uniform vec3 uGlass, uHot;
  ${FACE}
  void main() {
      vec3 n = face();
      float rim = pow(1.0 - abs(n.z), 2.4);
      vec3 sheen = mix(uGlass, uHot, uKick * 0.8) * mix(0.35, 1.0, clamp(dot(n, normalize(vec3(-0.45, 0.7, 0.55))) * 0.6 + 0.4, 0.0, 1.0));
      float gleam = smoothstep(0.86, 1.0, dot(n, normalize(vec3(-0.5, 0.65, 0.58))));
      gl_FragColor = vec4(sheen * (rim * mix(0.8, 0.35, uInner) + mix(0.05, 0.03, uInner)) * (1.0 + uKick * 0.6) + gleam * 0.4 * (1.0 - uInner) + sheen * seam(uLine) * mix(0.42, 0.10, uInner) * (1.0 + uKick * 0.5), 1.0);
  }
`
const MOTES = /* glsl */`
  attribute float aSeed; uniform float uSize, uKick, uInside, uInner; varying float vLight;
  ${SHAPE}
  void main() {
      float a = fract(aSeed * 91.7), b = fract(aSeed * 37.3), c = fract(aSeed * 13.1);
      vec3 n = normalize(position);
      float turn = uTime * mix(0.05, 0.35, b);
      n.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * n.xz;
      float inner = reach(n) / 1.5 * uInner * mix(mix(0.28, 0.9, pow(a, 0.8)), 0.94, uKick * (0.3 + 0.7 * b));
      float outer = reach(n) + 0.15 + pow(a, 2.4) * 1.5 + uKick * (0.15 + 0.6 * b);
      float d = mix(outer, inner, uInside);
      vec3 view = normalize(normalMatrix * n);
      vLight = mix(0.4, 0.9, c) * mix(0.55, 1.0, step(0.0, view.z)) * (1.0 + uKick * 0.8) * mix(1.0 - 0.6 * pow(a, 2.4), 1.0, uInside);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(n * d, 1.0);
      gl_PointSize = uSize * mix(0.7, 1.7, c * c);
  }
`
const MOTE = /* glsl */`
  varying float vLight; uniform vec3 uLamp, uHot; uniform float uKick;
  void main() { gl_FragColor = vec4(mix(mix(vec3(1.0), uLamp, 0.6), uHot, uKick * 0.6) * vLight * smoothstep(0.5, 0.25, length(gl_PointCoord - 0.5)), 1.0); }
`
const FLAT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); gl_Position = projectionMatrix * (c + vec4(position.xy, 0.0, 0.0)); }`
const CORE = /* glsl */`
  varying vec2 vUv; uniform float uKick; uniform vec3 uLamp, uHot;
  void main() {
      float d = length(vUv - 0.5) * 2.0 / (0.7 + uKick * 0.75);
      vec3 glow = mix(uLamp, uHot, uKick * 0.8);
      gl_FragColor = vec4(mix(glow, vec3(1.0), 0.75) * smoothstep(0.30, 0.22, d) + glow * pow(max(0.0, 1.0 - d), 2.5) * 0.7, 1.0);
  }
`

function motesGeometry(count) {
    const geometry = new THREE.BufferGeometry()
    const position = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
        const y = 1 - (i / (count - 1)) * 2
        const a = i * Math.PI * (3 - Math.sqrt(5))
        const r = Math.sqrt(1 - y * y)
        position.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3)
        seed[i] = Math.abs(Math.sin(i * 78.233) * 43758.5453) % 1
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return geometry
}

// Cuts each face into smaller flat ones and marks the corners, so the shader can draw the seams.
function cutGeometry(source, times) {
    let points = source.index ? source.toNonIndexed().attributes.position.array : source.attributes.position.array
    source.dispose()
    for (let n = 0; n < times; n++) {
        const next = []
        for (let i = 0; i < points.length; i += 9) {
            const [a, b, c] = [0, 3, 6].map((k) => [points[i + k], points[i + k + 1], points[i + k + 2]])
            const half = (p, q) => p.map((v, k) => (v + q[k]) / 2)
            const [ab, bc, ca] = [half(a, b), half(b, c), half(c, a)]
            for (const p of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) next.push(...p)
        }
        points = next
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points), 3))
    geometry.setAttribute('aCorner', new THREE.BufferAttribute(new Float32Array(points.length).map((_, i) => (Math.floor(i / 3) % 3 === i % 3 ? 1 : 0)), 3))
    return geometry
}

// The solids, in the order the shape button goes through them, and how much room there is inside for dust.
const SOLIDS = [
    [() => cutGeometry(new THREE.IcosahedronGeometry(1.52, 1), 0), 1.28],
    [() => cutGeometry(new THREE.BoxGeometry(2.1, 2.1, 2.1), 1), 1.05],
    [() => cutGeometry(new THREE.TetrahedronGeometry(2.2, 0), 1), 0.75],
    [() => cutGeometry(new THREE.OctahedronGeometry(2, 0), 1), 1.15],
    [() => cutGeometry(new THREE.DodecahedronGeometry(1.7, 0), 0), 1.35],
    [() => cutGeometry(new THREE.IcosahedronGeometry(1.7, 0), 0), 1.35],
]

// Clear glass and white light that turn the theme's red on the kick, like the lines on the ground.
const ICE = new THREE.Color(0.86, 0.94, 1.0)
export const kickColor = (theme) => new THREE.Color().setStyle(theme.breach, THREE.LinearSRGBColorSpace)

const average = (now, from, to) => {
    let sum = 0
    for (let i = from; i <= to; i++) sum += now[i]
    return sum / (to - from + 1)
}
const toward = (uniform, target, up, down, delta) => {
    uniform.value += (target - uniform.value) * (1 - Math.exp(-(target > uniform.value ? up : down) * delta))
}

export function Glass({ shape, source, coarse }) {
    const ref = useRef()
    const parts = useMemo(() => {
        const uniforms = {
            uTime: { value: 0 }, uPush: { value: 0.12 }, uHats: { value: 0 }, uRoom: { value: 1 }, uKick: { value: 0 }, uSize: { value: 3 }, uLine: { value: 1.5 }, uGlass: { value: ICE }, uLamp: { value: ICE }, uHot: { value: ICE },
            uSong: { value: null }, uSongHead: { value: 0 }, uSongAmount: { value: 0 },
            uBehind: { value: null }, uView: { value: new THREE.Vector4() }, uWindow: { value: new THREE.Vector2(1, 1) }, uBend: { value: 60 },
        }
        const add = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, depthTest: false }
        const [build, inside] = SOLIDS[shape] || SOLIDS[0]
        const solid = build()
        const make = (Kind, geometry, vertexShader, fragmentShader, order, extra, own) => {
            const object = new Kind(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, ...extra }))
            object.material.uniforms = { ...uniforms, ...own }
            object.renderOrder = order
            object.frustumCulled = false
            return object
        }
        const list = [
            make(THREE.Mesh, solid, BODY, LENS, 0, { depthWrite: false }),
            make(THREE.Mesh, solid, BODY, SHEEN, 1, { ...add, side: THREE.BackSide }, { uInner: { value: 1 } }),
            make(THREE.Mesh, new THREE.PlaneGeometry(2.8, 2.8), FLAT, CORE, 2, add),
            make(THREE.Points, motesGeometry(coarse ? 600 : 1000), MOTES, MOTE, 2, add, { uInside: { value: 1 }, uInner: { value: inside } }),
            make(THREE.Points, motesGeometry(coarse ? 350 : 700), MOTES, MOTE, 4, add, { uInside: { value: 0 }, uInner: { value: inside } }),
            make(THREE.Mesh, solid, BODY, SHEEN, 3, add, { uInner: { value: 0 } }),
        ]
        return { list, uniforms, frame: 0 }
    }, [shape, coarse])

    useEffect(() => () => {
        parts.list.forEach((object) => { object.geometry.dispose(); object.material.dispose() })
        parts.uniforms.uBehind.value?.dispose()
        glassBounce.y = glassBounce.speed = 0
    }, [parts])

    useFrame((state, frame) => {
        const delta = Math.min(frame, 0.05)
        const { uniforms } = parts
        const song = liveSong.current
        const now = song?.now
        const kick = now ? now[BANDS] : 0
        const thump = song?.thump || 0
        uniforms.uTime.value = state.clock.elapsedTime
        uniforms.uKick.value = kick
        const { theme } = useMagiStore.getState()
        if (parts.theme !== theme) {
            parts.theme = theme
            uniforms.uHot.value = kickColor(theme)
        }
        const touched = scannerInput.level || 0
        toward(uniforms.uPush, 0.12 + touched * 0.45 + (now ? average(now, 4, 11) * 0.55 : 0), 12, 4, delta)
        toward(uniforms.uHats, now ? now[BANDS + 1] : 0, 40, 14, delta)
        if (song) {
            uniforms.uSong.value = song.texture
            uniforms.uSongHead.value = song.head
            uniforms.uSongAmount.value = song.amount
        }

        // Space left before the solid would touch the edge of its canvas.
        const { width, height } = state.size
        const { zoom } = state.camera
        uniforms.uRoom.value = THREE.MathUtils.clamp((Math.min(width, height) / zoom / 2 - 1.65) / 1.1, 0.3, 1)
        uniforms.uSize.value = 0.03 * zoom * state.viewport.dpr
        uniforms.uBend.value = zoom * 1.1
        uniforms.uLine.value = 0.6 * state.viewport.dpr

        // The kick pushes it up off the ground, and it drops back.
        glassBounce.speed += (-glassBounce.y * 160 - glassBounce.speed * 13 + thump * 40) * delta
        glassBounce.y += glassBounce.speed * delta

        // The landscape is drawn just before this on its own canvas, so it can be read as a picture.
        const back = document.querySelector('canvas')
        if (back && back !== state.gl.domElement) {
            const box = state.gl.domElement.getBoundingClientRect()
            let texture = uniforms.uBehind.value
            if (!texture || texture.image !== back || texture.userData.w !== back.width || texture.userData.h !== back.height) {
                texture?.dispose()
                texture = new THREE.CanvasTexture(back)
                texture.flipY = false
                texture.generateMipmaps = false
                texture.minFilter = THREE.LinearFilter
                texture.userData = { w: back.width, h: back.height }
                uniforms.uBehind.value = texture
            }
            // Every other frame is enough on a phone, and none while it is scrolled out of view.
            const inView = box.bottom > 0 && box.top < window.innerHeight
            if (inView && (!coarse || !texture.version || ++parts.frame % 2)) texture.needsUpdate = true
            uniforms.uView.value.set(box.left, box.top + box.height, 0, state.gl.domElement.width / box.width)
            uniforms.uWindow.value.set(back.clientWidth, back.clientHeight)
        }

        ref.current.rotation.copy(source.current.rotation)
        ref.current.scale.setScalar(1 + thump * 0.13 * uniforms.uRoom.value + touched * 0.06)
        source.current.visible = false
    })

    return <group ref={ref}>{parts.list.map((object, i) => <primitive key={i} object={object} />)}</group>
}
