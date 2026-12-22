import React, { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { scannerInput } from './store'
import { CELL, GROUND_GLSL } from './ground'
import { addPing } from './songHistory'
import { useScanner } from './Scanner'

export const DRIVE_KEYS = {
    KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
    ShiftLeft: [0, 0], ShiftRight: [0, 0],
}
const TRAIL = 48
const MAX_POINTS = 6
const SPEED = 26 // units per second
const DEPTH = 1.9 // distance looks squashed on screen, so up and down run this much faster

// Positions here are on the ground itself; `pan` is how far the view has travelled over it.
export const drive = {
    pan: new THREE.Vector2(),
    pos: new THREE.Vector2(10, 4),
    velocity: new THREE.Vector2(),
    keys: new Set(),
    points: [], // { x, y, id, t }
    dropped: 0,
    trail: [],
    steering: 'auto', // 'keys' | 'mouse' | 'auto'
    pick: () => {},
    drop: (at = drive.pos) => {
        drive.points = [...drive.points.slice(1 - MAX_POINTS), { x: at.x, y: at.y, id: ++drive.dropped, t: performance.now() / 1000 }]
    },
}

// Everything is placed on the drawn ground: the height is read from the three corners of the triangle under it.
const VERTEX = /* glsl */`
  ${GROUND_GLSL}
  attribute vec2 aGround;
  attribute vec3 aOffset;
  attribute float aShade;
  varying float vShade;
  varying vec2 vUv;
  float heightAt(vec2 grid) {
      const float CELL = ${CELL};
      vec2 cell = floor(grid / CELL);
      vec2 f = grid / CELL - cell;
      float low = groundAt(cell * CELL);
      float high = groundAt((cell + 1.0) * CELL);
      return f.y > f.x
          ? low * (1.0 - f.y) + groundAt((cell + vec2(0.0, 1.0)) * CELL) * (f.y - f.x) + high * f.x
          : low * (1.0 - f.x) + groundAt((cell + vec2(1.0, 0.0)) * CELL) * (f.x - f.y) + high * f.y;
  }
  void main() {
      vShade = aShade;
      vUv = uv;
      vec2 grid = aGround - uShift;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vec3(grid - uFrac, heightAt(grid) + 0.25) + aOffset, 1.0);
  }
`

const LABEL_ROWS = MAX_POINTS + 1
const RING = 16
const MAX_VERTICES = (TRAIL + 1) * 2 + 6 + MAX_POINTS * (18 + (RING + 1) * 2)

const material = (uniforms, fragmentShader, options) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...options })

function createGeometry(count) {
    const geometry = new THREE.BufferGeometry()
    for (const [name, size] of [['position', 3], ['uv', 2], ['aGround', 2], ['aOffset', 3], ['aShade', 1]]) {
        geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage))
    }
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(count * 3), 1).setUsage(THREE.DynamicDrawUsage))
    geometry.setDrawRange(0, 0)
    return geometry
}

// Writes triangles from the start of the geometry each frame. Corners are shared, since each one costs three ground heights.
function writer(geometry) {
    let n = 0
    let used = 0
    const { index } = geometry
    const { aGround, aOffset, aShade, uv } = geometry.attributes
    return {
        // Joins the last corners written, counting back from the newest: 1 is the last one.
        triangle(a, b, c) { for (const back of [a, b, c]) index.setX(used++, n - back) },
        vertex(x, y, ox, oy, oz, shade, u = 0, v = 0) {
            aGround.setXY(n, x, y)
            aOffset.setXYZ(n, ox, oy, oz)
            aShade.setX(n, shade)
            uv.setXY(n++, u, v)
        },
        done() {
            geometry.setDrawRange(0, used)
            for (const attribute of [index, aGround, aOffset, aShade, uv]) attribute.needsUpdate = true
        },
    }
}

