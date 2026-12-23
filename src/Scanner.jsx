import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { useMagiStore, scannerInput } from './store'
import { getTrackTime, TRACKS, usePlayer } from './player'
import { addPing } from './songHistory'
import { DRIVE_KEYS, drive } from './Drive'
import { generateRandomNeonTheme } from './DataIngestion'

// What the page turns into with the HUD off: the solid, the landscape and a few controls.
// The sweep and waves are part of the ground itself, in the terrain shader.
const LAYERS = ['sweep', 'wave']

export const useScanner = create((set) => ({
    on: false,
    layers: { sweep: false, wave: false },
    options: {
        sweep: { speed: 0.14, width: 0.6, beams: 1, reverse: false },
        wave: { height: 1, speed: 1, size: 1, direction: 0 },
    },
    setOption: (layer, key, value) => set((state) => ({ options: { ...state.options, [layer]: { ...state.options[layer], [key]: value } } })),
    drive: true,
    steered: false, // whether the visitor has found the keys (or a tap, on a phone)
    setDrive: (value) => set({ drive: value, steered: false }),
    toggle: (name) => set((state) => ({ layers: { ...state.layers, [name]: !state.layers[name] } })),
}))

// What each effect lets you change: name, label, smallest, largest, step.
const OPTIONS = {
    sweep: [['speed', 'Speed', 0.02, 0.5, 0.01], ['width', 'Width', 0, 1, 0.01], ['beams', 'Beams', 1, 6, 1]],
    wave: [['height', 'Height', 0.2, 3, 0.05], ['speed', 'Speed', 0, 4, 0.05], ['size', 'Size', 0.5, 3, 0.05], ['direction', 'Direction', 0, 180, 5]],
}

// Two short rows, so the panel sits on the buttons like one more row of the same block.
function Options({ layer }) {
    const values = useScanner((state) => state.options[layer])
    const setOption = useScanner((state) => state.setOption)
    const { infil } = useMagiStore((state) => state.theme)
    const row = 'flex items-center gap-2 md:gap-3 min-w-0 h-7 [@media(pointer:coarse)]:h-10'
    return (
        <fieldset className="min-w-0 px-3 md:px-4 py-1.5 bg-[#090A0C] font-mono text-[12px] uppercase tracking-normal md:tracking-wider md:flex md:items-center md:gap-6" style={{ color: infil }}>
            <legend className="sr-only">{layer} options</legend>
            <span className="block md:w-14 shrink-0 font-bold tracking-widest" aria-hidden="true">{layer}</span>
            <div className="flex-1 grid grid-cols-2 gap-x-4 md:gap-x-8">
                {OPTIONS[layer].map(([key, label, min, max, step]) => (
                    <label key={key} className={row}>
                        <span className="w-[4.2rem] md:w-20 shrink-0">{label}</span>
                        <input
                            type="range" min={min} max={max} step={step} value={values[key]}
                            aria-label={`${layer} ${label}`}
                            onChange={(e) => setOption(layer, key, Number(e.target.value))}
                            onPointerUp={(e) => e.currentTarget.blur()}
                            className="terminal-slider flex-1 min-w-0 h-full"
                            style={{ '--level': `${((values[key] - min) / (max - min)) * 100}%` }}
                        />
                    </label>
                ))}
                {layer === 'sweep' && (
                    <button type="button" aria-label={`Sweep direction: ${values.reverse ? 'left' : 'right'}`} onClick={() => setOption(layer, 'reverse', !values.reverse)} className={`${row} uppercase tracking-[inherit]`}>
                        <span className="w-[4.2rem] md:w-20 shrink-0 text-left">Turn</span>
                        <span className="flex-1 grid grid-cols-2 border font-bold leading-5 text-center max-[400px]:text-[10px] max-[400px]:tracking-tighter" style={{ borderColor: infil }} aria-hidden="true">
                            {['Left', 'Right'].map((side, i) => <span key={side} style={values.reverse === !i ? { backgroundColor: infil, color: '#090A0C' } : undefined}>{side}</span>)}
                        </span>
                    </button>
                )}
            </div>
        </fieldset>
    )
}

