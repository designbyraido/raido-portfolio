import { SONG_RATE, SONG_SIZE, SONG_SPEED } from './songHistory'

export const CELL = 800 / 512

// Shader code for the shape of the ground, shared by the terrain and everything that sits on it.
export const GROUND_GLSL = /* glsl */`
uniform sampler2D uDisplacement;
uniform float uGravityRadius;
uniform float uAudioImpact;
uniform float uAudioGlow;
uniform float uBlurSpread;
uniform float uSeedX;
uniform float uSeedY;
uniform float uTime;
uniform float uActivity;
uniform vec3 uWaveRadii;
uniform vec3 uWaveIntensities;
uniform sampler2D uSong;
uniform float uSongHead;
uniform float uSongAmount;
uniform float uHasImage;
uniform float uSongWidth;
uniform vec2 uLayers;
uniform float uScan;
uniform vec4 uWave;
uniform float uLow;
uniform float uThump;
uniform vec2 uCenter;
uniform vec3 uPings[4];
uniform vec2 uShift;
uniform vec2 uFrac;
varying float vSongGlow;
varying float vSongKick;

varying float vElevation;
varying float vCraterDip;
varying float vLandSignal; 
varying float vActivityGlow; 
varying float vTravelingGlow;
varying float vCraterAudioGlow; 

float hash(vec2 p) { p = fract(p * 0.6180339887); p *= 25.0; return fract(p.x * p.y * (p.x + p.y)); }
float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i + vec2(0.0,0.0)), hash(i + vec2(1.0,0.0)), u.x),
               mix(hash(i + vec2(0.0,1.0)), hash(i + vec2(1.0,1.0)), u.x), u.y);
}
float fbm(vec2 p) {
    float f = 0.0; float amp = 0.5; mat2 m = mat2(0.8, 0.6, -0.6, 0.8); 
    for(int i = 0; i < 4; i++) { f += amp * noise(p); p = m * p * 2.0; amp *= 0.5; } return f;
}

vec4 getBlurredTexture(sampler2D tex, vec2 uv, float spread) {
    vec4 color = vec4(0.0); float offset = spread / 512.0; 
    color += texture2D(tex, uv + vec2(-offset, -offset)); color += texture2D(tex, uv + vec2(0.0, -offset)); color += texture2D(tex, uv + vec2(offset, -offset));
    color += texture2D(tex, uv + vec2(-offset, 0.0)); color += texture2D(tex, uv + vec2(0.0, 0.0)); color += texture2D(tex, uv + vec2(offset, 0.0));
    color += texture2D(tex, uv + vec2(-offset, offset)); color += texture2D(tex, uv + vec2(0.0, offset)); color += texture2D(tex, uv + vec2(offset, offset));
    return color / 9.0; 
}

// Height of the ground at a grid point. Travelling moves the ground by whole cells (uShift) and the rest
// by sliding the grid (uFrac), so the lines never swim. The song always starts at the sphere.
float groundAt(vec2 grid) {
    vec2 world = grid + uShift;
    vec2 worldUv = world / 800.0 + 0.5;
    vec2 viewUv = grid / 800.0 + 0.5;
    vec2 uSeed = vec2(uSeedX, uSeedY);
    vec2 uvScale = (worldUv * 48.0) + uSeed; 
    vec2 perfectPos = grid - uFrac;

    vec2 warp = vec2(fbm(uvScale + vec2(0.0, 0.0)), fbm(uvScale + vec2(5.2, 1.3)));
    vec2 craterCenter = mix(vec2(-6.0, -5.0), uCenter, uScan);
    float distFromCenter = distance(perfectPos, craterCenter);

    float staticBaseRadius = 5.25 + (uGravityRadius * 4.5);
    float craterNoise = fbm(perfectPos * 0.35 + uSeed); 
    float staticTerrainRadius = staticBaseRadius + (craterNoise * 6.75);

    float foregroundDampener = mix(0.15, 1.0, smoothstep(-50.0, -10.0, perfectPos.y));
    float craterShield = smoothstep(staticTerrainRadius * 2.5, staticTerrainRadius * 0.8, distFromCenter) * 0.4;
    float baseNoiseRaw = fbm(uvScale * 0.5 + warp * 1.2) + craterShield;

    float waterLevel = mix(0.35, 0.45, fract(sin(dot(uSeed, vec2(12.9898, 78.233))) * 43758.5453));
    float plainsBase = smoothstep(waterLevel, waterLevel + 0.3, baseNoiseRaw);

    vec2 mountainUv = uvScale * 0.8 + vec2(-10.0, 20.0);
    mountainUv += warp * 0.6; 

    float microNoiseRaw = noise(uvScale * 3.5 + vec2(42.0, 11.0));
    float platNoiseRaw = noise(uvScale * 0.35 + vec2(15.0, -10.0) + warp * 0.2); 
    float volcNoiseRaw = noise(mountainUv);

    float m1 = smoothstep(0.7, 1.0, microNoiseRaw);
    float m2 = smoothstep(0.88, 0.93, platNoiseRaw); 
    float m3 = smoothstep(0.975, 1.0, volcNoiseRaw);

    float combinedSignal = plainsBase + m1 + m2 + m3;
    float geoMask = smoothstep(0.0, 0.15, combinedSignal);

    float plains = pow(plainsBase, 2.0) * 5.0;
    float spireShield = smoothstep(120.0, 260.0, perfectPos.y); 

    float microSpires = pow(m1, 2.0) * 12.0;
    float plateaus = 0.0;
    float volcanoes = 0.0;
    // The big peaks only stand far away, so nothing closer pays for them.
    if (spireShield > 0.0) {
    float plateauBumps = fbm(uvScale * 2.5) * 4.0; 
    plateaus = (m2 * 28.0 + (m2 * plateauBumps)) * spireShield; 

    float calderaChance = noise(mountainUv * 0.5 + vec2(10.0, 50.0));
    float calderaDip = smoothstep(0.92, 1.0, volcNoiseRaw) * smoothstep(0.4, 0.6, calderaChance) * 0.85; 

    float sheerErosion = fbm(mountainUv * 2.0 + warp);
    float carveMask = smoothstep(0.3, 0.7, sheerErosion);

    float volcShape = max(0.0, m3 - calderaDip);
    volcShape *= mix(0.3, 1.0, carveMask);

    float facets = abs(fbm(mountainUv * 3.0)) * 0.5;
    float ridges = pow(1.0 - abs(noise(mountainUv * 1.8)), 3.0) * 0.8;

    volcanoes = (pow(volcShape, 1.3) + (volcShape * facets) + (volcShape * ridges)) * 65.0 * spireShield;
    }

    float rawElevation = (plains + microSpires + plateaus + volcanoes) * geoMask * foregroundDampener; 
    float craterSmoothing = smoothstep(staticTerrainRadius * 0.5, staticTerrainRadius * 1.8, distFromCenter);
    float baseElevation = rawElevation * craterSmoothing;

    vec4 texColor = uHasImage > 0.5 ? getBlurredTexture(uDisplacement, fract(worldUv), uBlurSpread) : vec4(0.0);
    float texH = (texColor.r + texColor.g + texColor.b) / 3.0;

    texH = pow(texH, 4.0); 
    texH = smoothstep(0.05, 0.9, texH);

    float edgeMask = smoothstep(0.0, 0.03, viewUv.x) * (1.0 - smoothstep(0.97, 1.0, viewUv.x)) * smoothstep(0.0, 0.03, viewUv.y) * (1.0 - smoothstep(0.97, 1.0, viewUv.y));
    float imageShield = smoothstep(staticTerrainRadius * 1.2, staticTerrainRadius * 4.0, distFromCenter);

    float imgElevation = texH * 80.0 * imageShield * edgeMask * foregroundDampener; 
    float elevation = baseElevation + imgElevation;
    vLandSignal = combinedSignal + (texH * imageShield * edgeMask * foregroundDampener);

    float repulsion = smoothstep(staticTerrainRadius * 0.8, staticTerrainRadius * 2.5, distFromCenter);
    if (repulsion < 1.0) elevation = mix(fbm(uvScale * 1.5) * 2.0 * geoMask, elevation, repulsion);

    // The landscape becomes the song: distance from the sphere is time since the sound was played.
    vSongGlow = 0.0;
    vSongKick = 0.0;
    if (uSongAmount > 0.0) {
        vec2 fromSphere = perfectPos - craterCenter;
        float songDist = length(fromSphere * vec2(0.35, 1.0));
        float delay = songDist / ${SONG_SPEED}.0;
        // Low notes rise behind the sphere, high notes out at the sides. A little warp keeps it from looking mirrored.
        float pitch = clamp(abs(fromSphere.x - 2.0 + (mix(warp.x, noise(world * 0.05 + uSeed), uScan) - 0.5) * mix(5.0, 9.0, uScan)) / uSongWidth, 0.0, 1.0);
        vec4 song = texture2D(uSong, vec2((uSongHead - 1.0 - delay * ${SONG_RATE}.0) / ${SONG_SIZE}.0, mix(0.03, 0.97, pitch)));
        song *= 1.0 - smoothstep(6.0, 8.0, delay);

        // Spikes stay put, one grid point wide, and shoot up as the hi-hats pass through them.
        vec2 gridPoint = floor(world / 1.5625 + 0.5);
        float spike = step(0.88, fract(sin(dot(gridPoint, vec2(12.9898, 78.233))) * 43758.5453)) * smoothstep(0.25, 0.6, pitch);

        float distanceRise = mix(0.4, 1.0, smoothstep(0.0, 40.0, perfectPos.y));
        float songHeight = song.r * mix(19.0, 9.0, pitch) + song.g * 5.0 + song.b * spike * 12.0 * (1.0 - uScan);
        songHeight *= distanceRise * uSongAmount * mix(1.0, 0.85, uScan);

        elevation = elevation * mix(1.0, mix(0.12, 0.03, uScan), uSongAmount * (1.0 - uHasImage)) + songHeight;
        // Slow hills under the music, so quiet stretches still have a shape.
        elevation += noise(world * 0.07 + uSeed) * 7.0 * uScan * uSongAmount * (1.0 - uHasImage);
        vLandSignal = mix(vLandSignal, 0.7 + songHeight * 0.1, uSongAmount * (1.0 - uHasImage));
        vSongGlow = song.b * spike * 0.9 * uSongAmount;
        // Breaking the ridge up sideways closes the red lines into loops, like regions on a map.
        float loops = noise(vec2(world.x * 0.16, songDist * 0.1 - uSongHead / ${SONG_RATE}.0 * ${SONG_SPEED}.0 * 0.1) + uSeed);
        vSongKick = song.a * smoothstep(0.1, 0.45, loops) * uSongAmount;
    }

    // The solid weighs on the ground: a well under it, and every sound that leaves the glass rolls out of it as a ring.
    float presence = max(uScan, uSongAmount);
    if (presence > 0.0) {
        float near = distance(perfectPos, uCenter);
        float ringAt = 0.22 + near / 24.0;
        vec4 ring = texture2D(uSong, vec2((uSongHead - 1.0 - ringAt * ${SONG_RATE}.0) / ${SONG_SIZE}.0, 0.05)) * uSongAmount;
        // Seen this low, a slope that rises toward the viewer hides what is behind it. So the bowl is stretched
        // front to back and the land in front of it stays low, which keeps the bottom in view under the glass.
        vec2 bowl = perfectPos - uCenter;
        float front = smoothstep(6.0, -10.0, bowl.y);
        float reach = length(bowl * vec2(1.0, mix(0.5, 0.38, front)));
        elevation *= mix(1.0, smoothstep(3.0, mix(20.0, 34.0, front), reach), presence * mix(0.85, 0.95, front));
        elevation += (ring.g * 10.0 + ring.r * 2.0) * exp(-near / 20.0) * smoothstep(1.0, 6.0, near) * mix(0.05, 1.0, smoothstep(-2.0, 12.0, bowl.y));
        elevation -= presence * (6.0 + uThump * uSongAmount * 5.5) * exp(-reach * reach / 75.0);
        vLandSignal = mix(vLandSignal, 1.0, presence * exp(-near * near / 200.0));
    }

    float dynamicRadius = staticTerrainRadius + (uActivity * 2.5) + (uAudioImpact * 12.8);

    float craterIsolationMask = 1.0 - smoothstep(dynamicRadius * 0.5, dynamicRadius * 3.5, distFromCenter);
    float lightShockwave = 1.0 - smoothstep(0.0, dynamicRadius * 35.0, distFromCenter);

    float wavePhase = distFromCenter * 0.15 - (uTime * 12.0);
    float hoverRipple = sin(wavePhase) * 4.0 * craterIsolationMask; 
    float softBand = pow(cos(wavePhase) * 0.5 + 0.5, 8.0);
    float hoverGlow = softBand * lightShockwave * craterIsolationMask * 2.5;

    float totalWaveHeight = 0.0;
    float totalWaveGlow = 0.0;
    float lightPulseWave = 0.0;

    float dists[3];
    dists[0] = abs(distFromCenter - uWaveRadii.x);
    dists[1] = abs(distFromCenter - uWaveRadii.y);
    dists[2] = abs(distFromCenter - uWaveRadii.z);

    float intens[3];
    intens[0] = uWaveIntensities.x;
    intens[1] = uWaveIntensities.y;
    intens[2] = uWaveIntensities.z;

    for(int i=0; i<3; i++) {
        float waveProfile = exp(-pow(dists[i] / 4.0, 2.0));
        float lightProfile = exp(-pow(dists[i] / 1.5, 2.0));
        totalWaveHeight += waveProfile * intens[i] * 12.0;
        totalWaveGlow += waveProfile * intens[i] * 3.5; 
        lightPulseWave += lightProfile * intens[i] * 1.5; 
    }

    // The kick ridges in the song landscape replace the round shockwaves.
    float waves = craterIsolationMask * (1.0 - uSongAmount);
    totalWaveHeight *= waves;
    totalWaveGlow *= waves;
    lightPulseWave *= 1.0 - uSongAmount;

    float swellForegroundShield = smoothstep(-15.0, 15.0, perfectPos.y);
    float heightSwell = exp(-pow(distFromCenter / (dynamicRadius * 2.0), 2.0)) * 5.0 * swellForegroundShield * craterIsolationMask; 

    float activeSwell = ((heightSwell + hoverRipple) * uActivity) + (totalWaveHeight * swellForegroundShield);
    elevation += activeSwell;

    float bowlRadius = dynamicRadius * 1.05; 
    float dip = exp(-pow(distFromCenter / bowlRadius, 16.0)) * (uAudioImpact * 4.0 + 12.0) * (1.0 - max(0.85 * uSongAmount, uScan));
    elevation -= dip;

    vCraterDip = dip;
    float centerGlow = exp(-pow(distFromCenter / (staticTerrainRadius + uAudioImpact * 1.6), 2.0)) * uAudioGlow * 4.8 * (1.0 - 0.95 * uSongAmount);

    vCraterAudioGlow = (lightPulseWave + centerGlow) * craterIsolationMask * lightShockwave;
    vActivityGlow = lightShockwave * uActivity * craterIsolationMask; 
    vTravelingGlow = (totalWaveGlow * lightShockwave) + (hoverGlow * uActivity); 

    // Wave layer: two swells cross under the ground, taller with the bass.
    if (uLayers.y > 0.0) {
        vec2 along = vec2(world.x * uWave.z + world.y * uWave.w, world.y * uWave.z - world.x * uWave.w);
        vec2 swell = vec2(sin(along.x * 0.34 + along.y * 0.10 + uWave.x * 1.3), sin(along.x * 0.27 - along.y * 0.13 - uWave.x));
        elevation += (swell.x + swell.y) * (1.3 + uLow * 1.6) * uWave.y * uLayers.y;
    }

    // Taps push a ring outward through the ground. The newest is first, so an old one means the rest are older.
    if (uPings[0].z < 2.5) for (int i = 0; i < 4; i++) {
        float age = uPings[i].z;
        if (age < 2.5) elevation += exp(-pow((distance(perfectPos, uPings[i].xy) - age * 18.0) / 2.2, 2.0)) * 5.0 * (1.0 - age / 2.5);
    }

    vElevation = elevation;
    return elevation;
}
`