export function Drive({ terrain, uniforms, color }) {
    const kit = useMemo(() => {
        const solid = new THREE.Mesh(createGeometry(MAX_VERTICES), material({ ...uniforms, uTint: { value: new THREE.Vector3() } }, /* glsl */`
          uniform vec3 uTint;
          varying float vShade;
          void main() {
              // Up to 1 fades the tail in; above 1 heats the color toward white.
              float heat = clamp(vShade - 1.0, 0.0, 1.0);
              gl_FragColor = vec4(mix(uTint, vec3(1.0), heat), min(vShade, 1.0));
          }
        `))
        const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 40 * LABEL_ROWS })
        const texture = new THREE.CanvasTexture(canvas)
        texture.generateMipmaps = false
        texture.minFilter = THREE.LinearFilter
        const labels = new THREE.Mesh(createGeometry(LABEL_ROWS * 4), material({ ...uniforms, uLabels: { value: texture } }, /* glsl */`
          uniform sampler2D uLabels;
          varying vec2 vUv;
          void main() { gl_FragColor = texture2D(uLabels, vUv); }
        `, { depthTest: false }))
        solid.frustumCulled = labels.frustumCulled = false
        solid.renderOrder = 1
        labels.renderOrder = 2

        // Draws one pixel of the ground with its position as the color, to find the point under a finger.
        const picker = new THREE.ShaderMaterial({
            uniforms,
            vertexShader: `${GROUND_GLSL}
              varying vec2 vGround;
              void main() {
                  vGround = position.xy - uFrac;
                  gl_Position = projectionMatrix * modelViewMatrix * vec4(vGround, position.z + groundAt(position.xy), 1.0);
              }`,
            fragmentShader: `
              varying vec2 vGround;
              void main() {
                  vec2 v = clamp(vGround / 512.0 + 0.5, 0.0, 0.9999) * 255.0;
                  gl_FragColor = vec4(floor(v.x) / 255.0, fract(v.x), floor(v.y) / 255.0, fract(v.y));
              }`,
        })
        return { solid, labels, canvas, texture, picker, target: new THREE.WebGLRenderTarget(1, 1), drawn: '', lastPick: 0, aim: null, busy: false, ready: false }
    }, [uniforms])

    useEffect(() => () => {
        for (const mesh of [kit.solid, kit.labels]) { mesh.geometry.dispose(); mesh.material.dispose() }
        kit.texture.dispose()
        kit.picker.dispose()
        kit.target.dispose()
        drive.pick = () => {}
    }, [kit])

    // The shaders take a while to build, so that happens in the background shortly after the page has loaded.
    const { gl, camera } = useThree()
    useEffect(() => {
        let gone = false
        const timer = setTimeout(() => {
            const probe = new THREE.Mesh(terrain.current.geometry, kit.picker)
            const work = [gl.compileAsync(kit.solid, camera), gl.compileAsync(kit.labels, camera)]
            gl.setRenderTarget(kit.target)
            work.push(gl.compileAsync(probe, camera))
            gl.setRenderTarget(null)
            Promise.all(work).then(() => { if (!gone) kit.ready = true })
        }, 1500)
        return () => { gone = true; clearTimeout(timer) }
    }, [kit])

    useFrame((state, rawDelta) => {
        const mesh = terrain.current
        if (!mesh) return
        const { on, drive: enabled } = useScanner.getState()
        const active = on && enabled && kit.ready
        kit.solid.visible = kit.labels.visible = active
        const { pan, pos, velocity, keys } = drive
        const { camera, size } = state
        const delta = Math.min(rawDelta, 0.05)
        const time = performance.now() / 1000
        drive.pick = (x, y, found) => pickGround(kit, mesh, state, x, y, found)

        if (!active) kit.since = time
        if (active) {
            // Where the flat ground meets a spot on the screen, to know what is in view.
            const ground = (x, y) => {
                const ray = (z) => mesh.worldToLocal(new THREE.Vector3(x * 2 - 1, 1 - y * 2, z).unproject(camera))
                const a = ray(-0.5)
                const b = ray(0.5)
                return a.lerp(b, a.z / (a.z - b.z))
            }
            const { sphere } = scannerInput

            // Steering: keys first, then the mouse, then the next point, then circling the sphere.
            const wish = new THREE.Vector2()
            const mouseMoved = scannerInput.kind === 'mouse' && !window.matchMedia('(pointer: coarse)').matches && (scannerInput.x !== kit.mouseX || scannerInput.y !== kit.mouseY)
            kit.mouseX = scannerInput.x
            kit.mouseY = scannerInput.y
            let turn = 7
            for (const code of keys) { wish.x += DRIVE_KEYS[code][0]; wish.y += DRIVE_KEYS[code][1] }
            const boost = keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2.2 : 1
            if (wish.lengthSq() > 0) {
                drive.steering = 'keys'
                wish.normalize().multiplyScalar(SPEED * boost)
                wish.y *= DEPTH
            } else if (mouseMoved) drive.steering = 'mouse'

            if (drive.steering === 'mouse') {
                if (time - kit.lastPick > 0.06) {
                    kit.lastPick = time
                    drive.pick(scannerInput.x, scannerInput.y, (point) => { kit.aim = point })
                }
                if (kit.aim) wish.set(kit.aim.x - pos.x, kit.aim.y - pos.y).multiplyScalar(6).clampLength(0, 110)
                turn = 12
            } else if (drive.steering === 'auto') {
                const next = drive.points[0]
                if (next) {
                    wish.set(next.x - pos.x, (next.y - pos.y) / DEPTH).setLength(SPEED * 1.2)
                    wish.y *= DEPTH
                    turn = 4
                } else if (sphere) {
                    const angle = time * 0.7
                    const middle = ground(sphere.x / size.width, sphere.y / size.height)
                    const reach = Math.min(17, size.width / camera.zoom * 0.36)
                    wish.set(middle.x + pan.x + Math.cos(angle) * reach - pos.x, middle.y + pan.y + Math.sin(angle) * 26 - pos.y).multiplyScalar(2.5).clampLength(0, 45)
                    turn = 3
                }
            }
            velocity.lerp(wish, 1 - Math.exp(-turn * delta))
            pos.addScaledVector(velocity, delta)

            // The view travels once the tracer gets near an edge, sooner when it is driven with keys.
            const margin = drive.steering === 'keys' ? 0.36 : 0.14
            const low = ground(margin, 1 - margin)
            const high = ground(1 - margin, margin)
            const over = (value, from, to) => Math.min(0, value - from) + Math.max(0, value - to)
            if (drive.steering !== 'auto' || drive.points.length) {
                const ease = 1 - Math.exp(-(drive.steering === 'keys' ? 4 : 1.6) * delta)
                pan.x += over(pos.x - pan.x, low.x, high.x) * ease
                pan.y += over(pos.y - pan.y, low.y, high.y) * ease
            }

            // Reaching a point sets off a ring and clears it.
            for (const point of drive.points) {
                if (time - point.t > 0.7 && Math.hypot(point.x - pos.x, (point.y - pos.y) / DEPTH) < 1.6) {
                    addPing(point)
                    drive.points = drive.points.filter((other) => other !== point)
                }
            }

            const last = drive.trail[0]
            if (last && Math.hypot(last.x - pos.x, last.y - pos.y) > 60) drive.trail = []
            if (!last || Math.hypot(last.x - pos.x, last.y - pos.y) > 0.9) drive.trail = [{ x: pos.x, y: pos.y, t: time }, ...drive.trail.slice(0, TRAIL - 1)]
            drive.trail = drive.trail.filter((spot) => time - spot.t < 2.2)

            draw(kit, time, size.width / camera.zoom / 2, uniforms.uCenter.value, time - kit.since < 7)
            kit.solid.material.uniforms.uTint.value.set(...[1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255))
            writeLabels(kit, color)
        } else if (drive.trail.length) {
            drive.trail = []
            drive.points = []
            drive.steering = 'auto'
        }

        const cellX = Math.floor(pan.x / CELL) * CELL
        const cellY = Math.floor(pan.y / CELL) * CELL
        uniforms.uShift.value.set(cellX, cellY)
        uniforms.uFrac.value.set(pan.x - cellX, pan.y - cellY)
    })

    return (
        <>
            <primitive object={kit.solid} />
            <primitive object={kit.labels} />
        </>
    )
}