// The keys that steer the arrow. They light up as they are pressed.
const KEYCAPS = [['W', 'KeyW', 'ArrowUp'], ['A', 'KeyA', 'ArrowLeft'], ['S', 'KeyS', 'ArrowDown'], ['D', 'KeyD', 'ArrowRight']]
function DriveHelp() {
    const { infil } = useMagiStore((state) => state.theme)
    const [down, setDown] = useState([])
    useEffect(() => {
        const read = () => setDown([...drive.keys])
        window.addEventListener('keydown', read)
        window.addEventListener('keyup', read)
        return () => { window.removeEventListener('keydown', read); window.removeEventListener('keyup', read) }
    }, [])
    const cap = (label, codes, place = '') => {
        const lit = codes.some((code) => down.includes(code))
        return <span key={label} className={`${place} min-w-[26px] h-[26px] px-1.5 flex items-center justify-center border font-bold`} style={{ borderColor: infil, backgroundColor: lit ? infil : '#090A0C', color: lit ? '#090A0C' : infil }}>{label}</span>
    }
    return (
        <div className="px-4 py-3 bg-[#090A0C] font-mono text-[12px] uppercase tracking-wider" style={{ color: infil }}>
            <p className="pointer-coarse-only text-center font-bold">Tap the ground to send the arrow there</p>
            <div className="pointer-fine-only flex items-center justify-between">
                <span className="font-bold">Steer the arrow</span>
                <svg width="20" height="28" viewBox="0 0 20 28" fill="none" stroke="currentColor" strokeWidth="1.5" role="img" aria-label="Mouse"><path d="M4 1h12l3 3v20l-3 3H4l-3-3V4zM10 1v10M1 11h18" /></svg>
                <span>or</span>
                <span className="grid grid-cols-3 gap-1">{KEYCAPS.map(([label, ...codes], i) => cap(label, codes, i === 0 ? 'col-start-2' : i === 1 ? 'col-start-1' : ''))}</span>
                <span>or</span>
                <span className="grid grid-cols-3 gap-1">{['\u2191', '\u2190', '\u2193', '\u2192'].map((label, i) => cap(label, [KEYCAPS[i][2]], i === 0 ? 'col-start-2' : i === 1 ? 'col-start-1' : ''))}</span>
                <span className="grid grid-cols-[auto_auto] items-center gap-x-2 gap-y-1">
                    {cap('Shift', ['ShiftLeft', 'ShiftRight'])}<span>faster</span>
                    {cap('Space', ['Space'])}<span>drop a point</span>
                </span>
            </div>
        </div>
    )
}

