import React, { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { PROJECTS_DATA } from './projectsData'
import { useMagiStore } from './store'
import { CopyEmail, LinkBlock, LinkCell, LINKEDIN_URL, RESUME_PATH } from './CopyEmail'

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const posterFor = (src) => src.replace(/\.(mp4|webm|mov)$/i, '.poster.webp')

// Gallery videos only download and play while visible, so opening a project doesn't fetch every clip at once.
const GalleryVideo = ({ src, className, onClick }) => {
    const videoRef = useRef(null)

    useEffect(() => {
        const video = videoRef.current
        if (!video || prefersReducedMotion) return
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) video.play().catch(() => {})
            else video.pause()
        }, { threshold: 0.25 })
        observer.observe(video)
        return () => observer.disconnect()
    }, [])

    return (
        <video
            ref={videoRef}
            src={src}
            poster={posterFor(src)}
            preload="none"
            loop
            muted
            playsInline
            className={className}
            onClick={onClick}
        />
    )
}

const MediaRenderer = ({ src, alt, isLogo = false, fill = false, onClick }) => {
    if (!src) return null;

    const isVideo = src.match(/\.(mp4|webm|mov)$/i);

    const mediaClasses = fill
        ? "w-full h-full block object-cover cursor-pointer"
        : isLogo
        ? "max-w-full max-h-full object-contain transition-opacity duration-500 cursor-pointer"
        : "w-full h-auto block opacity-80 group-hover:opacity-100 transition-opacity duration-500 cursor-pointer";

    if (isVideo) {
        return <GalleryVideo src={src} className={mediaClasses} onClick={() => onClick && onClick(src)} />;
    }

    return <img src={src} alt={alt} loading="lazy" decoding="async" className={mediaClasses} onClick={() => onClick && onClick(src)} />;
};

const LightboxVideoPlayer = ({ src, theme, onClose }) => {
    const videoRef = useRef(null)
    const [isPlaying, setIsPlaying] = useState(true)
    const [progress, setProgress] = useState(0)
    const [volume, setVolume] = useState(0.5)
    const [isMuted, setIsMuted] = useState(false)

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.volume = 0.5
        }
    }, [])

    const togglePlay = (e) => {
        e.stopPropagation()
        if (videoRef.current) {
            if (videoRef.current.paused) {
                videoRef.current.play()
                setIsPlaying(true)
            } else {
                videoRef.current.pause()
                setIsPlaying(false)
            }
        }
    }

    const stopVideo = (e) => {
        e.stopPropagation()
        if (videoRef.current) {
            videoRef.current.pause()
            videoRef.current.currentTime = 0
            setIsPlaying(false)
        }
    }

    // iOS ignores volume changes from scripts, so mute is the only sound control that works there.
    const toggleMute = (e) => {
        e.stopPropagation()
        if (!videoRef.current) return
        videoRef.current.muted = !videoRef.current.muted
        setIsMuted(videoRef.current.muted)
    }

    const handleTimeUpdate = () => {
        if (videoRef.current) {
            setProgress((videoRef.current.currentTime / videoRef.current.duration) * 100)
        }
    }

    const handleTimelineClick = (e) => {
        e.stopPropagation()
        if (videoRef.current) {
            const rect = e.currentTarget.getBoundingClientRect()
            const clickX = e.clientX - rect.left
            const percentage = clickX / rect.width
            videoRef.current.currentTime = percentage * videoRef.current.duration
        }
    }

    const handleVolumeChange = (e) => {
        e.stopPropagation()
        const newVol = parseFloat(e.target.value)
        setVolume(newVol)
        if (videoRef.current) videoRef.current.volume = newVol
    }

    return (
        <div className="relative w-full h-full flex flex-col justify-center items-center group pointer-events-auto" onClick={onClose}>
            <video
                ref={videoRef}
                src={src}
                poster={posterFor(src)}
                autoPlay
                playsInline
                className="max-w-[95vw] max-h-[85vh] object-contain shadow-2xl"
                onTimeUpdate={handleTimeUpdate}
                onEnded={() => setIsPlaying(false)}
                onClick={(e) => { e.stopPropagation(); togglePlay(e); }}
            />
            <div
                className="absolute bottom-8 left-1/2 -translate-x-1/2 w-[90%] max-w-4xl bg-[#090A0C]/95 border p-3 md:p-4 flex flex-col gap-2 md:gap-4 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 focus-within:!opacity-100 transition-opacity duration-300"
                style={{ borderColor: theme.breach }}
                onClick={(e) => e.stopPropagation()}
            >
                <div
                    className="w-full h-3 bg-[#111] border border-gray-800 cursor-pointer relative"
                    onClick={handleTimelineClick}
                >
                    <div
                        className="h-full absolute left-0 top-0 transition-all duration-75"
                        style={{ width: `${progress || 0}%`, backgroundColor: theme.infilAlt }}
                    />
                </div>

                <div className="flex justify-between items-center w-full font-mono text-xs md:text-sm">
                    <div className="flex gap-3 md:gap-6 [&>button]:min-h-[44px]">
                        <button onClick={togglePlay} className="hover:text-white tracking-widest transition-colors" style={{ color: theme.breach }}>
                            [{isPlaying ? 'PAUSE' : 'PLAY'}]
                        </button>
                        <button onClick={stopVideo} className="hover:text-white tracking-widest transition-colors" style={{ color: theme.breach }}>
                            [STOP]
                        </button>
                        <button onClick={toggleMute} aria-pressed={isMuted} className="hover:text-white tracking-widest transition-colors" style={{ color: theme.breach }}>
                            [{isMuted ? 'UNMUTE' : 'MUTE'}]
                        </button>
                    </div>

                    <div className="hidden md:flex items-center gap-3 tracking-widest" style={{ color: theme.breach }}>
                        <span>VOL:</span>
                        <input
                            type="range"
                            aria-label="Volume"
                            min="0" max="1" step="0.01"
                            value={volume}
                            onChange={handleVolumeChange}
                            className="w-24 md:w-32 cursor-pointer"
                            style={{ accentColor: theme.infil }}
                        />
                    </div>
                </div>
            </div>
        </div>
    )
}