// Finds the point of the ground drawn at a spot on the screen, hills included.
function pickGround(kit, mesh, { gl, camera, size }, x, y, found) {
    if (kit.busy || !kit.ready) return
    kit.busy = true
    const own = mesh.material
    const clear = gl.getClearColor(new THREE.Color())
    const clearAlpha = gl.getClearAlpha()
    const children = mesh.children.map((child) => [child, child.visible])
    children.forEach(([child]) => { child.visible = false })
    mesh.material = kit.picker
    camera.setViewOffset(size.width, size.height, Math.round(x), Math.round(y), 1, 1)
    gl.setRenderTarget(kit.target)
    gl.setClearColor(0x000000, 0)
    gl.clear()
    gl.render(mesh, camera)
    gl.setRenderTarget(null)
    gl.setClearColor(clear, clearAlpha)
    camera.clearViewOffset()
    mesh.material = own
    children.forEach(([child, visible]) => { child.visible = visible })
    const { x: panX, y: panY } = drive.pan
    const pixel = new Uint8Array(4)
    gl.readRenderTargetPixelsAsync(kit.target, 0, 0, 1, 1, pixel).then(() => {
        const decode = (high, low) => ((high + low / 255) / 255 - 0.5) * 512
        if (pixel.some(Boolean)) found({ x: decode(pixel[0], pixel[1]) + panX, y: decode(pixel[2], pixel[3]) + panY })
    }).catch(() => {}).finally(() => { kit.busy = false })
}

