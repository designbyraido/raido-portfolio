import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { useMagiStore, scannerInput } from './store'
import { getTrackTime, TRACKS, usePlayer } from './player'
import { addPing } from './songHistory'
import { DRIVE_KEYS, drive } from './Drive'

// What the page turns into with the HUD off: the solid, the landscape and a few controls.
// The sweep and waves are part of the ground itself, in the terrain shader.
const LAYERS = ['sweep', 'wave']

export const useScanner = create((set) => ({
    on: false,
    layers: { sweep: false, wave: false },
    // Phones start in drive mode, where a tap drops a point for the tracer to visit.
    drive: window.matchMedia('(pointer: coarse)').matches,
    setDrive: (value) => set({ drive: value }),
    toggle: (name) => set((state) => ({ layers: { ...state.layers, [name]: !state.layers[name] } })),
}))

const pad = (n, size) => String(Math.max(0, Math.floor(n))).padStart(size, '0')
// Seven segments: a top, b and c right, d bottom, e and f left, g middle.
const SEGMENTS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcfgd']
function digits(g, value, x, y, h) {
    const w = h * 0.52
    const t = h * 0.12
    const bars = { a: [t, 0, w - 2 * t, t], g: [t, h / 2 - t / 2, w - 2 * t, t], d: [t, h - t, w - 2 * t, t], f: [0, t * 0.6, t, h / 2 - t], b: [w - t, t * 0.6, t, h / 2 - t], e: [0, h / 2 + t * 0.4, t, h / 2 - t], c: [w - t, h / 2 + t * 0.4, t, h / 2 - t] }
    let at = x
    for (const char of value) {
        if (char === ':') {
            g.fillRect(at, y + h * 0.28, t, t)
            g.fillRect(at, y + h * 0.62, t, t)
            at += t * 2.2
            continue
        }
        for (const key in bars) {
            const [bx, by, bw, bh] = bars[key]
            if (SEGMENTS[+char].includes(key)) g.fillRect(at + bx, y + by, bw, bh)
        }
        at += w + t * 1.3
    }
    return at - x
}

// Time left and the track's name, small, in the corner.
function Counter() {
    const ref = useRef(null)
    const { started, playing, current } = usePlayer()
    const { infil, infilAlt, breach } = useMagiStore((state) => state.theme)
    useEffect(() => {
        const canvas = ref.current
        const g = canvas.getContext('2d')
        const draw = () => {
            const { time, duration } = getTrackTime()
            const left = Math.max(0, duration - time)
            g.setTransform(3, 0, 0, 3, 0, 0)
            g.clearRect(0, 0, 50, 15)
            g.fillStyle = infil
            digits(g, `${pad(left / 60, 2)}:${pad(left % 60, 2)}`, 0, 0, 14)
        }
        draw()
        const timer = setInterval(draw, 250)
        return () => clearInterval(timer)
    }, [infil])
    return (
        <p className="fixed z-[70] top-5 left-5 md:top-6 md:left-7 flex items-center gap-2 font-mono text-[11px] tracking-wider uppercase pointer-events-none animate-pop-in" style={{ color: playing ? infilAlt : breach }}>
            <canvas ref={ref} width={150} height={45} className="w-[50px] h-[15px]" aria-hidden="true" />
            {started ? TRACKS[current].name : 'No signal'}
        </p>
    )
}