// NEW: Windows Media Viewer style Pan & Zoom logic
const ZoomableImage = ({ src, onClose }) => {
    const [scale, setScale] = useState(1);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const isDragging = useRef(false);
    const lastPos = useRef({ x: 0, y: 0 });
    const clickStartPos = useRef({ x: 0, y: 0 });
    const pointers = useRef(new Map());
    const pinchDistance = useRef(null);
    const hasPinched = useRef(false);

    const spread = () => {
        const [a, b] = [...pointers.current.values()];
        return Math.hypot(a.x - b.x, a.y - b.y);
    };

    const handleWheel = (e) => {
        e.stopPropagation();
        setScale((prev) => Math.min(Math.max(0.5, prev - e.deltaY * 0.005), 5));
    };

    const handlePointerDown = (e) => {
        e.stopPropagation();
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.current.size === 2) {
            pinchDistance.current = spread();
            hasPinched.current = true;
            return;
        }
        hasPinched.current = false;
        isDragging.current = true;
        lastPos.current = { x: e.clientX, y: e.clientY };
        clickStartPos.current = { x: e.clientX, y: e.clientY };
        document.body.style.cursor = 'grabbing';
    };

    const handlePointerMove = (e) => {
        if (!isDragging.current) return;
        e.stopPropagation();
        if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pointers.current.size === 2) {
            const distance = spread();
            const ratio = distance / pinchDistance.current;
            pinchDistance.current = distance;
            setScale((prev) => Math.min(Math.max(0.5, prev * ratio), 5));
            return;
        }
        if (hasPinched.current) return;
        const dx = e.clientX - lastPos.current.x;
        const dy = e.clientY - lastPos.current.y;
        setPosition((prev) => ({ x: prev.x + dx, y: prev.y + dy }));
        lastPos.current = { x: e.clientX, y: e.clientY };
    };

    const handlePointerUp = (e) => {
        e.stopPropagation();
        if (!pointers.current.delete(e.pointerId)) return;
        if (pointers.current.size > 0) return;
        isDragging.current = false;
        document.body.style.cursor = 'auto';
        if (hasPinched.current) return;

        // If the mouse barely moved, register it as a click to close the lightbox
        const dx = e.clientX - clickStartPos.current.x;
        const dy = e.clientY - clickStartPos.current.y;
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) {
            onClose();
        }
    };

    // Prevent body scroll from interfering with zoom
    useEffect(() => {
        const preventDefault = (e) => e.preventDefault();
        document.body.addEventListener('wheel', preventDefault, { passive: false });
        return () => document.body.removeEventListener('wheel', preventDefault);
    }, []);

    return (
        <div
            className="w-full h-full flex justify-center items-center cursor-grab overflow-hidden select-none touch-none"
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerUp}
        >
            <img
                src={src}
                alt="Fullscreen media"
                draggable={false}
                className="max-w-[95vw] max-h-[95vh] object-contain shadow-2xl pointer-events-none select-none"
                style={{
                    transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                    willChange: 'transform'
                }}
            />
        </div>
    );
};

