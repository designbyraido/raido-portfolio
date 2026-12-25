// What the page says, one line per step. [X] is a name on the screen, {X} a key, ~id~ a link to that exercise. A step's recording is rec/<exercise>_<n>.mp4.
const DOWNLOAD = { file: 'R-SIGNAL_alpha_three_1_0.zip', version: 'alpha three.1.0', size: '81 MB' };

const EXERCISES = [
	{ id: 'first', name: 'First picture', min: 3, lesson: 'FIRST PICTURE', learn: 'a clip, a look, a saved frame', done: 'first-picture', steps: [
		['Drop a clip', 'Drop a video or a picture of yours onto the canvas, or press [USE BLAST_COLOR] in the lesson\'s box.'],
		['Point at the looks', 'The [LOOKS] card shows your clip in other looks. Point at one and the big picture shows it, without changing anything yet.'],
		['Pick one', 'Click the one you like. Your channel has it now, with cards you can change later. [DICE] mixes new ones.'],
		['Play', 'Press {Space}. {Space} again pauses.'],
		['Save the frame', 'Stop at a moment you like, then [FILE] > [SAVE FRAME]. The first time it asks for a folder. The PNG has the project\'s full size, not the size on your screen.'] ],
		see: 'Your clip as a print in two inks, or in whichever look you picked, saved as a picture you can share.' },
	{ id: 'music', name: 'Move to the music', min: 5, lesson: 'MOVE TO THE MUSIC', learn: 'the chips, BLOOM, a first video', done: 'move-to-the-music', steps: [
		['Add a song', 'This clip is made of characters. Drop a song onto the canvas, or press [USE EMPIRE PLAZA].'],
		['Listen', 'Press {Space}. The chips above the cards show what they hear: [KICK], [BASS], [MIDS], [HIGHS] and [BEAT].'],
		['Drag the kick onto a slider', 'Drag [KICK] onto [Glyph Scale]. Every kick makes the characters bigger.'],
		['How strong?', 'The small handle on the slider sets it. Drag it further to the right, or to the left of your value to make them shrink instead.'],
		['Add a glow', 'Click [BLOOM] in [MODULES] on the left.'],
		['Give it the hats', 'Drag [HIGHS] onto its [Intensity].'],
		['Make a video', '[FILE] > [EXPORT...], [RANGE: LOOP], then [EXPORT]. You get the 14 seconds inside the LOOP, with the sound. An export has the same hits you just saw.'] ],
		see: 'Characters that swell with every kick and light up with the hats. The video moves exactly as it did on your screen.' },
	{ id: 'layers', name: 'Layers', min: 5, lesson: 'LAYERS', learn: 'channels, a clip inside letters, shapes in space', done: 'layers', steps: [
		['Split the screen', 'Every row on the right is a layer. On the [LOOKS] card, press [SPLIT SCREEN]: two copies in other looks, side by side.'],
		['Take it back', '{Ctrl+Z} takes back one thing at a time. Press it once: the three are one again.'],
		['Add a title', '[+ ADD CHANNEL], then [TEXT].'],
		['Type a word', 'Click anywhere else when it\'s done.'],
		['Put the clip inside the letters', 'Click the clip\'s channel, open [MASK], set [MODE] to [CHANNEL] and pick the text.'],
		['Add shapes', '[+ ADD CHANNEL], then [SHAPES].'],
		['Fill them with the clip', '[FILL], [ANOTHER CHANNEL], then pick the clip. Every shape is a screen now.'],
		['Bring the letters to the front', 'The top row is in front. Drag the [SHAPES] row below the clip\'s row, then click the little square on the clip\'s row to show it again.'],
		['Turn them', 'Drag the ball in the picture\'s corner. [Depth], on the card, pulls the shapes apart.'] ],
		see: 'A word filled with your clip, in front of a wall of small screens that turns in space.' },
	{ id: 'track', name: 'Build a TRACK', min: 5, lesson: 'BUILD A TRACK', learn: 'ARRANGE, a fade, recorded moves, LOOP', done: 'build-a-track', steps: [
		['Open ARRANGE', 'Press {Tab}. You see the whole TRACK: a lane for each channel, clips as blocks, the sound as a wave.'],
		['Zoom in', 'Your clip is tiny, because the song is five minutes long. Put the mouse over it and roll the wheel.'],
		['More clips', 'Press [USE THREE CLIPS]. For your own: select a few files in Explorer, hold {Shift} and drop them on the picture\'s lane. They play one after another.'],
		['Make one longer', 'Drag the right end of the last clip further to the right. Dragging its middle moves the whole clip instead, and where no clip is, the film is black.'],
		['Draw a fade', 'The dashed line is the channel\'s [Opacity]. On the first clip, double-click low at its start, then high a little later.'],
		['Record a move', 'Click the ruler above a later clip, turn [AUTO REC] on (in a small window it\'s in the [OUTPUT] menu), press {Space} and move [Brightness]. What you do is written into the TRACK.'],
		['Loop all of them', 'Click the first clip, hold {Shift} and click the last one, then press {Ctrl+L}. The LOOP goes around everything between them.'],
		['Export your film', '[FILE] > [EXPORT...], [RANGE: LOOP], then [EXPORT].'] ],
		see: 'A little film: it fades in, changes clips in time with the song, and flares up where you moved the slider.' },
	{ id: 'depth', name: 'Into depth', min: 8, learn: 'tiles in space, slabs, one clip in four materials', start: 'into-depth-start', done: 'into-depth', steps: [
		['Break the picture into tiles', 'Open the start project with [FILE] > [OPEN...] and press {Space}. In [MODULES], under SPACE AND TIME, click [DEPTH]. Bright parts come near, dark ones stay back.'],
		['Turn it', 'Drag the ball in the picture\'s top right corner. A double-click on it looks straight ahead again.'],
		['Another kind of depth', '[NEAR IS] says what counts as near. [PUFFED] swells every shape like a balloon. Try [MOVEMENT] too.'],
		['Cut it into slabs', 'On the card, [PRESETS] > [KICK APART]: four slabs that jump apart on every kick. Roll the wheel over the card until you see [Apart], which sets how far from each other they stand.'],
		['Four materials', 'Open the start project again. On the [LOOKS] card, press [DEPTH SPLIT]: lines, characters, your clip and loose squares, each at its own depth. They trade places every bar.'] ],
		see: 'One clip as four layers floating in space, pulled apart by the kick. {Ctrl+Z} brings the plain clip back.' },
	{ id: 'melt', name: 'Melt it', min: 8, learn: 'a melting picture, a mask, blocks that fall ill', start: 'melt-it-start', done: 'melt-it', steps: [
		['Let the old picture drag on', 'Open the start project. It has the same clips twice: [BROKEN] on top, [CLEAN] under it. Click [BROKEN], then [DATAMOSH] in [MODULES], and press {Space}. At every cut the old picture is pulled along by the new one.'],
		['Let the sound pull it', 'On the card, [PRESETS] > [EQUALIZER]. Now every frequency drags its own columns.'],
		['Break only a part', 'Open [MASK] and set [MODE] to [SHAPES]. Strips move over the picture: inside them it is broken, between them you see [CLEAN]. [SHAPE] and [PRESETS] have more.'],
		['Make it sick', 'Click [CORRUPTION] in [MODULES]. On every hit a few blocks break, infect their neighbors and heal. The small picture on the card shows which ones are sick.'] ],
		see: 'A clean clip with moving strips of damage that follow the music.' },
	{ id: 'words', name: 'Words on the beat', min: 8, learn: 'TEXT, TAP ALONG, colors that react', start: 'words-on-the-beat-start', done: 'words-on-the-beat', steps: [
		['Type the words', 'Open the start project. [+ ADD CHANNEL], [TEXT], then type: {NIGHT / DRIVE / NO / SLEEP}. Each part between the slashes shows by itself.'],
		['Tap the rhythm', 'Here you decide when each word appears. Roll the wheel over the card until you see [TAP ALONG] and turn it on. Press {Space} to play. Press {N} when you want to see NIGHT, {N} again for DRIVE, and so on, like tapping along to the song. After SLEEP comes NIGHT again, so keep going until the [LOOP] starts over. Then turn [TAP ALONG] off: the words now appear by themselves at the moments you pressed {N}.'],
		['Color on the kick', 'Scroll back to [COLOR]. Drag [KICK] onto it and choose [BLEND TO A 2ND COLOR]. Click the second color to pick your own.'],
		['Letters with weight', 'Click [DEPTH] in [MODULES], then [PRESETS] > [PUFFED UP].'] ],
		see: 'Your words in the rhythm you tapped, changing color on every kick. They stay there when you scrub or export.' },
	{ id: 'live', name: 'Play it live', min: 10, learn: 'MACROS, variations, MIDI, a second screen', start: 'play-it-live-start', done: 'play-it-live', steps: [
		['Add eight knobs', 'Open the start project and press {Space}. At the end of the list in [MODULES], click [MACROS].'],
		['One knob, two sliders', 'Click [1] beside KNOB. Open the [GLYPH CELLS] card and click [Glyph Scale]. Go back to [MACROS] with the strip under the cards, click [1] again, then click [Intensity] on the [BLOOM] card.'],
		['Turn it', 'Drag [KNOB 1]. Both sliders move, each between its own MIN and MAX.'],
		['Store what you like', '[NEW] stores the knobs as a variation. Move them, press [NEW] again, and jump between the two. [RAND] throws them anywhere.'],
		['With a MIDI pad or knob (optional)', 'Press {Ctrl+M}, click [KNOB 1], then turn a knob on your device. The same works for variations, [PLAY] and most buttons. {Esc} ends it.'],
		['On a second screen', '[POPOUT] opens the picture in its own window (in a small window it\'s in the [OUTPUT] menu). Move it to the projector or the second monitor and press {F} in it for fullscreen.'] ],
		see: 'A picture you can play with one hand, and a clean fullscreen output for the audience.' },
	{ id: 'own', name: 'Your own piece', min: 15, learn: 'everything together, with your song and your clips', done: 'your-own-piece', steps: [
		['A song and its speed', '[FILE] > [NEW], then drop a song onto the canvas. Click the [BPM] and type its speed, or press [TAP] in time with it. No song at hand? Empire Plaza is in the folder [data\\learn], at 140 BPM.'],
		['Two clips', 'Hold {Shift} and drop two videos or pictures onto the canvas. They play one after the other, four bars each. More about clips in ~track~.'],
		['A look', 'The [LOOKS] card opens by itself. Pick one, and press {Space}. As in ~first~.'],
		['Something that moves', 'Open the [PICTURE] card and drag [KICK] onto [Picture Scale]. Roll the wheel over the card and drag [HIGHS] onto [Brightness]. As in ~music~.'],
		['A title', '[+ ADD CHANNEL], [TEXT], and type a few words with slashes between them. Then turn on [TAP ALONG], press {Space}, and press {N} each time the next word should appear, until the last clip ends. As in ~words~.'],
		['One thing that breaks', 'Click your clips\' channel, then one effect in [MODULES]: [TEAR] for hard beats, [TRAILS] for slow and dreamy music, [VHS / SIGNAL] for warm and old. More damage in ~melt~.'],
		['An ending', 'Press {Tab} and roll the wheel over your clips. On the last one, double-click the dashed line in the middle, then low at the end: it fades out. Click the first clip, {Shift}-click the last one and press {Ctrl+L}.'],
		['Export and share', '[FILE] > [EXPORT...], [RANGE: LOOP], [EXPORT]. If you like, show it in the Discord where you got this link.'] ],
		see: 'Fourteen seconds or more that are yours: your song, your pictures, your words.' },
];