export function Scanner({ idle, onExit }) {
    const { layers, toggle, drive: driving, setDrive } = useScanner()
    const { playing, toggle: togglePlay } = usePlayer()
    const theme = useMagiStore((state) => state.theme)
    const [focused, setFocused] = useState(false)

    useEffect(() => {
        useScanner.setState({ on: true })
        // Tap the ground and a ring pushes out through it. In drive mode a tap drops a point instead.
        const onDown = (e) => {
            if (e.target.closest?.('button, a')) return
            const { sphere } = scannerInput
            if (sphere && Math.hypot(e.clientX - sphere.x, e.clientY - sphere.y) < sphere.r * 1.2) return
            if (!useScanner.getState().drive) drive.pick(e.clientX, e.clientY, addPing)
            else if (e.pointerType === 'mouse') drive.drop()
            else {
                drive.steering = 'auto'
                drive.pick(e.clientX, e.clientY, drive.drop)
            }
        }
        window.addEventListener('pointerdown', onDown)
        const onKey = (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return
            if (DRIVE_KEYS[e.code]) {
                e.preventDefault()
                if (!e.code.startsWith('Shift')) setDrive(true)
                return drive.keys.add(e.code)
            }
            if (e.code === 'Space' && useScanner.getState().drive && !e.target.closest?.('button')) {
                e.preventDefault()
                return e.repeat || drive.drop()
            }
            const index = Number(e.key) - 1
            if (LAYERS[index]) toggle(LAYERS[index])
            else if (e.key === '3') setDrive(!useScanner.getState().drive)
            else if (e.key === 'Escape') onExit()
        }
        const onKeyUp = (e) => drive.keys.delete(e.code)
        const letGo = () => drive.keys.clear()
        window.addEventListener('keydown', onKey)
        window.addEventListener('keyup', onKeyUp)
        window.addEventListener('blur', letGo)
        return () => {
            useScanner.setState({ on: false })
            letGo()
            window.removeEventListener('pointerdown', onDown)
            window.removeEventListener('keydown', onKey)
            window.removeEventListener('keyup', onKeyUp)
            window.removeEventListener('blur', letGo)
        }
    }, [])

    // While driving, the tracer is the pointer.
    useEffect(() => {
        document.documentElement.classList.toggle('driving', driving)
        return () => document.documentElement.classList.remove('driving')
    }, [driving])

    const hidden = idle && !focused
    const cell = 'min-h-[46px] md:min-h-[40px] px-1 md:px-4 flex items-center justify-center gap-2 font-mono font-bold text-[12px] tracking-widest uppercase whitespace-nowrap transition-colors duration-100'
    const on = { backgroundColor: theme.infil, color: '#090A0C' }
    const off = { backgroundColor: '#090A0C', color: theme.infil }
    return createPortal(
        <>
            <Counter />
            {driving && (
                <p className="animate-drive-hint fixed z-[80] bottom-[7.25rem] md:bottom-[4.75rem] inset-x-3 text-center font-mono font-bold text-[12px] tracking-widest uppercase pointer-events-none" style={{ color: theme.infil }}>
                    <span className="px-2 py-1 bg-[#090A0C]">
                        <span className="pointer-coarse-only">Tap the ground to drop a point</span>
                        <span className="pointer-fine-only">WASD or arrows to drive, shift to boost, space to drop a point</span>
                    </span>
                </p>
            )}
            <div
                role="toolbar"
                aria-label="Scanner layers"
                onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
                onBlur={() => setFocused(false)}
                className={`fixed z-[80] bottom-3 inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:bottom-5 grid grid-cols-3 md:flex gap-px border p-0 transition-opacity duration-500 ${hidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                style={{ backgroundColor: theme.infil, borderColor: theme.infil }}
            >
                {LAYERS.map((name, i) => (
                    <button key={name} type="button" aria-pressed={layers[name]} onClick={() => toggle(name)} className={cell} style={layers[name] ? on : off}>
                        <span className="hidden md:inline opacity-60">{i + 1}</span>{name}
                    </button>
                ))}
                <button type="button" aria-pressed={driving} onClick={() => setDrive(!driving)} className={cell} style={driving ? on : off}>
                    <span className="hidden md:inline opacity-60">3</span>drive
                </button>
                <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause music' : 'Play music'} className={cell} style={{ backgroundColor: theme.breach, color: '#090A0C' }}>{playing ? 'Pause' : 'Play'}</button>
                <button type="button" onClick={onExit} aria-label="Enable HUD" className={`${cell} col-span-2`} style={off}>Exit</button>
            </div>
        </>,
        document.body,
    )
}
