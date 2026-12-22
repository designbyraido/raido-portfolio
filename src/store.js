import { create } from 'zustand'

// Pointer state shared by the sphere and the terrain. It changes every frame, so it is a plain
// object instead of store state. Positions are in viewport pixels.
export const scannerInput = {
    x: 0,
    y: 0,
    kind: 'none', // 'none' | 'mouse' | 'touch'
    down: false, // a finger is on the screen
    holdUntil: 0, // keeps a quick tap alive long enough to be seen
    dx: 0, // finger travel since the sphere last read it
    dy: 0,
    grabbed: false, // the finger landed on the sphere
    sphere: null, // { x, y, r } while the sphere is on the page
    level: 0, // 0 idle to 1 fully engaged
}

const STOCK_THEME = { infil: '#FFB000', infilAlt: '#42ea96', breach: '#FF3333' }

export const useMagiStore = create((set) => ({
    // 1. Data Streams
    audioData: new Uint8Array(128),
    kickData: new Uint8Array(128),
    displacementTexture: null,

    // 2. Interactive Parameters
    sphereScale: 1,
    gravityRadius: 0,

    // 3. Actions
    setAudioData: (data) => set({ audioData: data }),
    setKickData: (data) => set({ kickData: data }),

    setSphereScale: (scale) => set({ sphereScale: scale, gravityRadius: scale * 1.5 }),
    setDisplacementTexture: (tex) => set({ displacementTexture: tex }),

    sphereActivity: 0,
    setSphereActivity: (val) => set({ sphereActivity: val }),

    theme: STOCK_THEME,
    setTheme: (newTheme) => set({ theme: newTheme }),

    // The visitor's own colors, from an image or Randomize. Projects borrow the theme, then hand it back.
    baseTheme: STOCK_THEME,
    setBaseTheme: (newTheme) => set({ theme: newTheme, baseTheme: newTheme }),
    resetTheme: () => set((state) => ({ theme: state.baseTheme })),

    // --- NEW: Global state to control the central solid geometry ---
    shapeIndex: 0,
    randomizeShape: () => set((state) => ({ shapeIndex: (state.shapeIndex + 1) % 6 })),

    expandedProject: null,
    setExpandedProject: (id) => set({ expandedProject: id }),

    lightboxMedia: null,
    setLightboxMedia: (media) => set({ lightboxMedia: media }),

    activeArchiveIndex: 0,

    // Running total of prev/next presses; the carousel turns by the difference.
    archiveSteps: 0,
    stepArchive: (dir) => set((state) => ({ archiveSteps: state.archiveSteps + dir }))
}))