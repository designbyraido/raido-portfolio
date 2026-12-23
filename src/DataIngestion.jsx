import React, { useRef, useState, useEffect } from 'react'
import * as THREE from 'three'
import { useMagiStore } from './store'
import { hasWebGL } from './webgl'
import { TRACKS, usePlayer } from './player'

const extractPaletteFromImage = (img, callback) => {
    try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        canvas.width = 64;
        canvas.height = 64;
        ctx.drawImage(img, 0, 0, 64, 64);
        const data = ctx.getImageData(0, 0, 64, 64).data;

        const colorMap = {};
        for (let i = 0; i < data.length; i += 4) {
            const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
            if (a < 128 || (r < 30 && g < 30 && b < 30) || (r > 240 && g > 240 && b > 240)) continue;
            const qR = Math.floor(r / 16) * 16;
            const qG = Math.floor(g / 16) * 16;
            const qB = Math.floor(b / 16) * 16;
            const hex = "#" + ((1 << 24) + (qR << 16) + (qG << 8) + qB).toString(16).slice(1).toUpperCase();
            colorMap[hex] = (colorMap[hex] || 0) + 1;
        }

        const topColors = Object.entries(colorMap).sort((a, b) => b[1] - a[1]).map(e => e[0]).slice(0, 50);

        const getLuma = (hex) => {
            const r = parseInt(hex.slice(1, 3), 16);
            const g = parseInt(hex.slice(3, 5), 16);
            const b = parseInt(hex.slice(5, 7), 16);
            return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        };

        const getHue = (hex) => {
            const r = parseInt(hex.slice(1, 3), 16) / 255;
            const g = parseInt(hex.slice(3, 5), 16) / 255;
            const b = parseInt(hex.slice(5, 7), 16) / 255;
            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            let h = 0;
            if (max === min) h = 0;
            else if (max === r) h = (g - b) / (max - min) + (g < b ? 6 : 0);
            else if (max === g) h = (b - r) / (max - min) + 2;
            else if (max === b) h = (r - g) / (max - min) + 4;
            return h / 6;
        };

        const ensureNeonHex = (hex, minLuma = 0.5) => {
            let r = parseInt(hex.slice(1, 3), 16) / 255;
            let g = parseInt(hex.slice(3, 5), 16) / 255;
            let b = parseInt(hex.slice(5, 7), 16) / 255;
            let max = Math.max(r, g, b), min = Math.min(r, g, b);
            let h = 0, s = 0, l = (max + min) / 2;

            if (max !== min) {
                let d = max - min;
                s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
                if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
                else if (max === g) h = (b - r) / d + 2;
                else if (max === b) h = (r - g) / d + 4;
                h /= 6;
                s = 1.0;
            } else {
                s = 0.0;
            }

            l = Math.max(minLuma, l);
            if (l > 0.65) l = 0.65;

            const hue2rgb = (p, q, t) => {
                if (t < 0) t += 1;
                if (t > 1) t -= 1;
                if (t < 1 / 6) return p + (q - p) * 6 * t;
                if (t < 1 / 2) return q;
                if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
                return p;
            };

            let q = l < 0.5 ? l * (1 + s) : l + s - l * s;
            let p = 2 * l - q;
            r = hue2rgb(p, q, h + 1 / 3);
            g = hue2rgb(p, q, h);
            b = hue2rgb(p, q, h - 1 / 3);

            const toHex = (c) => {
                const hexStr = Math.round(c * 255).toString(16).toUpperCase();
                return hexStr.length === 1 ? "0" + hexStr : hexStr;
            };
            return "#" + toHex(r) + toHex(g) + toHex(b);
        };

        const getSaturation = (hex) => {
            const r = parseInt(hex.slice(1, 3), 16) / 255;
            const g = parseInt(hex.slice(3, 5), 16) / 255;
            const b = parseInt(hex.slice(5, 7), 16) / 255;
            const max = Math.max(r, g, b), min = Math.min(r, g, b);
            if (max === min) return 0;
            const l = (max + min) / 2;
            return l > 0.5 ? (max - min) / (2 - max - min) : (max - min) / (max + min);
        };

        let vibrantColor = null;
        for (const c of topColors) {
            if (getSaturation(c) > 0.1) {
                vibrantColor = c;
                break;
            }
        }

        let infilAlt = vibrantColor || topColors[0] || '#42ea96';
        infilAlt = ensureNeonHex(infilAlt, 0.4);

        let infil = vibrantColor || topColors[0];
        let maxLuma = -1;
        for (const c of topColors) {
            const luma = getLuma(c);
            if (luma > maxLuma && getSaturation(c) > 0.05) {
                maxLuma = luma;
                infil = c;
            }
        }
        if (!infil) infil = '#FFB000';
        infil = ensureNeonHex(infil, 0.6);

        const baseHue = getHue(infilAlt);
        let breach = null;
        let maxHueDist = -1;
        for (const c of topColors) {
            if (getSaturation(c) < 0.05) continue;
            const h = getHue(c);
            let dist = Math.abs(h - baseHue);
            if (dist > 0.5) dist = 1.0 - dist;
            if (dist > maxHueDist && dist > 0.08) {
                maxHueDist = dist;
                breach = c;
            }
        }

        if (!breach) {
            for (const c of topColors) {
                if (c !== vibrantColor) {
                    breach = c;
                    break;
                }
            }
            if (!breach) breach = '#FF3333';
        }
        breach = ensureNeonHex(breach, 0.55);

        callback({
            infil: infil,
            infilAlt: infilAlt,
            breach: breach
        });
    } catch (err) {
        console.error("MAGI: Color extraction failed.", err);
    }
};