function draw({ solid, labels }, time, halfWidth, center, youTag) {
    const { pos, velocity, trail, points } = drive
    const out = writer(solid.geometry)

    // Tail: a ribbon lying on the ground, hot by the head.
    const spine = [{ x: pos.x, y: pos.y, t: time }, ...trail]
    const edges = spine.map((spot, i) => {
        const a = spine[Math.max(0, i - 1)]
        const b = spine[Math.min(spine.length - 1, i + 1)]
        const length = Math.hypot(a.x - b.x, a.y - b.y) || 1
        const share = i / Math.max(1, spine.length - 1)
        const wide = 0.24 * (1 - share * 0.7)
        const shade = (1 - share) * (1 - share) * Math.max(0, 1 - (time - spot.t) / 2.2) + (share < 0.12 ? 0.8 * (1 - share / 0.12) : 0)
        return { x: spot.x, y: spot.y, sx: (-(a.y - b.y) / length) * wide, sy: ((a.x - b.x) / length) * wide * DEPTH, shade }
    })
    edges.forEach((e, i) => {
        out.vertex(e.x, e.y, e.sx, e.sy, 0, e.shade)
        out.vertex(e.x, e.y, -e.sx, -e.sy, 0, e.shade)
        if (i) { out.triangle(4, 3, 2); out.triangle(3, 1, 2) }
    })

    // Head: an arrow pointing the way it moves.
    const speed = Math.hypot(velocity.x, velocity.y / DEPTH) || 1
    const fx = velocity.x / speed
    const fy = velocity.y / DEPTH / speed
    for (const [forward, side] of [[1.5, 0], [-0.7, 0.75], [-0.25, 0], [-0.7, -0.75]]) {
        out.vertex(pos.x, pos.y, fx * forward - fy * side, (fy * forward + fx * side) * DEPTH, 0.2, 1.75)
    }
    out.triangle(4, 3, 2)
    out.triangle(4, 2, 1)

    // Points: a spinning arrow over a target drawn on the ground.
    points.forEach((point) => {
        const age = time - point.t
        const fall = Math.max(0, 1 - age * 4) ** 2 * 9
        const tip = 0.9 + Math.sin(time * 4 + point.id) * 0.3 + fall
        const spin = time * 1.8 + point.id
        const corner = (i) => [Math.cos(spin + (i * Math.PI) / 2) * 1.15, Math.sin(spin + (i * Math.PI) / 2) * 1.15]
        for (const i of [0, 1, 2, 3]) {
            const [ax, ay] = corner(i)
            const [bx, by] = corner(i + 1)
            // Only the faces turned to the viewer, lit from the left.
            if (ay + by > 0.01) continue
            const shade = 1 + Math.max(0, -(ax + bx) / 1.7) * 0.45
            out.vertex(point.x, point.y, 0, 0, tip, shade)
            out.vertex(point.x, point.y, ax, ay, tip + 2.7, shade)
            out.vertex(point.x, point.y, bx, by, tip + 2.7, shade)
            out.triangle(3, 2, 1)
        }
        for (const i of [0, 1, 2, 3]) out.vertex(point.x, point.y, ...corner(i), tip + 2.7, 1.6)
        out.triangle(4, 3, 2)
        out.triangle(4, 2, 1)
        const grow = Math.min(1, age * 3)
        const ring = (n, r) => {
            const a = (n / RING) * Math.PI * 2 + 0.2
            out.vertex(point.x + Math.cos(a) * r * grow, point.y + Math.sin(a) * r * DEPTH * grow, 0, 0, 0, 1)
        }
        for (let i = 0; i <= RING; i++) {
            ring(i, 1.85)
            ring(i, 2)
            if (i % 4 === 0) continue // gaps, like a target
            out.triangle(4, 3, 2)
            out.triangle(3, 1, 2)
        }
    })
    out.done()

    // Labels stand beside what they name.
    const tags = writer(labels.geometry)
    const tagAt = (x, y, gap, up, row) => {
        // Near the right edge the label moves to the other side.
        const width = 1.9
        const dx = x - drive.pan.x + gap + width > halfWidth ? -gap - width : gap
        const top = 1 - row / LABEL_ROWS
        const bottom = 1 - (row + 1) / LABEL_ROWS
        for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) tags.vertex(x, y, dx + u * 5.4, 0, up + v * 0.9, 1, u, v ? top : bottom)
        tags.triangle(4, 3, 2)
        tags.triangle(3, 1, 2)
    }
    // Behind the glass a label would repeat in every face, so it waits until the point is clear of it.
    points.forEach((point, i) => {
        const across = (point.x - center.x) / 5.5
        const deep = (point.y - center.y - 6) / 12
        if (across * across + deep * deep > 1) tagAt(point.x, point.y, 1.5, 3, i)
    })
    // On arrival the arrow is labelled, so it is clear which one is yours.
    if (youTag) tagAt(pos.x, pos.y, 1.6, 0.6, MAX_POINTS)
    tags.done()
}

function writeLabels(kit, color) {
    const rows = drive.points.map((point) => `P-${String(point.id).padStart(2, '0')}`)
    const drawn = rows.join() + color
    if (drawn === kit.drawn) return
    kit.drawn = drawn
    const g = kit.canvas.getContext('2d')
    g.clearRect(0, 0, kit.canvas.width, kit.canvas.height)
    g.font = "700 25px 'IBM Plex Mono', monospace"
    g.textBaseline = 'middle'
    g.fillStyle = color
    rows.forEach((row, i) => g.fillText(row, 2, i * 40 + 20))
    g.fillText('YOU', 2, MAX_POINTS * 40 + 20)
    kit.texture.needsUpdate = true
}