const LOOKS = [
	['KICK APART', 'kick-apart', 'Slabs of depth that the kick pulls apart', 1],
	['RISO', 'riso', 'Pink and blue ink, as from a print shop', 0],
	['NEON', 'neon', 'Characters in two loud colors', 1],
	['SHATTER', 'shatter', 'Broken pieces in space', 1],
	['STAR MAP', 'star-map', 'Print dots, and lines between the bright spots', 0],
	['GLOW', 'glow', 'A gradient that follows the shapes', 0],
	['CONTOURS', 'contours', 'Only the lines of equal depth', 0],
	['BAD TV', 'bad-tv', 'A set that loses the picture', 0],
	['PATCHES', 'patches', 'Boxes that follow the bright parts', 1],
	['BLUEPRINT', 'blueprint', 'White line patterns on blue', 0],
	['CLOTH', 'cloth', 'Characters on a surface in space', 0],
	['HONEYCOMB', 'honeycomb', 'Hexagons that swing', 0],
];

const NEW = [
	['alpha three.1.0', [
		'Channels, groups and masks: every row is a layer with its own effects.',
		'The TRACK: clips, ARRANGE, automation you draw or record, a LOOP.',
		'Chips: drag KICK, BASS, HIGHS or a MIDI pad onto any slider or color.',
		'LOOKS: more than 50 ready looks, shown on your own clip.',
		'Text, shapes and solid colors as channels.',
		'DEPTH, DATAMOSH, CORRUPTION, TRACKING, LINES and more new effects.',
		'MIDI: pads, knobs, notes, clock, and MACROS.',
		'Five lessons inside the app, and FILE > REPORT A PROBLEM.',
		'Projects from alpha three.0.1 and earlier don\'t open as they were.' ] ],
];

