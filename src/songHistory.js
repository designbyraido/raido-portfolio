import * as THREE from 'three'
import { usePlayer } from './player'
import { useMagiStore } from './store'

// The last few seconds of the music as a small texture the terrain reads back.
// Across: time, newest beside the sphere. Up: pitch, from the lowest band to the highest.
// Channels: how loud that band was, the kick, the hi-hats.
export const SONG_RATE = 60
export const SONG_SIZE = 512
export const SONG_SPEED = 13 // terrain units per second, toward the horizon
export const BANDS = 16

// The history the terrain is using right now, for anything drawn on top of it.
export const liveSong = { current: null }

// A ring that pushes out through the ground from a point on it.
export const addPing = (point) => {
    const song = liveSong.current
    if (song) song.pings = [{ x: point.x, y: point.y, t: performance.now() / 1000 }, ...song.pings.slice(0, 3)]
}

// Band edges in analyser bins, spaced the way we hear pitch.
const edge = (i) => Math.pow(300, i / BANDS)
const BAND_BINS = Array.from({ length: BANDS }, (_, i) => {
    const from = Math.max(1, Math.round(edge(i)))
    return [from, Math.max(from, Math.round(edge(i + 1)) - 1)]
})

// Average level of a range of analyser bins, 0 to 1.
const level = (data, from, to) => {
    let sum = 0
    for (let i = from; i <= to; i++) sum += data[i] || 0
    return sum / ((to - from + 1) * 255)
}

// Quiet and loud tracks should both use the full height, so each band is measured against its own recent range.
const createBand = (from, to, power) => {
    let low = 0.25
    let high = 0.45
    return (data, delta) => {
        const value = level(data, from, to)
        if (value < 0.01) return 0
        const drift = 1 - Math.exp(-delta / 12)
        low = value < low ? value : low + (value - low) * drift
        high = value > high ? value : high + (value - high) * drift
        return Math.pow(THREE.MathUtils.clamp((value - low) / Math.max(high - low, 0.12), 0, 1), power)
    }
}

export function createSongHistory() {
    const data = new Uint16Array(SONG_SIZE * BANDS * 4)
    const texture = new THREE.DataTexture(data, SONG_SIZE, BANDS, THREE.RGBAFormat, THREE.HalfFloatType)
    texture.wrapS = THREE.RepeatWrapping
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearFilter
    texture.needsUpdate = true

    const bands = BAND_BINS.map(([from, to]) => createBand(from, to, 1.7))
    const hats = createBand(110, 300, 1.6)
    const KICK = BANDS
    const HATS = BANDS + 1
    const now = new Float32Array(BANDS + 2)
    const last = new Float32Array(BANDS + 2)
    let clickBefore = 0
    let lastKick = -Infinity
    let kickId = 0
    let accent = 0
    let thump = 0
    let bassline = 0
    const calm = new Float32Array(BANDS)
    const calmBefore = new Float32Array(BANDS)
    let hardest = 0.08

    const history = {
        texture,
        now,
        pings: [], // taps on the ground: position and start time
        project: null,
        head: 0,
        thump: 0,
        amount: 0, // 0 is the usual landscape, 1 is the song
        update(delta) {
            const { audioData, kickData } = useMagiStore.getState()
            const { playing } = usePlayer.getState()
            const step = Math.min(delta, 0.1)

            // The low end of a kick can ring until the next one, so listen for the click at its start:
            // the upper bins jumping above where they were a moment ago, scaled to the hardest recent hit.
            const click = level(kickData, 6, 60)
            const jump = Math.max(0, click - clickBefore)
            clickBefore += (click - clickBefore) * (1 - Math.exp(-14 * step))
            hardest = Math.max(jump, 0.08, hardest * Math.exp(-step / 10))
            const kick = Math.max(0, jump / hardest - 0.25) / 0.75

            // Fast up, slower down, so hits stay sharp but the ground doesn't jitter.
            const rise = 1 - Math.exp(-38 * step)
            const follow = (c, target, fall) => {
                last[c] = now[c]
                now[c] += ((playing ? target : 0) - now[c]) * (target > now[c] ? rise : 1 - Math.exp(-fall * step))
            }
            bands.forEach((band, c) => follow(c, band(audioData, step), 6 + c * 0.5))
            last[KICK] = now[KICK]
            now[KICK] = Math.max(playing ? kick : 0, now[KICK] * Math.exp(-9 * step))
            follow(HATS, hats(audioData, step), 14)

            if (playing && kick > 0.5 && history.head - lastKick > 0.22 * SONG_RATE) {
                lastKick = history.head
                kickId++
                if (kickId % 8 === 1) accent = 1
            }

            accent *= Math.exp(-7 * step)

            // What the ground feels of the low end: the kick, or the bass jumping above where it has been. It hits at
            // once and lets go slowly enough to see. A bassline that just holds would pin the ground down.
            const thumpBefore = thump
            const bass = (now[0] + now[1] + now[2]) / 3
            const low = Math.max(now[KICK] * 1.15, Math.min(1, (bass - bassline) * 1.8))
            bassline += (bass - bassline) * (1 - Math.exp(-2.5 * step))
            thump += (low - thump) * (1 - Math.exp(-(low > thump ? 60 : 5) * step))
            history.thump = thump

            // The ground gets a slower version of each band, so it rolls in long hills instead of jittering. The bass stays quick.
            calm.forEach((value, b) => {
                calmBefore[b] = value
                calm[b] += (now[b] - value) * (1 - Math.exp(-(b < 4 ? 14 : 5) * step))
            })

            const from = history.head
            history.head += step * SONG_RATE
            for (let slot = Math.floor(from) + 1; slot <= history.head; slot++) {
                const mix = (slot - from) / (history.head - from)
                const at = (c) => THREE.DataUtils.toHalfFloat(last[c] + (now[c] - last[c]) * mix)
                const kickValue = THREE.DataUtils.toHalfFloat(thumpBefore + (thump - thumpBefore) * mix)
                const hatValue = at(HATS)
                const accentValue = THREE.DataUtils.toHalfFloat(accent)
                for (let b = 0; b < BANDS; b++) {
                    const i = (b * SONG_SIZE + (slot % SONG_SIZE)) * 4
                    data[i] = THREE.DataUtils.toHalfFloat(calmBefore[b] + (calm[b] - calmBefore[b]) * mix)
                    data[i + 1] = kickValue
                    data[i + 2] = hatValue
                    data[i + 3] = accentValue
                }
            }
            // Nothing to send while it is quiet.
            if (playing || history.amount > 0) texture.needsUpdate = true

            // After a pause the last sounds roll away before the usual landscape comes back.
            history.amount += ((playing ? 1 : 0) - history.amount) * (1 - Math.exp(-(playing ? 1.6 : 0.7) * step))
            if (!playing && history.amount < 0.002) history.amount = 0
        },
    }
    liveSong.current = history
    return history
}