let lastHue = 0.115; // the stock amber
export const generateRandomNeonTheme = () => {
    // At least a sixth of the color wheel away from the last one, so every press is a clear change.
    const randomHue1 = (lastHue + 1 / 6 + Math.random() * 2 / 3) % 1.0;
    lastHue = randomHue1;
    const randomHue2 = (randomHue1 + 0.3 + Math.random() * 0.4) % 1.0;

    const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    };

    const neonFromHue = (h, minLuma) => {
        let s = 1.0;
        let l = minLuma;
        let q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        let p = 2 * l - q;
        let r = hue2rgb(p, q, h + 1 / 3);
        let g = hue2rgb(p, q, h);
        let b = hue2rgb(p, q, h - 1 / 3);
        // Blues and purples come out much darker than the rest, so they are lightened until text in them is easy to read.
        const linear = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        if (0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b) < 0.21) return neonFromHue(h, minLuma + 0.02);
        const toHex = (c) => {
            const hexStr = Math.round(c * 255).toString(16).toUpperCase();
            return hexStr.length === 1 ? "0" + hexStr : hexStr;
        };
        return "#" + toHex(r) + toHex(g) + toHex(b);
    };

    return {
        infilAlt: neonFromHue(randomHue1, 0.4),
        infil: neonFromHue(randomHue1, 0.6),
        breach: neonFromHue(randomHue2, 0.55)
    };
};