const ProjectFacts = ({ facts, theme, className = '' }) => {
    if (!facts) return null
    const rows = [
        ['Role', facts.role],
        ['Year', facts.year],
        ['Deliverables', facts.deliverables],
        ['Results', facts.results && facts.results.length ? facts.results : null],
    ].filter(([, value]) => value)

    return (
        <dl className={`grid grid-cols-1 sm:grid-cols-[minmax(6.5rem,auto)_1fr] gap-x-6 gap-y-1 sm:gap-y-2.5 max-w-2xl ${className}`}>
            {rows.map(([label, value]) => (
                <React.Fragment key={label}>
                    <dt className="font-mono text-[11px] md:text-xs tracking-[0.2em] uppercase pt-0.5" style={{ color: theme.infil }}>{label}</dt>
                    <dd className="font-body text-sm md:text-[15px] leading-relaxed text-[#f5f3ef] mb-3 sm:mb-0">
                        {Array.isArray(value) ? (
                            <ul className="flex flex-col gap-1">
                                {value.map((result) => (
                                    <li key={result}><span style={{ color: theme.infil }}>&gt;</span> {result}</li>
                                ))}
                            </ul>
                        ) : value}
                    </dd>
                </React.Fragment>
            ))}
        </dl>
    )
}

// Phones: landscape pieces get the full width, the rest pair up. An odd one out leads on its own.
const phoneRows = (items) => {
    const rows = []
    let run = []
    const flush = () => {
        if (run.length % 2) rows.push([run.shift()])
        while (run.length) rows.push(run.splice(0, 2))
    }
    items.forEach((item) => {
        if (item.ratio > 1.2) { flush(); rows.push([item]) } else run.push(item)
    })
    flush()
    return rows
}

// Untitled sections continue the one above. Phones join them so tall images can pair up across both.
const joinSections = (sections) => sections.reduce((joined, section) => {
    if (section.title || !joined.length) return [...joined, section]
    const last = joined[joined.length - 1]
    return [...joined.slice(0, -1), { ...last, items: [...last.items, ...section.items] }]
}, [])

// Narrow rows stop here instead of growing taller than the screen.
const MAX_ROW_HEIGHT = 640

const GallerySections = ({ sections, projectTitle, theme, isPhone, onOpen }) => (
    <div className="flex flex-col">
        {(isPhone ? joinSections(sections) : sections).map((section, s) => (
            <section key={s} className={section.title ? (s ? 'mt-14 md:mt-20' : '') : 'mt-4 md:mt-5'}>
                {section.title && (
                    <header className="mb-4 md:mb-5">
                        <h2 className="font-serif text-3xl md:text-4xl" style={{ color: theme.breach }}>{section.title}</h2>
                        {section.note && <p className="mt-1 font-body text-sm md:text-[15px] text-[#f5f3ef] opacity-90">{section.note}</p>}
                    </header>
                )}
                <div className="flex flex-col gap-4">
                    {(isPhone ? phoneRows(section.items) : [section.items]).map((row, i) => (
                        <div key={i} className="flex gap-3 md:gap-5" style={{ maxWidth: isPhone ? undefined : row.reduce((sum, item) => sum + item.ratio, 0) * MAX_ROW_HEIGHT }}>
                            {row.map((item) => (
                                <figure key={item.src} className="min-w-0" style={{ flex: `${item.ratio * 10} 1 0%` }}>
                                    <button
                                        type="button"
                                        onClick={() => onOpen(item.src)}
                                        aria-label={`Open ${projectTitle}: ${item.caption || section.title || 'image'}`}
                                        className="block w-full overflow-hidden bg-black border border-[#222222] [@media(hover:hover)]:hover:border-[var(--hover-border)] focus-visible:border-[var(--hover-border)] focus:outline-none transition-colors duration-300"
                                        style={{ aspectRatio: item.ratio }}
                                    >
                                        <MediaRenderer src={item.src} alt="" fill />
                                    </button>
                                    {item.caption && <figcaption className="mt-2 font-mono text-[11px] md:text-xs leading-snug text-[#bdbdbd]">{item.caption}</figcaption>}
                                </figure>
                            ))}
                        </div>
                    ))}
                </div>
            </section>
        ))}
    </div>
)