// New colors and the next solid. The landscape stays, so the song keeps its shape.
const randomize = () => {
    const { setBaseTheme, randomizeShape } = useMagiStore.getState()
    setBaseTheme(generateRandomNeonTheme())
    randomizeShape()
}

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
    const { layers, toggle, drive: driving, setDrive, steered } = useScanner()
    const { playing, toggle: togglePlay } = usePlayer()
    const theme = useMagiStore((state) => state.theme)
    const [focused, setFocused] = useState(false)

    useEffect(() => {
        useScanner.setState({ on: true })
        // Tap the ground and a ring pushes out through it. In drive mode a tap drops a point instead.
        const onDown = (e) => {
            if (e.target.closest?.('button, a, .scanner-controls')) return
            const { sphere } = scannerInput
            if (sphere && Math.hypot(e.clientX - sphere.x, e.clientY - sphere.y) < sphere.r * 1.2) return
            if (!useScanner.getState().drive) drive.pick(e.clientX, e.clientY, addPing)
            else if (e.pointerType === 'mouse') drive.drop()
            else {
                drive.steering = 'auto'
                useScanner.setState({ steered: true })
                drive.pick(e.clientX, e.clientY, drive.drop)
            }
        }
        window.addEventListener('pointerdown', onDown)
        const onKey = (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return
            if (e.target.type === 'range' && e.code.startsWith('Arrow')) return
            if (DRIVE_KEYS[e.code]) {
                e.preventDefault()
                if (!e.code.startsWith('Shift')) {
                    if (!useScanner.getState().drive) setDrive(true)
                    useScanner.setState({ steered: true })
                }
                return drive.keys.add(e.code)
            }
            if (e.code === 'Space' && useScanner.getState().drive && !e.target.closest?.('button')) {
                e.preventDefault()
                return e.repeat || drive.drop()
            }
            const index = Number(e.key) - 1
            if (LAYERS[index]) toggle(LAYERS[index])
            else if (e.key === '3') setDrive(!useScanner.getState().drive)
            else if (e.code === 'KeyR') e.repeat || randomize()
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

    // The steering help stays until it has been used, plus a moment to see the keys light up.
    const [help, setHelp] = useState(true)
    useEffect(() => {
        if (!driving || !steered) return setHelp(driving)
        const timer = setTimeout(() => setHelp(false), 3500)
        return () => clearTimeout(timer)
    }, [driving, steered])
    const open = LAYERS.filter((name) => layers[name])

    // Steering with the mouse for a while counts as having found it too.
    useEffect(() => {
        if (!driving || steered) return
        let travelled = 0
        const onMove = (e) => {
            travelled += Math.hypot(e.movementX, e.movementY)
            if (travelled > 2500) useScanner.setState({ steered: true })
        }
        window.addEventListener('mousemove', onMove)
        return () => window.removeEventListener('mousemove', onMove)
    }, [driving, steered])

    const hidden = idle && !focused
    const cell = 'min-h-[46px] md:min-h-[40px] px-1 md:px-4 flex items-center justify-center gap-2 font-mono font-bold text-[12px] tracking-widest uppercase whitespace-nowrap transition-colors duration-100'
    const on = { backgroundColor: theme.infil, color: '#090A0C', boxShadow: 'inset 0 0 0 1px #090A0C' }
    const off = { backgroundColor: '#090A0C', color: theme.infil }
    return createPortal(
        <>
            <Counter />
            <button
                type="button"
                onClick={randomize}
                onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
                onBlur={() => setFocused(false)}
                className={`scanner-button ${cell} fixed z-[80] top-3 right-3 md:top-5 md:right-5 !px-4 border !transition-opacity !duration-500 ${hidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                style={{ ...off, borderColor: theme.infil }}
            >
                <span className="hidden md:inline opacity-60">R</span>Randomize
            </button>
            <div
                onFocus={(e) => setFocused(e.target.matches(':focus-visible'))}
                onBlur={() => setFocused(false)}
                className={`scanner-controls fixed z-[80] bottom-3 inset-x-3 md:inset-x-auto md:left-1/2 md:-translate-x-1/2 md:w-[42rem] md:bottom-5 grid gap-px border transition-opacity duration-500 ${hidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
                style={{ '--theme-infil': theme.infil, backgroundColor: theme.infil, borderColor: theme.infil }}
            >
            {help && !open.length && <DriveHelp />}
            {open.map((name) => <Options key={name} layer={name} />)}
            <div
                role="toolbar"
                aria-label="Scanner layers"
                className="grid grid-cols-3 md:grid-cols-5 gap-px"
            >
                {LAYERS.map((name, i) => (
                    <button key={name} type="button" aria-pressed={layers[name]} onClick={() => toggle(name)} className={cell} style={layers[name] ? on : off}>
                        <span className="hidden md:inline opacity-60">{i + 1}</span>{name}
                    </button>
                ))}
                <button type="button" aria-pressed={driving} onClick={() => setDrive(!driving)} className={cell} style={driving ? on : off}>
                    <span className="hidden md:inline opacity-60">3</span>drive
                </button>
                <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause music' : 'Play music'} className={cell} style={{ backgroundColor: theme.breach, color: '#090A0C', boxShadow: 'inset 0 0 0 1px #090A0C' }}>{playing ? 'Pause' : 'Play'}</button>
                <button type="button" onClick={onExit} aria-label="Enable HUD" className={`${cell} col-span-2 md:col-span-1`} style={off}>Exit</button>
            </div>
            </div>
        </>,
        document.body,
    )
}
