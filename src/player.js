import { create } from 'zustand'
import { PROJECTS_DATA } from './projectsData'
import { useMagiStore } from './store'

const track = (name) => ({ title: `Raido - ${name}`, name, main: `/audio/Raido - ${name}.mp3`, kick: `/audio/Raido - ${name}_KICK.mp3` })
export const TRACKS = ['Sol Dos', 'Shaker', 'RVN', 'Empire Plaza', 'Spoiled'].map(track)

// The player lives outside React, so changing pages doesn't stop the music.
// The kick stem is never heard: it only drives the sphere and terrain.
const BASE_GAIN = 0.6
let audio = null
let frame = null
let quietAt = 0
let lastSync = 0

const createAudio = () => {
    const Context = window.AudioContext || window.webkitAudioContext
    const ctx = new Context()
    const main = new Audio(TRACKS[usePlayer.getState().current].main)
    const kick = new Audio(TRACKS[usePlayer.getState().current].kick)

    const analyser = (smoothing) => {
        const node = ctx.createAnalyser()
        node.fftSize = 1024
        node.minDecibels = -85
        node.maxDecibels = -5
        node.smoothingTimeConstant = smoothing
        return node
    }
    const mainAnalyser = analyser(0.5)
    const kickAnalyser = analyser(0)

    // Volume comes after the analyser, so turning it down doesn't flatten the visuals.
    // A gain node also works on iPhone, where scripts can't change an audio element's volume.
    const base = ctx.createGain()
    base.gain.value = BASE_GAIN
    const output = ctx.createGain()
    output.gain.value = usePlayer.getState().volume / BASE_GAIN
    ctx.createMediaElementSource(main).connect(base)
    base.connect(mainAnalyser)
    mainAnalyser.connect(output)
    output.connect(ctx.destination)
    ctx.createMediaElementSource(kick).connect(kickAnalyser)

    main.addEventListener('timeupdate', () => {
        usePlayer.setState({ progress: (main.currentTime / main.duration) * 100 || 0 })
        const now = performance.now()
        if (now - lastSync > 2000 && Math.abs(main.currentTime - kick.currentTime) > 0.1) {
            lastSync = now
            kick.currentTime = main.currentTime
        }
    })
    main.addEventListener('ended', () => usePlayer.getState().select((usePlayer.getState().current + 1) % TRACKS.length))

    audio = {
        ctx, main, kick, output, mainAnalyser, kickAnalyser,
        mainData: new Uint8Array(mainAnalyser.frequencyBinCount),
        kickData: new Uint8Array(kickAnalyser.frequencyBinCount),
    }
}

const readLevels = () => {
    const { setAudioData, setKickData } = useMagiStore.getState()
    audio.mainAnalyser.getByteFrequencyData(audio.mainData)
    audio.kickAnalyser.getByteFrequencyData(audio.kickData)
    // Keep reading for a moment after a pause so the visuals settle instead of freezing.
    const done = !usePlayer.getState().playing && performance.now() > quietAt
    if (done) {
        audio.mainData.fill(0)
        audio.kickData.fill(0)
    }
    setAudioData(audio.mainData)
    setKickData(audio.kickData)
    frame = done ? null : requestAnimationFrame(readLevels)
}

const start = () => {
    audio.ctx.resume()
    audio.kick.play().catch(() => {})
    audio.main.play().catch((error) => {
        // Switching tracks interrupts the previous request; that isn't a failure.
        if (error.name !== 'AbortError') usePlayer.setState({ playing: false })
    })
    usePlayer.setState({ playing: true, started: true })
    if (!frame) frame = requestAnimationFrame(readLevels)
}

const pause = () => {
    audio.main.pause()
    audio.kick.pause()
    quietAt = performance.now() + 1000
    usePlayer.setState({ playing: false })
}

export const getTrackTime = () => ({ time: audio?.main.currentTime || 0, duration: audio?.main.duration || 0 })

export const usePlayer = create((set, get) => ({
    current: 0,
    playing: false,
    started: false, // becomes true the first time music plays, which reveals the control on every page
    progress: 0,
    volume: BASE_GAIN,

    toggle: () => {
        if (!audio) createAudio()
        if (get().playing) pause()
        else start()
    },
    select: (index) => {
        if (index === get().current && audio) {
            if (get().playing && audio.main.currentTime > 0 && !audio.main.ended) return pause()
        }
        set({ current: index, progress: 0 })
        if (!audio) createAudio()
        else {
            audio.main.src = TRACKS[index].main
            audio.kick.src = TRACKS[index].kick
        }
        start()
    },
    seek: (fraction) => {
        if (!audio || !audio.main.duration) return
        audio.main.currentTime = fraction * audio.main.duration
        audio.kick.currentTime = audio.main.currentTime
        set({ progress: fraction * 100 })
    },
    setVolume: (volume) => {
        set({ volume })
        if (audio) audio.output.gain.value = volume / BASE_GAIN
    },
}))

// Opening a project video that has sound pauses the music. It stays paused until the visitor presses play.
const videosWithSound = new Set(PROJECTS_DATA.flatMap((project) => project.sections.flatMap((section) => section.items.filter((item) => item.sound).map((item) => item.src))))
useMagiStore.subscribe((state, previous) => {
    if (state.lightboxMedia === previous.lightboxMedia) return
    if (videosWithSound.has(state.lightboxMedia) && usePlayer.getState().playing) pause()
})