// Matches Tailwind's md breakpoint.
const phoneQuery = window.matchMedia('(max-width: 767px)')

const useIsPhone = () => {
    const [isPhone, setIsPhone] = useState(phoneQuery.matches)
    useEffect(() => {
        const update = () => setIsPhone(phoneQuery.matches)
        phoneQuery.addEventListener('change', update)
        return () => phoneQuery.removeEventListener('change', update)
    }, [])
    return isPhone
}

export function ProjectExpandedView({ expandedProjectIndex }) {
    const theme = useMagiStore(state => state.theme)
    const setTheme = useMagiStore(state => state.setTheme)
    const lightboxMedia = useMagiStore(state => state.lightboxMedia)
    const setLightboxMedia = useMagiStore(state => state.setLightboxMedia)
    const [isVisible, setIsVisible] = useState(false)
    const [activeProject, setActiveProject] = useState(null)
    const isPhone = useIsPhone()
    const scrollRef = useRef(null)

    // Fade the current project out before swapping in the next one.
    const goToProject = (index) => {
        setIsVisible(false)
        setTimeout(() => useMagiStore.setState({ activeArchiveIndex: index, expandedProject: index }), 350)
    }

    useEffect(() => {
        if (expandedProjectIndex !== null) {
            const project = PROJECTS_DATA[expandedProjectIndex]
            if (project && project.theme) {
                setTheme(project.theme)
            }
            setActiveProject(expandedProjectIndex)
            if (scrollRef.current) scrollRef.current.scrollTop = 0
            const timer = setTimeout(() => setIsVisible(true), activeProject === null ? 800 : 80)
            return () => clearTimeout(timer)
        } else {
            setIsVisible(false)
            useMagiStore.getState().resetTheme()
            const timer = setTimeout(() => setActiveProject(null), 800)
            return () => clearTimeout(timer)
        }
    }, [expandedProjectIndex, setTheme])

    if (activeProject === null) return null

    const project = PROJECTS_DATA[activeProject] || PROJECTS_DATA[0]
    const total = PROJECTS_DATA.length
    const neighbors = [['Previous', '<', (activeProject + total - 1) % total], ['Next', '>', (activeProject + 1) % total]]

    return (
        <div
            className={`absolute inset-0 z-20 pointer-events-none flex flex-col overflow-hidden transition-all duration-700 ease-out
                ${isVisible ? 'opacity-100 bg-black/40 backdrop-blur-sm' : 'opacity-0'}`}
        >
            <style>{`
                .project-scroll::-webkit-scrollbar { width: 4px; }
                .project-scroll::-webkit-scrollbar-track { background: transparent; }
                .project-scroll::-webkit-scrollbar-thumb { background: ${theme.breach}; border-radius: 0; }
                .project-scroll { scrollbar-width: thin; scrollbar-color: ${theme.breach} transparent; }
            `}</style>

            <div className="w-full flex-1 min-h-0 mt-14 lg:mt-16 pointer-events-auto overflow-y-auto overflow-x-hidden project-scroll" ref={scrollRef}>

                <div className="w-full max-w-7xl mx-auto flex flex-col px-4 md:px-12 lg:px-16 pt-4 md:pt-8 pb-24">

                    <div className={`grid grid-cols-1 lg:grid-cols-[5fr_7fr] lg:grid-rows-[auto_1fr] gap-x-10 xl:gap-x-14 gap-y-7 lg:gap-y-8 w-full mb-14 md:mb-20 transition-opacity duration-500 ${isVisible ? 'opacity-100' : 'opacity-0'}`}>
                        <button
                            type="button"
                            onClick={() => setLightboxMedia(project.hero)}
                            aria-label={`Open ${project.title} image`}
                            className={`block w-full self-start lg:col-start-2 lg:row-start-1 focus:outline-none border border-transparent focus-visible:border-white ${project.facts ? '' : 'lg:row-span-2'}`}
                        >
                            <img src={project.hero} alt="" className={`block w-full h-auto ${project.heroBackground ? 'object-contain' : 'object-cover'}`} style={{ aspectRatio: project.heroRatio, objectPosition: project.heroPosition, backgroundColor: project.heroBackground }} />
                        </button>
                        <div className={`lg:col-start-1 lg:row-start-1 ${project.facts ? 'lg:row-span-2' : ''}`}>
                            <h1 className="text-[clamp(34px,11vw,48px)] md:text-7xl font-serif lg:-mt-3" style={{ color: theme.breach }}>{project.title}</h1>
                            <div className="flex flex-col md:flex-row md:flex-wrap gap-x-6 gap-y-1 font-mono text-xs md:text-[13px] tracking-wider mt-4">
                                {project.roles.map((role) => (
                                    <span key={role} className="md:whitespace-nowrap" style={{ color: theme.infil }}>{role}</span>
                                ))}
                            </div>
                            <ProjectFacts facts={project.facts} theme={theme} className="mt-7" />
                        </div>
                        <p
                            className={`${project.facts ? 'lg:col-start-2' : 'lg:col-start-1'} lg:row-start-2 text-sm md:text-base leading-relaxed text-[#f5f3ef] opacity-90 max-w-2xl font-body`}
                            style={{ whiteSpace: 'pre-line' }}
                            dangerouslySetInnerHTML={{ __html: project.description }}
                        />
                    </div>

                        <div className={`transition-opacity duration-500 ${isVisible ? 'opacity-100' : 'opacity-0'}`} style={{ '--hover-border': theme.infil }}>
                            <GallerySections sections={project.sections} projectTitle={project.title} theme={theme} isPhone={isPhone} onOpen={setLightboxMedia} />
                        </div>

                    <nav aria-label="More projects" className={`mt-16 md:mt-20 grid grid-cols-2 gap-px border transition-opacity duration-500 ${isVisible ? 'opacity-100' : 'opacity-0'}`} style={{ backgroundColor: theme.breach, borderColor: theme.breach }}>
                        {neighbors.map(([label, arrow, index]) => (
                            <button
                                key={label}
                                type="button"
                                onClick={() => goToProject(index)}
                                className={`group bg-[#090A0C] [@media(hover:hover)]:hover:!bg-[color:var(--theme-breach)] min-h-[84px] md:min-h-[112px] px-3 md:px-6 py-4 flex items-center md:gap-6 transition-colors duration-300 ${label === 'Next' ? 'flex-row-reverse text-right' : 'text-left'}`}
                                style={{ color: theme.breach }}
                            >
                                <span className="hidden md:block font-mono text-2xl font-black [@media(hover:hover)]:group-hover:text-[#090A0C]">{arrow}</span>
                                <span className="min-w-0 flex-1 [@media(hover:hover)]:group-hover:text-[#090A0C]">
                                    <span className={`flex items-center gap-2 font-mono text-[11px] md:text-xs tracking-[0.12em] md:tracking-[0.2em] uppercase ${label === 'Next' ? 'flex-row-reverse' : ''}`}>
                                        <span className="md:hidden text-base font-black leading-none">{arrow}</span>{label}
                                    </span>
                                    <span className="block !font-serif text-[clamp(14px,4.6vw,20px)] md:text-3xl leading-tight mt-1">{PROJECTS_DATA[index].title}</span>
                                </span>
                            </button>
                        ))}
                    </nav>

                    <div className={`mt-16 flex flex-col gap-4 max-w-xl transition-opacity duration-1000 delay-[600ms] ${isVisible ? 'opacity-100' : 'opacity-0'}`}>
                        <div className="font-mono text-xs md:text-sm tracking-[0.2em] uppercase" style={{ color: theme.breach }}>
                            Like this work?
                        </div>
                        <LinkBlock>
                            <CopyEmail />
                            <LinkCell href={RESUME_PATH}>Resume</LinkCell>
                            <LinkCell href={LINKEDIN_URL}>LinkedIn</LinkCell>
                        </LinkBlock>
                    </div>

                </div>
            </div>

            {/* Lightbox Overlay via Portal to escape overflow-hidden containers */}
            {lightboxMedia && createPortal(
                <div
                    className="fixed inset-0 z-[100] bg-black/95 backdrop-blur-md flex justify-center items-center pointer-events-auto animate-pop-in select-none"
                >
                    {lightboxMedia.match(/\.(mp4|webm|mov)$/i) ? (
                        <LightboxVideoPlayer src={lightboxMedia} theme={theme} onClose={() => setLightboxMedia(null)} />
                    ) : (
                        <ZoomableImage src={lightboxMedia} onClose={() => setLightboxMedia(null)} />
                    )}
                    <button type="button" autoFocus onClick={() => setLightboxMedia(null)} className="absolute top-4 right-4 min-h-[44px] px-3 bg-[#090A0C] border font-mono text-xs tracking-[0.2em] hover:text-white transition-colors focus:outline-none" style={{ borderColor: theme.breach, color: theme.breach }}>
                        [ CLOSE ]
                    </button>
                </div>,
                document.body
            )}
        </div>
    )
}