const KNOWN = [
	'Windows only (10 and 11, 64-bit).',
	'Tested on NVIDIA graphics only. If you have Intel or AMD graphics, please say how it runs.',
	'Webcams have only been tried with a virtual camera. If yours stays black, pick it again in the channel\'s INPUT.',
	'A channel saved on CAPTURE doesn\'t capture again when the project opens: pick CAPTURE again, then the window.',
	'MIDI from Ableton or another app on the same computer needs a virtual MIDI port, such as loopMIDI. That hasn\'t been tested yet.',
	'In H.264 videos, a very slow color change over a large flat area can move in small steps. ProRes and PNG frames are smooth.',
];

// Every effect in MODULES, in its order: group, name, loop (fx/<file>), what it does, the exercise that uses it.
const EFFECTS = [
	['Image generator', 'DITHER', 'dither', 'Dots, lines and patterns, down to CMYK print screens.', ''],
	['Image generator', 'GLYPH CELLS', 'glyph-cells', 'The picture as characters, words or your own SVG shapes.', 'music'],
	['Generator effects', 'COLOR', 'color', 'One color, a palette from the clip, or a gradient that flows along.', ''],
	['Generator effects', 'JITTER', 'jitter', 'Characters that swap, one by one or in whole patches.', ''],
	['Generator effects', 'MOTION DISTORT', 'motion-distort', 'Characters grow and brighten where the clip moves.', ''],
	['Generator effects', 'REACTIVITY', 'reactivity', 'Every character brightens, grows or moves with the sound.', ''],
	['Glitch', 'BAD SIGNAL', 'bad-signal', 'A broken TV signal: it rolls, leans, folds and frays.', ''],
	['Glitch', 'BLOCKS', 'blocks', 'Blocks of color or picture land on the image, on the beat.', ''],
	['Glitch', 'CORRUPTION', 'corruption', 'Blocks break on a hit, infect their neighbors and heal.', 'melt'],
	['Glitch', 'DATAMOSH', 'datamosh', 'The old picture is dragged along by the new one.', 'melt'],
	['Glitch', 'LINES', 'lines', 'Contours like on a map, drawn from the picture\'s depth.', 'depth'],
	['Glitch', 'SMEAR', 'smear', 'Pixels sorted into streaks, like paint that runs.', ''],
	['Glitch', 'TEAR', 'tear', 'Slices that slide sideways or jump, on the beat.', 'own'],
	['Glitch', 'TRACKING', 'tracking', 'Finds bright or moving parts and keeps boxes and lines on them.', ''],
	['Glitch', 'TYPE MELT', 'type-melt', 'Characters are pulled off their grid and pile up.', ''],
	['Space and time', 'VIDEO RHYTHM', 'video-rhythm', 'The clip stutters, repeats or runs back in time with the song.', ''],
	['Space and time', 'ARRAY', 'array', 'Copies as a grid, a mirror or a kaleidoscope.', ''],
	['Space and time', 'DEPTH', 'depth', 'Tiles, slabs or a surface in space, and a camera that moves past.', 'depth'],
	['Space and time', 'SPLIT', 'split', 'Several channels side by side that change places on the beat.', 'layers'],
	['Space and time', 'TRAILS', 'trails', 'Fading ghosts behind everything that moves.', 'own'],
	['Light', 'BLOOM', 'bloom', 'Bright parts glow and spill their light.', 'music'],
	['Screen', 'CRT', 'crt', 'An old tube: curved glass, lines, phosphor dots.', ''],
	['Screen', 'SCREEN CAMERA', 'screen-camera', 'The picture filmed off a real screen, close and tilted.', ''],
	['Screen', 'VHS / SIGNAL', 'vhs-signal', 'Tape: bleeding color, wobble, snow.', 'own'],
	['Control', 'MACROS', 'macros', 'One knob that turns many sliders, and variations to jump between.', 'live'],
];

// What goes in and out, and what else is easy to miss.
const INOUT = [
	['Goes in', ['Video, pictures (PNG with transparency) and SVG shapes', 'Songs and other sound files', 'Live sound: a microphone, an audio interface, or what the computer plays', 'MIDI: pads, keys, knobs and clock', 'A webcam (so far only tried with a virtual camera)', 'Any window or screen, captured live']],
	['Comes out', ['Single pictures as PNG', 'PNG frames with the sound beside them', 'H.264 video', 'ProRes, with transparency in 4444', 'REC: a recording of what you play live', 'A clean fullscreen picture on a second screen']],
	['Easy to miss', ['Any slider can follow the sound, a beat, a MIDI pad, or a line you draw on the TRACK', 'Gradients that flow, turn and pulse', 'Masks from brightness, shapes, depth, or another channel', 'Your own looks and presets, saved for later', 'MIDI notes you record and edit like clips', 'Text that changes word by word in the rhythm you tap']],
];