const generateRandomTopology = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#111111';
    ctx.fillRect(0, 0, 512, 512);

    const numFeatures = Math.floor(Math.random() * 20) + 10;
    for (let i = 0; i < numFeatures; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        const radius = Math.random() * 150 + 50;

        const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
        const luma = Math.floor(Math.random() * 255);
        grad.addColorStop(0, `rgba(${luma}, ${luma}, ${luma}, 1)`);
        grad.addColorStop(1, `rgba(${luma}, ${luma}, ${luma}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
};

export function DataIngestion({ uiVisible = true }) {
    const setDisplacementTexture = useMagiStore(state => state.setDisplacementTexture)
    const setTheme = useMagiStore(state => state.setBaseTheme)
    const randomizeShape = useMagiStore(state => state.randomizeShape)

    const [scrollbarVisible, setScrollbarVisible] = useState(true);
    const scrollTimeoutRef = useRef(null);

    const showScrollbar = () => {
        setScrollbarVisible(true);
        if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
        scrollTimeoutRef.current = setTimeout(() => {
            setScrollbarVisible(false);
        }, 6000);
    };

    useEffect(() => {
        showScrollbar();
        return () => {
            if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
        };
    }, []);

    const { current: currentTrack, playing: isPlaying, progress, volume, toggle, select, seek, setVolume } = usePlayer()
    const canvasRef = useRef(null);

    const drawVisualizer = (dataArray) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const width = canvas.width;
        const height = canvas.height;

        ctx.clearRect(0, 0, width, height);

        const currentTheme = useMagiStore.getState().theme || {};
        const infil = currentTheme.infil || '#FFB000';
        const infilAlt = currentTheme.infilAlt || '#42ea96';
        const breach = currentTheme.breach || '#FF3333';

        const numBars = 16;
        const barWidth = width / numBars;
        const step = Math.floor(dataArray.length / 2 / numBars);

        for (let i = 0; i < numBars; i++) {
            let sum = 0;
            for (let j = 0; j < step; j++) {
                sum += dataArray[i * step + j];
            }
            const avg = sum / step;

            let normalizedHeight = (avg / 255) * 1.6;
            normalizedHeight = Math.min(1.0, normalizedHeight);
            const barHeight = normalizedHeight * height;

            const grad = ctx.createLinearGradient(0, height, 0, 0);
            grad.addColorStop(0, infilAlt);
            grad.addColorStop(0.5, infil);
            grad.addColorStop(1, breach);

            ctx.fillStyle = grad;

            const chunkHeight = 2;
            const chunkGap = 1;
            const numChunks = Math.floor(barHeight / (chunkHeight + chunkGap));

            for (let c = 0; c < numChunks; c++) {
                const y = height - (c + 1) * (chunkHeight + chunkGap);
                ctx.fillRect(i * barWidth + 1, y, barWidth - 2, chunkHeight);
            }
        }
    };

    useEffect(() => {
        let frame;
        const draw = () => {
            drawVisualizer(useMagiStore.getState().audioData);
            frame = requestAnimationFrame(draw);
        };
        draw();
        // Let the bars fall after a pause, then stop drawing.
        const timer = isPlaying ? null : setTimeout(() => cancelAnimationFrame(frame), 1200);
        return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
    }, [isPlaying]);

    const handleSeek = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        seek((e.clientX - rect.left) / rect.width);
    };

    const handleImageUpload = (e) => {
        const file = e.target.files[0]
        if (!file) return

        const imageUrl = URL.createObjectURL(file)

        const textureLoader = new THREE.TextureLoader()
        textureLoader.load(imageUrl, (texture) => {
            setDisplacementTexture(texture)
            if (texture.image) {
                extractPaletteFromImage(texture.image, (newTheme) => {
                    if (setTheme) {
                        setTheme(newTheme);
                    }
                });
            }
        })
    }

    const handleRandomizeTheme = () => {
        const newTheme = generateRandomNeonTheme();
        if (setTheme) {
            setTheme(newTheme);
        }

        if (setDisplacementTexture) {
            const randomTexture = generateRandomTopology();
            setDisplacementTexture(randomTexture);
        }

        if (randomizeShape) {
            randomizeShape();
        }
    };

    return (
        <div className="flex flex-col gap-2 w-full flex-1 min-h-0">
            <style>{`
                .terminal-slider { -webkit-appearance: none; appearance: none; background: transparent; cursor: pointer; }
                .terminal-slider::-webkit-slider-runnable-track { height: 4px; background: linear-gradient(to right, var(--theme-infil) var(--level), #333 var(--level)); }
                .terminal-slider::-moz-range-track { height: 4px; background: linear-gradient(to right, var(--theme-infil) var(--level), #333 var(--level)); }
                .terminal-slider::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 10px; height: 20px; margin-top: -8px; background: var(--theme-infil); }
                .terminal-slider::-moz-range-thumb { width: 10px; height: 20px; background: var(--theme-infil); border: none; border-radius: 0; }
                .terminal-slider:focus-visible { outline: 1px solid var(--theme-infil); }
            `}</style>

            {hasWebGL && <div className="flex gap-1 sm:gap-2 w-full shrink-0">
                <label className="cursor-pointer min-h-[44px] focus-within:bg-[#E0E0E0] focus-within:text-[#090A0C] text-center p-2 sm:p-2.5 border border-[#E0E0E0] text-[#E0E0E0] text-[9.5px] min-[380px]:text-[11px] sm:text-[13px] font-mono tracking-wider sm:tracking-widest hover:bg-[#E0E0E0] hover:text-[#090A0C] transition-colors flex-[1.5] flex items-center justify-center whitespace-nowrap overflow-hidden">
                    [&nbsp;UPLOAD&nbsp;AN&nbsp;IMAGE&nbsp;]
                    <input type="file" accept="image/jpeg, image/png" className="sr-only" onChange={handleImageUpload} />
                </label>
                <button onClick={handleRandomizeTheme} className="cursor-pointer text-center p-2 sm:p-2.5 border border-[#E0E0E0] text-[#E0E0E0] text-[9.5px] min-[380px]:text-[11px] sm:text-[13px] font-mono tracking-wider sm:tracking-widest hover:bg-[#E0E0E0] hover:text-[#090A0C] transition-colors flex-[1] flex items-center justify-center whitespace-nowrap overflow-hidden">
                    [&nbsp;RANDOMIZE&nbsp;]
                </button>
            </div>}

            <div className="border border-breach p-2 md:p-3 flex flex-col gap-2 md:gap-3 relative group flex-1 min-h-0">
                <div className="absolute inset-0 bg-breach opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none"></div>

                <div className="flex items-center gap-3 relative z-10 shrink-0">
                    <div className="flex-1 border border-[#222222] bg-[#050505] h-16 relative overflow-hidden flex items-center justify-center">
                        <canvas ref={canvasRef} width={200} height={64} className="absolute inset-0 w-full h-full" />
                        {!isPlaying && progress === 0 && <span className="absolute text-[#8a8a8a] font-mono text-[13px] tracking-widest pointer-events-none">PRESS PLAY</span>}
                    </div>

                    <button onClick={toggle} aria-label={isPlaying ? 'Pause music' : 'Play music'} className="text-[#090A0C] bg-breach hover:bg-infil transition-colors w-12 h-16 shrink-0 flex items-center justify-center">
                        {isPlaying ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
                        ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                        )}
                    </button>
                </div>

                <div className="w-full h-[6px] bg-[#1a1a1a] cursor-pointer group/progress relative z-10 shrink-0" onClick={handleSeek}>
                    <div className="h-full bg-breach group-hover/progress:bg-infil transition-colors" style={{ width: `${progress}%` }}></div>
                </div>

                <div className="flex flex-col gap-1 relative z-10 mt-1 flex-1 min-h-0">
                    <div className="flex justify-between items-center md:pb-1 mb-1 shrink-0">
                        <span className="text-infil font-mono text-[13px] uppercase tracking-widest">My tracks</span>

                        <div className="flex items-center gap-2">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="var(--theme-infil)">
                                <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
                            </svg>
                            <input
                                type="range"
                                aria-label="Music volume"
                                min="0"
                                max="1"
                                step="0.01"
                                value={volume}
                                onChange={(e) => setVolume(parseFloat(e.target.value))}
                                className="terminal-slider w-28 h-11 md:h-6 [@media(pointer:coarse)]:!h-11"
                                style={{ '--level': `${volume * 100}%` }}
                            />
                        </div>
                    </div>

                    {/* FIX: CSS Mask visually fades the bottom to hint at more content. pb-6 ensures the last track clears the fade when scrolled down. */}
                    <div 
                        onScroll={showScrollbar} 
                        className={`flex flex-col gap-1 transition-all duration-1000 ease-in-out pr-1 pb-6 overflow-y-auto custom-scrollbar flex-1 min-h-[68px] ${scrollbarVisible ? 'scrollbar-visible' : ''}`}
                        style={{ maskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)', WebkitMaskImage: 'linear-gradient(to bottom, black 65%, transparent 100%)' }}
                    >
                        {TRACKS.map((track, idx) => {
                            const trackName = track.title;
                            const isActive = currentTrack === idx;

                            return (
                                <button
                                    type="button"
                                    key={idx}
                                    onClick={() => select(idx)}
                                    className={`cursor-pointer font-mono text-[12px] text-left uppercase tracking-widest px-2 py-1 min-h-[40px] md:min-h-0 transition-colors flex justify-between items-center shrink-0 ${isActive
                                        ? 'bg-breach text-[#090A0C] font-bold'
                                        : 'text-infil hover:bg-[#1a1a1a]'
                                        }`}
                                >
                                    <span className="truncate pr-2">
                                        {isActive ? '> ' : ''}{trackName}
                                    </span>
                                    <span className="opacity-70 text-[10px]">
                                        {isActive && isPlaying ? '||' : '►'}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                </div>

            </div>
        </div>
    )
}