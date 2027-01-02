// Procedural Futuristic Cyber-Synth Sequencer & SFX Engine (Web Audio API)

import type { MusicTrackId } from './types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// ---------- TRACK 1: NEON CIRCUIT (128 BPM, A Minor) ----------
// Progression A: Am -> F -> C -> G (4 bars per cycle)
const PROG_A = [
  { root: 45, chord: [57, 60, 64, 69] }, // Am
  { root: 41, chord: [53, 57, 60, 65] }, // F
  { root: 48, chord: [60, 64, 67, 72] }, // C
  { root: 43, chord: [55, 59, 62, 67] }, // G
];

// Progression B (Zone 4 high-energy lift): Dm -> F -> Am -> E
const PROG_B = [
  { root: 38, chord: [50, 53, 57, 62] }, // Dm
  { root: 41, chord: [53, 57, 60, 65] }, // F
  { root: 45, chord: [57, 60, 64, 69] }, // Am
  { root: 40, chord: [52, 56, 59, 64] }, // E
];

// Catchy 16-step lead motifs (MIDI offsets relative to A4 = 69, null = rest)
const LEAD_ZONE_2: Array<number | null> = [
  76, null, 79, null, 81, null, 79, 76, 72, null, 74, null, 76, null, null, null,
];
const LEAD_ZONE_3: Array<number | null> = [
  81, null, 84, null, 83, null, 81, 79, 76, null, 79, 81, 79, null, 76, null,
];
const LEAD_ZONE_4: Array<number | null> = [
  86, null, 84, null, 81, null, 84, 86, 88, null, 86, null, 83, null, 79, null,
];
const LEAD_ZONE_5: Array<number | null> = [
  88, null, 84, 88, 91, null, 88, 84, 81, null, 84, 88, 86, null, 84, null,
];

const ARP_ORDER = [0, 1, 2, 3, 2, 1, 3, 2, 0, 2, 3, 1, 2, 3, 1, 0];

// ---------- TRACK 2: SOLAR FORGE (120 BPM, D Minor Industrial Flight Synth) ----------
// Progression A (Zones 1 & 3): Dm -> Bb -> C -> Am
const SOLAR_PROG_A = [
  { root: 38, chord: [50, 53, 57, 62] }, // Dm
  { root: 34, chord: [46, 50, 53, 58] }, // Bb
  { root: 36, chord: [48, 52, 55, 60] }, // C
  { root: 33, chord: [45, 48, 52, 57] }, // Am
];

// Progression B (Zone 2 Plasma Conduit lift): Gm -> Bb -> C -> A
const SOLAR_PROG_B = [
  { root: 43, chord: [55, 58, 62, 67] }, // Gm
  { root: 34, chord: [46, 50, 53, 58] }, // Bb
  { root: 36, chord: [48, 52, 55, 60] }, // C
  { root: 33, chord: [45, 49, 52, 57] }, // A
];

const SOLAR_ARP_ORDER = [0, 2, 1, 3, 0, 3, 2, 1, 0, 2, 3, 2, 1, 3, 2, 0];
const SOLAR_BASS_STEPS = new Set([0, 2, 3, 6, 8, 10, 11, 14]);

// Soaring industrial flight synth lead lines in D minor
const SOLAR_LEAD_1: Array<number | null> = [
  74, null, null, 77, 79, null, 77, null, 74, null, 72, null, 74, null, null, null,
];
const SOLAR_LEAD_2: Array<number | null> = [
  81, null, 79, null, 77, null, 79, 81, 86, null, 84, null, 81, null, 79, null,
];
const SOLAR_LEAD_3: Array<number | null> = [
  86, null, 81, 86, 89, null, 86, 84, 81, null, 84, 86, 81, null, 77, null,
];

// ---------- TRACK 3: CRYO INVERSION (136 BPM, F# Minor Glacial Cyber-Trance) ----------
// Progression A (Zones 1, 2 & 4): F#m -> D -> A -> E
const CRYO_PROG_A = [
  { root: 42, chord: [54, 57, 61, 66] }, // F#m
  { root: 38, chord: [50, 54, 57, 62] }, // D
  { root: 45, chord: [57, 61, 64, 69] }, // A
  { root: 40, chord: [52, 56, 59, 64] }, // E
];

// Progression B (Zone 3 Bifurcation Rift lift): Bm -> D -> F#m -> C#
const CRYO_PROG_B = [
  { root: 35, chord: [47, 50, 54, 59] }, // Bm
  { root: 38, chord: [50, 54, 57, 62] }, // D
  { root: 42, chord: [54, 57, 61, 66] }, // F#m
  { root: 37, chord: [49, 53, 56, 61] }, // C#
];

const CRYO_ARP_ORDER = [3, 2, 1, 0, 2, 3, 1, 2, 3, 1, 0, 2, 3, 2, 0, 1];
const CRYO_BASS_STEPS = new Set([1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]); // rolling trance offbeats!

const CRYO_LEAD_1: Array<number | null> = [
  78, null, 81, null, 85, null, 81, null, 76, null, 78, null, 81, null, null, null,
];
const CRYO_LEAD_2: Array<number | null> = [
  85, null, 83, null, 81, null, 83, 85, 88, null, 85, null, 81, null, 78, null,
];
const CRYO_LEAD_3: Array<number | null> = [
  90, null, 88, null, 85, null, 88, 90, 93, null, 90, null, 88, null, 85, null,
];
const CRYO_LEAD_4: Array<number | null> = [
  93, null, 90, 93, 97, null, 93, 90, 88, null, 90, 93, 90, null, 85, null,
];

// ---------- TRACK 4: PHASE RIFT (132 BPM, E Minor Cyber-Electro Gravity Groove) ----------
// Progression A (Zones 1, 2 & 4): Em -> C -> D -> Bm
const PHASE_PROG_A = [
  { root: 40, chord: [52, 55, 59, 64] }, // Em
  { root: 36, chord: [48, 52, 55, 60] }, // C
  { root: 38, chord: [50, 54, 57, 62] }, // D
  { root: 35, chord: [47, 50, 54, 59] }, // Bm
];

// Progression B (Zone 3 Prism Bifurcation lift): Am -> C -> G -> B
const PHASE_PROG_B = [
  { root: 45, chord: [57, 60, 64, 69] }, // Am
  { root: 36, chord: [48, 52, 55, 60] }, // C
  { root: 43, chord: [55, 59, 62, 67] }, // G
  { root: 35, chord: [47, 51, 54, 59] }, // B
];

const PHASE_ARP_ORDER = [0, 3, 1, 2, 3, 0, 2, 1, 0, 2, 3, 2, 1, 0, 3, 2];
const PHASE_BASS_STEPS = new Set([0, 2, 5, 6, 8, 10, 13, 14]); // funky electro syncopation!

const PHASE_LEAD_1: Array<number | null> = [
  76, null, 79, null, 83, null, 79, null, 78, null, 76, null, 74, null, null, null,
];
const PHASE_LEAD_2: Array<number | null> = [
  83, null, 86, null, 88, null, 86, 83, 81, null, 83, null, 79, null, 76, null,
];
const PHASE_LEAD_3: Array<number | null> = [
  88, null, 86, null, 83, null, 86, 88, 91, null, 88, null, 86, null, 83, null,
];
const PHASE_LEAD_4: Array<number | null> = [
  91, null, 88, 91, 95, null, 91, 88, 86, null, 88, 91, 88, null, 83, null,
];

// ---------- TRACK 5: FLUX CORRIDOR (128 BPM, C Minor Magnetic Polarity Synthwave) ----------
// Progression A (Normal Gravity Sectors 1 & 3): Cm -> Ab -> Eb -> Bb
const FLUX_PROG_A = [
  { root: 36, chord: [48, 51, 55, 60] }, // Cm
  { root: 32, chord: [44, 48, 51, 56] }, // Ab
  { root: 39, chord: [51, 55, 58, 63] }, // Eb
  { root: 34, chord: [46, 50, 53, 58] }, // Bb
];

// Progression B (Inverted Gravity Sectors 2 & 4): Fm -> Cm -> Ab -> G
const FLUX_PROG_B = [
  { root: 41, chord: [53, 56, 60, 65] }, // Fm
  { root: 36, chord: [48, 51, 55, 60] }, // Cm
  { root: 32, chord: [44, 48, 51, 56] }, // Ab
  { root: 43, chord: [55, 59, 62, 67] }, // G
];

const FLUX_ARP_ORDER = [0, 1, 3, 2, 0, 2, 3, 1, 3, 2, 1, 0, 2, 3, 1, 2];
const FLUX_BASS_STEPS = new Set([0, 3, 4, 6, 8, 11, 12, 14]); // magnetic pulse groove

const FLUX_LEAD_1: Array<number | null> = [
  72, null, 75, null, 79, null, 75, null, 74, null, 72, null, 70, null, null, null,
];
const FLUX_LEAD_2: Array<number | null> = [
  77, null, 80, null, 84, null, 80, 79, 77, null, 75, null, 74, null, 72, null,
];
const FLUX_LEAD_3: Array<number | null> = [
  79, null, 82, null, 84, null, 82, 79, 75, null, 79, null, 82, null, 79, null,
];
const FLUX_LEAD_4: Array<number | null> = [
  84, null, 87, 84, 86, null, 84, 80, 79, null, 82, 84, 87, null, 84, null,
];

// ---------- TRACK 6: ORBITAL ASCENT (132 BPM, G Minor Cosmic Space-Launch Synthwave) ----------
// Progression A (Lower Atmosphere Zones 1 & 2): Gm -> Eb -> Bb -> F
const ORBIT_PROG_A = [
  { root: 43, chord: [55, 58, 62, 67] }, // Gm
  { root: 39, chord: [51, 55, 58, 63] }, // Eb
  { root: 34, chord: [46, 50, 53, 58] }, // Bb
  { root: 41, chord: [53, 57, 60, 65] }, // F
];

// Progression B (Upper Atmosphere & Deep Space Zones 3 & 4): Cm -> Eb -> Gm -> D
const ORBIT_PROG_B = [
  { root: 36, chord: [48, 51, 55, 60] }, // Cm
  { root: 39, chord: [51, 55, 58, 63] }, // Eb
  { root: 43, chord: [55, 58, 62, 67] }, // Gm
  { root: 38, chord: [50, 54, 57, 62] }, // D
];

const ORBIT_ARP_ORDER = [0, 1, 2, 3, 2, 1, 3, 2, 0, 2, 3, 1, 2, 3, 2, 1];
const ORBIT_BASS_STEPS = new Set([0, 2, 4, 7, 8, 10, 12, 14]);

const ORBIT_LEAD_1: Array<number | null> = [
  79, null, 82, null, 86, null, 82, null, 81, null, 79, null, 77, null, null, null,
];
const ORBIT_LEAD_2: Array<number | null> = [
  82, null, 86, null, 89, null, 86, 82, 84, null, 82, null, 79, null, 77, null,
];
const ORBIT_LEAD_3: Array<number | null> = [
  86, null, 89, null, 91, null, 89, 86, 84, null, 86, null, 89, null, 86, null,
];
const ORBIT_LEAD_4: Array<number | null> = [
  91, null, 94, 91, 93, null, 91, 89, 86, null, 89, 91, 94, null, 91, null,
];

// ---------- TRACK 7: TRIAD OVERDRIVE (128 BPM, D Minor 3-Act Multi-Paradigm Anthem) ----------
// Act I Runner (Zones 0–1): Dm -> Bb -> C -> Am
const TRIAD_PROG_A = [
  { root: 38, chord: [50, 53, 57, 62] }, // Dm
  { root: 34, chord: [46, 50, 53, 58] }, // Bb
  { root: 36, chord: [48, 52, 55, 60] }, // C
  { root: 33, chord: [45, 48, 52, 57] }, // Am
];

// Act II Solar Flight (Zone 2): Gm -> Bb -> F -> C
const TRIAD_PROG_B = [
  { root: 43, chord: [55, 58, 62, 67] }, // Gm
  { root: 34, chord: [46, 50, 53, 58] }, // Bb
  { root: 41, chord: [53, 57, 60, 65] }, // F
  { root: 36, chord: [48, 52, 55, 60] }, // C
];

// Act III Inverted Overdrive (Zones 3–4): Dm -> F -> Gm -> A
const TRIAD_PROG_C = [
  { root: 38, chord: [50, 53, 57, 62] }, // Dm
  { root: 41, chord: [53, 57, 60, 65] }, // F
  { root: 43, chord: [55, 58, 62, 67] }, // Gm
  { root: 45, chord: [57, 61, 64, 69] }, // A
];

const TRIAD_ARP_ORDER = [0, 2, 3, 1, 0, 3, 2, 1, 2, 3, 0, 1, 3, 2, 1, 0];
const TRIAD_BASS_STEPS = new Set([0, 2, 3, 6, 8, 10, 11, 14]);

const TRIAD_LEAD_1: Array<number | null> = [
  74, null, 77, null, 81, null, 79, null, 77, null, 74, null, 72, null, 74, null,
];
const TRIAD_LEAD_2: Array<number | null> = [
  81, null, 84, null, 86, null, 84, 81, 79, null, 81, null, 77, null, 74, null,
];
const TRIAD_LEAD_3: Array<number | null> = [
  86, null, 89, 86, 88, null, 86, 81, 84, null, 86, 89, 86, null, 81, null,
];
const TRIAD_LEAD_4: Array<number | null> = [
  89, null, 93, 89, 91, null, 89, 86, 88, null, 89, 93, 98, null, 93, null,
];

// ---------- TRACK 8: STELLAR PULL (132 BPM, B Minor Deep-Space Solar Synthwave) ----------
// Progression A (Deep Void & Solar Wind Zones 0–1): Bm -> G -> D -> A
const STELLAR_PROG_A = [
  { root: 35, chord: [47, 50, 54, 59] }, // Bm
  { root: 43, chord: [55, 59, 62, 67] }, // G
  { root: 38, chord: [50, 54, 57, 62] }, // D
  { root: 33, chord: [45, 49, 52, 57] }, // A
];

// Progression B (Plasma Tunnel, Corona Surge & Star Approach Zones 2–4): Em -> G -> Bm -> F#
const STELLAR_PROG_B = [
  { root: 40, chord: [52, 55, 59, 64] }, // Em
  { root: 43, chord: [55, 59, 62, 67] }, // G
  { root: 35, chord: [47, 50, 54, 59] }, // Bm
  { root: 42, chord: [54, 58, 61, 66] }, // F#
];

const STELLAR_ARP_ORDER = [0, 3, 2, 1, 2, 3, 0, 2, 1, 3, 2, 0, 3, 2, 1, 2];
const STELLAR_BASS_STEPS = new Set([0, 2, 4, 6, 8, 10, 13, 14]);

const STELLAR_LEAD_1: Array<number | null> = [
  71, null, 74, null, 78, null, 76, null, 74, null, 71, null, 69, null, 71, null,
];
const STELLAR_LEAD_2: Array<number | null> = [
  78, null, 81, null, 83, null, 81, 78, 76, null, 78, null, 74, null, 71, null,
];
const STELLAR_LEAD_3: Array<number | null> = [
  83, null, 86, 83, 85, null, 83, 78, 81, null, 83, 86, 83, null, 78, null,
];
const STELLAR_LEAD_4: Array<number | null> = [
  86, null, 90, 86, 88, null, 86, 83, 85, null, 86, 90, 95, null, 90, null,
];

// ---------- TRACK 9: ORB MATRIX (128 BPM, F Minor Sparkling Cyber-Bounce Synthwave) ----------
// Progression A (Zones 0–2): Fm -> Db -> Ab -> Eb
const ORB_PROG_A = [
  { root: 41, chord: [53, 56, 60, 65] }, // Fm
  { root: 37, chord: [49, 53, 56, 61] }, // Db
  { root: 44, chord: [56, 60, 63, 68] }, // Ab
  { root: 39, chord: [51, 55, 58, 63] }, // Eb
];

// Progression B (Zones 3–4): Bbm -> Db -> Fm -> C
const ORB_PROG_B = [
  { root: 34, chord: [46, 49, 53, 58] }, // Bbm
  { root: 37, chord: [49, 53, 56, 61] }, // Db
  { root: 41, chord: [53, 56, 60, 65] }, // Fm
  { root: 36, chord: [48, 52, 55, 60] }, // C
];

const ORB_ARP_ORDER = [0, 2, 1, 3, 2, 3, 1, 0, 3, 2, 0, 1, 2, 3, 2, 1];
const ORB_BASS_STEPS = new Set([0, 2, 5, 6, 8, 10, 13, 14]);

const ORB_LEAD_1: Array<number | null> = [
  77, null, 80, null, 84, null, 80, null, 82, null, 80, null, 77, null, 75, null,
];
const ORB_LEAD_2: Array<number | null> = [
  80, null, 84, null, 87, null, 84, 80, 82, null, 84, null, 80, null, 77, null,
];
const ORB_LEAD_3: Array<number | null> = [
  84, null, 87, 84, 89, null, 87, 84, 82, null, 84, 87, 84, null, 80, null,
];
const ORB_LEAD_4: Array<number | null> = [
  89, null, 92, 89, 91, null, 89, 84, 87, null, 89, 92, 96, null, 92, null,
];

// ==================== LEVEL 11: RIFT VELOCITY (128 BPM G# minor Cyber-Rift) ====================
// Progression A (Zones 0–2): G#m -> E -> B -> F#
const RIFT_PROG_A = [
  { root: 44, chord: [56, 59, 63, 68] }, // G#m
  { root: 40, chord: [52, 56, 59, 64] }, // E
  { root: 35, chord: [47, 51, 54, 59] }, // B
  { root: 42, chord: [54, 58, 61, 66] }, // F#
];

// Progression B (Zones 3–4): C#m -> E -> G#m -> D#
const RIFT_PROG_B = [
  { root: 37, chord: [49, 52, 56, 61] }, // C#m
  { root: 40, chord: [52, 56, 59, 64] }, // E
  { root: 44, chord: [56, 59, 63, 68] }, // G#m
  { root: 39, chord: [51, 55, 58, 63] }, // D#
];

const RIFT_ARP_ORDER = [0, 2, 1, 3, 2, 3, 1, 0, 0, 3, 2, 1, 3, 2, 0, 1];
const RIFT_BASS_STEPS = new Set([0, 2, 3, 6, 8, 10, 12, 14]);
const RIFT_LEAD_1: Array<number | null> = [
  80, null, 78, null, 75, null, 78, 80, null, 83, null, 80, 78, null, 75, null,
];
const RIFT_LEAD_2: Array<number | null> = [
  87, null, 83, null, 80, null, 83, null, 85, null, 83, 80, 78, null, 80, null,
];
const RIFT_LEAD_3: Array<number | null> = [
  80, 83, null, 87, 85, null, 83, null, 80, null, 78, 80, 83, null, 87, null,
];
const RIFT_LEAD_4: Array<number | null> = [
  92, null, 90, 87, 83, null, 87, null, 90, null, 87, 83, 85, null, 87, null,
];

// ==================== LEVEL 12: GRAVITY SLAM (128 BPM Bb minor Cyber-Drop Electro) ====================
// Progression A (Zones 0–2): Bbm -> Gb -> Db -> Ab
const SLAM_PROG_A = [
  { root: 46, chord: [58, 61, 65, 70] }, // Bbm
  { root: 42, chord: [54, 58, 61, 66] }, // Gb
  { root: 37, chord: [49, 53, 56, 61] }, // Db
  { root: 44, chord: [56, 60, 63, 68] }, // Ab
];
// Progression B (Zones 3–4): Ebm -> Gb -> Bbm -> F
const SLAM_PROG_B = [
  { root: 39, chord: [51, 54, 58, 63] }, // Ebm
  { root: 42, chord: [54, 58, 61, 66] }, // Gb
  { root: 46, chord: [58, 61, 65, 70] }, // Bbm
  { root: 41, chord: [53, 57, 60, 65] }, // F
];
const SLAM_ARP_ORDER = [3, 2, 1, 0, 2, 1, 3, 0, 3, 1, 2, 0, 1, 2, 3, 1];
const SLAM_BASS_STEPS = new Set([0, 3, 4, 6, 8, 11, 12, 15]);
const SLAM_LEAD_1: Array<number | null> = [
  82, null, 85, null, 89, null, 85, null, 82, 80, null, 77, 80, null, 82, null,
];
const SLAM_LEAD_2: Array<number | null> = [
  89, null, 87, 85, 82, null, 85, null, 87, null, 85, 82, 80, null, 77, null,
];
const SLAM_LEAD_3: Array<number | null> = [
  82, 85, null, 89, null, 92, 89, null, 85, null, 82, 85, 87, null, 85, null,
];
const SLAM_LEAD_4: Array<number | null> = [
  94, null, 92, 89, 85, null, 89, 92, 94, null, 89, 85, 87, null, 89, null,
];

// ==================== LEVEL 13: ARACHNID PHASE (128 BPM E minor Cyber-Arachnid Synthwave) ====================
// Progression A (Act I Spider & Act II Phase): Em -> C -> G -> B7
const ARACHNID_PROG_A = [
  { root: 40, chord: [52, 55, 59, 64] }, // Em
  { root: 36, chord: [48, 52, 55, 60] }, // C
  { root: 43, chord: [55, 59, 62, 67] }, // G
  { root: 35, chord: [47, 51, 54, 59] }, // B
];
// Progression B (Act III Inverted Warp Flight): Am -> C -> Em -> B
const ARACHNID_PROG_B = [
  { root: 45, chord: [57, 60, 64, 69] }, // Am
  { root: 36, chord: [48, 52, 55, 60] }, // C
  { root: 40, chord: [52, 55, 59, 64] }, // Em
  { root: 35, chord: [47, 51, 54, 59] }, // B
];
const ARACHNID_ARP_ORDER = [0, 3, 1, 2, 3, 0, 2, 1, 0, 3, 2, 1, 3, 2, 1, 0];
const ARACHNID_BASS_STEPS = new Set([0, 2, 4, 7, 8, 10, 12, 15]);
const ARACHNID_LEAD_1: Array<number | null> = [
  76, null, 79, null, 83, null, 79, 76, null, 74, null, 76, 79, null, 76, null,
];
const ARACHNID_LEAD_2: Array<number | null> = [
  83, null, 86, 83, 79, null, 83, null, 84, null, 83, 79, 78, null, 79, null,
];
const ARACHNID_LEAD_3: Array<number | null> = [
  88, null, 86, 83, 86, null, 83, 79, 83, null, 86, null, 88, null, 91, null,
];

// ==================== LEVEL 10: EVENT HORIZON (128 BPM C# minor Singularity Synthwave) ====================
// Progression A (Zones 0–2): C#m -> A -> E -> B
const HORIZON_PROG_A = [
  { root: 37, chord: [49, 52, 56, 61] }, // C#m
  { root: 33, chord: [45, 49, 52, 57] }, // A
  { root: 40, chord: [52, 56, 59, 64] }, // E
  { root: 35, chord: [47, 51, 54, 59] }, // B
];

// Progression B (Zones 3–4): F#m -> A -> C#m -> G#
const HORIZON_PROG_B = [
  { root: 42, chord: [54, 57, 61, 66] }, // F#m
  { root: 33, chord: [45, 49, 52, 57] }, // A
  { root: 37, chord: [49, 52, 56, 61] }, // C#m
  { root: 44, chord: [56, 60, 63, 68] }, // G#
];

const HORIZON_ARP_ORDER = [0, 1, 2, 3, 2, 1, 3, 2, 0, 2, 3, 1, 3, 2, 1, 0];
const HORIZON_BASS_STEPS = new Set([0, 2, 4, 6, 8, 10, 12, 14, 15]);

const HORIZON_LEAD_1: Array<number | null> = [
  73, null, null, 76, 80, null, 78, null, 76, null, 73, null, 71, null, 73, null,
];
const HORIZON_LEAD_2: Array<number | null> = [
  80, null, 83, null, 85, null, 83, 80, 78, null, 80, null, 76, null, 73, null,
];
const HORIZON_LEAD_3: Array<number | null> = [
  85, null, 88, 85, 83, null, 80, null, 83, null, 85, 88, 92, null, 88, null,
];
const HORIZON_LEAD_4: Array<number | null> = [
  88, null, 92, 88, 90, null, 88, 85, 83, null, 85, 88, 95, null, 92, null,
];

export class CyberAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private playing = false;
  private bpm = 128;
  private musicTrack: MusicTrackId = 'neon-circuit';
  private zoneStartBars: number[] = [0, 9, 19, 29, 39];
  private currentStep = 0; // 16th-note step index
  private nextStepTime = 0;
  private schedulerId: number | null = null;
  private beatPulseValue = 0;

  // Backwards rewind synth sequencer state
  private rewinding = false;
  private rewindSchedulerId: number | null = null;
  private rewindStep = 0;
  private rewindTargetStep = 0;
  private rewindNextTime = 0;
  private rewindStepInterval = 0.045;
  private rewindWhirOsc: OscillatorNode | null = null;
  private rewindWhirGain: GainNode | null = null;

  // Continuous flight booster jet SFX state
  private thrusterOn = false;
  private thrusterNoiseSrc: AudioBufferSourceNode | null = null;
  private thrusterSubOsc: OscillatorNode | null = null;
  private thrusterGain: GainNode | null = null;

  private muteListeners: Array<(muted: boolean) => void> = [];

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get beatPulse(): number {
    return this.beatPulseValue;
  }

  onMuteChange(listener: (muted: boolean) => void): void {
    this.muteListeners.push(listener);
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.15;

      const masterGain = ctx.createGain();
      masterGain.gain.value = this.muted ? 0 : 0.72;

      const musicBus = ctx.createGain();
      musicBus.gain.value = 0.7;

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.9;

      // Futuristic dotted-8th echo bus for arps & leads
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = (60 / this.bpm) * 0.75;
      const delayFeedback = ctx.createGain();
      delayFeedback.gain.value = 0.28;
      const delayFilter = ctx.createBiquadFilter();
      delayFilter.type = 'highpass';
      delayFilter.frequency.value = 600;
      const delayWet = ctx.createGain();
      delayWet.gain.value = 0.25;

      delay.connect(delayFilter);
      delayFilter.connect(delayFeedback);
      delayFeedback.connect(delay);
      delayFilter.connect(delayWet);
      delayWet.connect(musicBus);

      musicBus.connect(compressor);
      sfxBus.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Pre-generate 1 second white-noise buffer for snare/hats/explosions
      const bufferSize = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.musicBus = musicBus;
      this.sfxBus = sfxBus;
      this.delayNode = delay;
      this.noiseBuffer = buffer;
      return ctx;
    } catch {
      return null;
    }
  }

  unlock(): void {
    this.ensureContext();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, now, 0.015);
    }
    for (const cb of this.muteListeners) cb(this.muted);
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  startMusic(
    bpm: number,
    startSeconds = 0,
    zoneStartBars?: number[],
    track: MusicTrackId = 'neon-circuit',
  ): void {
    this.stopRewindMusic();
    this.bpm = bpm;
    this.musicTrack = track;
    if (zoneStartBars && zoneStartBars.length > 0) {
      this.zoneStartBars = zoneStartBars;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.delayNode) {
      this.delayNode.delayTime.setValueAtTime((60 / bpm) * 0.75, ctx.currentTime);
    }

    const stepDuration = 60 / bpm / 4;
    this.currentStep = Math.max(0, Math.floor(startSeconds / stepDuration));
    this.nextStepTime = ctx.currentTime + 0.04;
    this.playing = true;

    if (this.schedulerId === null) {
      this.schedulerId = window.setInterval(() => this.scheduleLoop(), 25);
    }
  }

  syncToTime(seconds: number): void {
    if (!this.ctx) return;
    const stepDuration = 60 / this.bpm / 4;
    this.currentStep = Math.max(0, Math.floor(seconds / stepDuration));
    this.nextStepTime = this.ctx.currentTime + 0.04;
  }

  stopMusic(): void {
    this.playing = false;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    this.stopRewindMusic();
    this.setThrusterActive(false);
  }

  /** Smoothly engages or releases the warm plasma booster jet hum while flying */
  setThrusterActive(active: boolean): void {
    if (active === this.thrusterOn) return;
    this.thrusterOn = active;

    if (!active) {
      if (this.ctx && this.thrusterGain) {
        const now = this.ctx.currentTime;
        try {
          this.thrusterGain.gain.cancelScheduledValues(now);
          this.thrusterGain.gain.setTargetAtTime(0.0001, now, 0.025);
          this.thrusterNoiseSrc?.stop(now + 0.1);
          this.thrusterSubOsc?.stop(now + 0.1);
        } catch {
          // Already stopped
        }
      }
      this.thrusterNoiseSrc = null;
      this.thrusterSubOsc = null;
      this.thrusterGain = null;
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.noiseBuffer) {
      this.thrusterOn = false;
      return;
    }

    try {
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.045);

      // Filtered plasma jet hiss
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      noise.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(680, now);
      bp.Q.value = 1.1;
      noise.connect(bp);
      bp.connect(gain);

      // Warm copper-forge low harmonic purr
      const sub = ctx.createOscillator();
      sub.type = 'sawtooth';
      sub.frequency.setValueAtTime(88, now);
      const subLp = ctx.createBiquadFilter();
      subLp.type = 'lowpass';
      subLp.frequency.setValueAtTime(240, now);
      const subGain = ctx.createGain();
      subGain.gain.value = 0.42;
      sub.connect(subLp);
      subLp.connect(subGain);
      subGain.connect(gain);

      gain.connect(this.sfxBus);
      noise.start(now);
      sub.start(now);

      this.thrusterNoiseSrc = noise;
      this.thrusterSubOsc = sub;
      this.thrusterGain = gain;
    } catch {
      this.thrusterOn = false;
    }
  }

  /**
   * Plays a fast backwards-tape cyber synth scrub from startSeconds down to targetSeconds
   * over rewindDurationSeconds using reverse-envelope swells on the actual song notes.
   */
  startRewindMusic(startSeconds: number, targetSeconds: number, rewindDurationSeconds: number): void {
    this.stopMusic();
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus) return;

    const normalStepDur = 60 / this.bpm / 4;
    const startStep = Math.max(0, Math.floor(startSeconds / normalStepDur));
    const endStep = Math.max(0, Math.floor(targetSeconds / normalStepDur));
    const totalSteps = Math.max(4, startStep - endStep);

    // Pick a crisp, readable backwards scrub note rate (~28–55ms per reverse note)
    const desiredNotes = Math.max(6, Math.min(totalSteps, Math.round(rewindDurationSeconds / 0.045)));
    this.rewindStep = startStep;
    this.rewindTargetStep = endStep;
    this.rewindStepInterval = Math.max(0.032, Math.min(0.075, rewindDurationSeconds / desiredNotes));
    this.rewindNextTime = ctx.currentTime + 0.015;
    this.rewinding = true;

    // Subtle high-tech tape-motor whir under the backwards synth notes
    try {
      const whirOsc = ctx.createOscillator();
      const whirFilter = ctx.createBiquadFilter();
      const whirGain = ctx.createGain();
      whirOsc.type = 'sawtooth';
      whirOsc.frequency.setValueAtTime(160, ctx.currentTime);
      whirOsc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + Math.min(0.35, rewindDurationSeconds * 0.4));
      whirFilter.type = 'bandpass';
      whirFilter.frequency.value = 950;
      whirFilter.Q.value = 2.4;
      whirGain.gain.setValueAtTime(0.001, ctx.currentTime);
      whirGain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.08);
      whirOsc.connect(whirFilter);
      whirFilter.connect(whirGain);
      whirGain.connect(this.musicBus);
      whirOsc.start(ctx.currentTime);
      this.rewindWhirOsc = whirOsc;
      this.rewindWhirGain = whirGain;
    } catch {
      // Ignore optional whir failure
    }

    const stepStride = Math.max(1, Math.round(totalSteps / desiredNotes));
    this.rewindSchedulerId = window.setInterval(() => this.scheduleRewindLoop(stepStride), 20);
    this.scheduleRewindLoop(stepStride);
  }

  stopRewindMusic(): void {
    this.rewinding = false;
    if (this.rewindSchedulerId !== null) {
      window.clearInterval(this.rewindSchedulerId);
      this.rewindSchedulerId = null;
    }
    if (this.rewindWhirOsc && this.rewindWhirGain && this.ctx) {
      const now = this.ctx.currentTime;
      try {
        this.rewindWhirGain.gain.cancelScheduledValues(now);
        this.rewindWhirGain.gain.setTargetAtTime(0.0001, now, 0.02);
        this.rewindWhirOsc.stop(now + 0.08);
      } catch {
        // Already stopped
      }
    }
    this.rewindWhirOsc = null;
    this.rewindWhirGain = null;
  }

  private scheduleRewindLoop(stepStride: number): void {
    if (!this.rewinding || !this.ctx || this.ctx.state !== 'running') return;
    const lookahead = 0.09;
    while (this.rewindNextTime < this.ctx.currentTime + lookahead && this.rewindStep >= this.rewindTargetStep) {
      this.triggerReverseStep(this.rewindStep, this.rewindNextTime, this.rewindStepInterval);
      this.rewindNextTime += this.rewindStepInterval;
      this.rewindStep -= stepStride;
    }
  }

  private triggerReverseStep(step: number, time: number, dur: number): void {
    if (!this.ctx || !this.musicBus) return;
    const bar = Math.max(0, Math.floor(step / 16));
    const stepInBar = ((step % 16) + 16) % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }

    const isSolar = this.musicTrack === 'solar-forge';
    const isCryo = this.musicTrack === 'cryo-spire';
    const isPhase = this.musicTrack === 'phase-rift';
    const isFlux = this.musicTrack === 'flux-corridor';
    const isOrbit = this.musicTrack === 'orbital-ascent';
    const isTriad = this.musicTrack === 'triad-overdrive';
    const isStellar = this.musicTrack === 'stellar-pull';
    const isOrbMatrix = this.musicTrack === 'orb-matrix';
    const isHorizon = this.musicTrack === 'event-horizon';
    const isRift = this.musicTrack === 'rift-velocity';
    const isSlam = this.musicTrack === 'gravity-slam';
    const isArachnid = this.musicTrack === 'arachnid-phase';
    const prog = isArachnid
      ? zoneIndex >= 3
        ? ARACHNID_PROG_B
        : ARACHNID_PROG_A
      : isSlam
      ? zoneIndex >= 3
        ? SLAM_PROG_B
        : SLAM_PROG_A
      : isRift
      ? zoneIndex >= 3
        ? RIFT_PROG_B
        : RIFT_PROG_A
      : isHorizon
      ? zoneIndex >= 3
        ? HORIZON_PROG_B
        : HORIZON_PROG_A
      : isOrbMatrix
        ? zoneIndex >= 3
          ? ORB_PROG_B
          : ORB_PROG_A
        : isStellar
          ? zoneIndex >= 2
            ? STELLAR_PROG_B
            : STELLAR_PROG_A
          : isTriad
            ? zoneIndex >= 3
              ? TRIAD_PROG_C
              : zoneIndex === 2
                ? TRIAD_PROG_B
                : TRIAD_PROG_A
            : isOrbit
              ? zoneIndex >= 2
                ? ORBIT_PROG_B
                : ORBIT_PROG_A
              : isFlux
                ? zoneIndex % 2 === 1
                  ? FLUX_PROG_B
                  : FLUX_PROG_A
                : isPhase
                  ? zoneIndex === 2
                    ? PHASE_PROG_B
                    : PHASE_PROG_A
                  : isCryo
                    ? zoneIndex === 2
                      ? CRYO_PROG_B
                      : CRYO_PROG_A
                    : isSolar
                      ? zoneIndex === 1
                        ? SOLAR_PROG_B
                        : SOLAR_PROG_A
                      : zoneIndex === 3
                        ? PROG_B
                        : PROG_A;
    const chordObj = prog[bar % prog.length];

    // Pick actual song note (lead if present, otherwise arp) pitched slightly up for fast-rewind tape feel
    const arpIdx = (
      isHorizon
        ? HORIZON_ARP_ORDER
        : isOrbMatrix
          ? ORB_ARP_ORDER
        : isStellar
          ? STELLAR_ARP_ORDER
          : isTriad
            ? TRIAD_ARP_ORDER
            : isOrbit
              ? ORBIT_ARP_ORDER
              : isFlux
                ? FLUX_ARP_ORDER
                : isPhase
                  ? PHASE_ARP_ORDER
                  : isCryo
                    ? CRYO_ARP_ORDER
                    : isSolar
                      ? SOLAR_ARP_ORDER
                      : ARP_ORDER
    )[stepInBar];
    let leadPattern: Array<number | null> | null = null;
    if (isOrbMatrix) {
      leadPattern =
        zoneIndex <= 0
          ? ORB_LEAD_1
          : zoneIndex === 1
            ? ORB_LEAD_2
            : zoneIndex === 2
              ? ORB_LEAD_3
              : ORB_LEAD_4;
    } else if (isStellar) {
      leadPattern =
        zoneIndex <= 0
          ? STELLAR_LEAD_1
          : zoneIndex === 1
            ? STELLAR_LEAD_2
            : zoneIndex === 2
              ? STELLAR_LEAD_3
              : STELLAR_LEAD_4;
    } else if (isTriad) {
      leadPattern =
        zoneIndex <= 0
          ? TRIAD_LEAD_1
          : zoneIndex === 1
            ? TRIAD_LEAD_2
            : zoneIndex === 2
              ? TRIAD_LEAD_3
              : TRIAD_LEAD_4;
    } else if (isOrbit) {
      leadPattern =
        zoneIndex === 0
          ? ORBIT_LEAD_1
          : zoneIndex === 1
            ? ORBIT_LEAD_2
            : zoneIndex === 2
              ? ORBIT_LEAD_3
              : ORBIT_LEAD_4;
    } else if (isFlux) {
      leadPattern =
        zoneIndex === 0
          ? FLUX_LEAD_1
          : zoneIndex === 1
            ? FLUX_LEAD_2
            : zoneIndex === 2
              ? FLUX_LEAD_3
              : FLUX_LEAD_4;
    } else if (isPhase) {
      leadPattern =
        zoneIndex === 0
          ? PHASE_LEAD_1
          : zoneIndex === 1
            ? PHASE_LEAD_2
            : zoneIndex === 2
              ? PHASE_LEAD_3
              : PHASE_LEAD_4;
    } else if (isCryo) {
      leadPattern =
        zoneIndex === 0
          ? CRYO_LEAD_1
          : zoneIndex === 1
            ? CRYO_LEAD_2
            : zoneIndex === 2
              ? CRYO_LEAD_3
              : CRYO_LEAD_4;
    } else if (isSolar) {
      leadPattern = zoneIndex === 0 ? SOLAR_LEAD_1 : zoneIndex === 1 ? SOLAR_LEAD_2 : SOLAR_LEAD_3;
    } else {
      leadPattern =
        zoneIndex === 1
          ? LEAD_ZONE_2
          : zoneIndex === 2
            ? LEAD_ZONE_3
            : zoneIndex === 3
              ? LEAD_ZONE_4
              : zoneIndex >= 4
                ? LEAD_ZONE_5
                : null;
    }
    const midi = (leadPattern && leadPattern[stepInBar] !== null ? leadPattern[stepInBar]! : chordObj.chord[arpIdx] + 12) + 3;

    // Reverse-tape envelope: swell exponentially UP to peak, then sharp cutoff!
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    const baseFreq = midiToFreq(midi);
    osc.frequency.setValueAtTime(baseFreq * 0.94, time);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.06, time + dur * 0.9);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, time);
    filter.frequency.exponentialRampToValueAtTime(3400, time + dur * 0.9);
    filter.Q.value = 1.6;

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.exponentialRampToValueAtTime(0.17, time + dur * 0.85);
    gain.gain.linearRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + dur + 0.01);

    // Reverse bass suction pulse on every 4th step
    if (stepInBar % 4 === 0) {
      const bass = this.ctx.createOscillator();
      const bGain = this.ctx.createGain();
      bass.type = 'triangle';
      const bf = midiToFreq(chordObj.root + 12);
      bass.frequency.setValueAtTime(bf * 0.75, time);
      bass.frequency.exponentialRampToValueAtTime(bf * 1.15, time + dur * 1.4);
      bGain.gain.setValueAtTime(0.001, time);
      bGain.gain.exponentialRampToValueAtTime(0.22, time + dur * 1.25);
      bGain.gain.linearRampToValueAtTime(0.001, time + dur * 1.45);
      bass.connect(bGain);
      bGain.connect(this.musicBus);
      bass.start(time);
      bass.stop(time + dur * 1.5);
    }
  }

  playRewindReady(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const notes = [76, 81];
    notes.forEach((n, idx) => {
      const t = now + idx * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(n), t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  updateVisualPulse(dt: number, songSeconds: number, isRunning: boolean): void {
    if (isRunning) {
      // Exact beat-locked pulse even if muted so visuals always groove to 128 BPM
      const beatPeriod = 60 / this.bpm;
      const phase = (songSeconds % beatPeriod) / beatPeriod;
      this.beatPulseValue = Math.pow(Math.max(0, 1 - phase * 2.4), 2);
    } else {
      this.beatPulseValue = Math.max(0, this.beatPulseValue - dt * 3.5);
    }
  }

  private scheduleLoop(): void {
    if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;
    const stepDuration = 60 / this.bpm / 4;
    const lookahead = 0.11;

    while (this.nextStepTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.currentStep, this.nextStepTime, stepDuration);
      this.nextStepTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % 1024;
    }
  }

  private scheduleStep(step: number, time: number, stepDur: number): void {
    if (!this.ctx || !this.musicBus) return;

    if (this.musicTrack === 'solar-forge') {
      this.scheduleSolarForgeStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'cryo-spire') {
      this.scheduleCryoSpireStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'phase-rift') {
      this.schedulePhaseRiftStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'flux-corridor') {
      this.scheduleFluxCorridorStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'orbital-ascent') {
      this.scheduleOrbitalAscentStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'triad-overdrive') {
      this.scheduleTriadOverdriveStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'stellar-pull') {
      this.scheduleStellarPullStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'orb-matrix') {
      this.scheduleOrbMatrixStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'event-horizon') {
      this.scheduleEventHorizonStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'rift-velocity') {
      this.scheduleRiftVelocityStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'gravity-slam') {
      this.scheduleGravitySlamStep(step, time, stepDur);
      return;
    }
    if (this.musicTrack === 'arachnid-phase') {
      this.scheduleArachnidPhaseStep(step, time, stepDur);
      return;
    }

    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    // Select zone energy & harmony synced to the level's checkpoint bars
    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(4, zoneIndex);
    const prog = zoneIndex === 3 ? PROG_B : PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Kick drum: 4-on-the-floor + occasional syncopated pickup in later zones
    if (stepInBar % 4 === 0 || (zoneIndex >= 3 && stepInBar === 14 && bar % 2 === 1)) {
      this.triggerKick(time, zoneIndex >= 2 ? 0.56 : 0.48);
    }

    // 2. Crisp Cyber Snare on beats 2 & 4 (from Bar 4 onward)
    if (bar >= 4 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 2 ? 0.3 : 0.22);
    }

    // 3. Hi-Hats: offbeats in Zone 1, 8ths in Zone 2, energetic 16ths in Zones 3-5
    if (zoneIndex === 0 && stepInBar % 4 === 2) {
      this.triggerHat(time, 0.08, 0.04);
    } else if (zoneIndex === 1 && stepInBar % 2 === 0) {
      this.triggerHat(time, stepInBar % 4 === 2 ? 0.12 : 0.055, stepInBar % 4 === 2 ? 0.06 : 0.03);
    } else if (zoneIndex >= 2) {
      const accent = stepInBar % 4 === 2;
      this.triggerHat(time, accent ? 0.13 : 0.05, accent ? 0.065 : 0.025);
    }

    // 4. Driving Octave Synth Bass (8th-note pump)
    if (stepInBar % 2 === 0) {
      const isOctaveUp = stepInBar % 4 === 2;
      const bassNote = chordObj.root + (isOctaveUp ? 12 : 0);
      const filterPeak = zoneIndex >= 3 ? 1650 : zoneIndex >= 1 ? 1250 : 950;
      this.triggerBass(time, midiToFreq(bassNote), stepDur * 1.75, filterPeak);
    }

    // 5. Sparkling 16th-note Futuristic Arpeggio
    const arpIdx = ARP_ORDER[stepInBar];
    const arpOctaveShift = zoneIndex === 4 && stepInBar >= 8 ? 12 : 0;
    const arpNote = chordObj.chord[arpIdx] + 12 + arpOctaveShift;
    const arpVol = zoneIndex === 0 ? 0.11 : 0.13;
    this.triggerArp(time, midiToFreq(arpNote), stepDur * 0.9, arpVol);

    // 6. Melodic Cyber Lead Hook (Zones 2–5)
    if (zoneIndex >= 1) {
      const pattern =
        zoneIndex === 1
          ? LEAD_ZONE_2
          : zoneIndex === 2
            ? LEAD_ZONE_3
            : zoneIndex === 3
              ? LEAD_ZONE_4
              : LEAD_ZONE_5;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        // Slightly vary bar 3/4 of each phrase for musical lift
        const lift = bar % 4 === 3 && stepInBar >= 8 ? 2 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + lift), stepDur * 1.85, zoneIndex === 4 ? 0.16 : 0.13);
      }
    }

    // 7. Shimmering Cyber Pad swell on bar boundaries of each 4-bar phrase
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(time, [chordObj.chord[0], chordObj.chord[2]], stepDur * 15, 0.06);
    }
  }

  /**
   * Level 2 distinct cyber-synth track: 120 BPM D-minor Solar Forge industrial flight groove.
   * Same futuristic synthwave DNA as Level 1, with a heavier syncopated bassline,
   * shimmering brassy pads, and soaring mid-tempo melodic flight hooks.
   */
  private scheduleSolarForgeStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(2, zoneIndex);

    const prog = zoneIndex === 1 ? SOLAR_PROG_B : SOLAR_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Punchy mid-tempo kick: 4-on-the-floor + syncopated industrial ghost kick on step 10 in Zone 2–3
    if (stepInBar % 4 === 0 || (zoneIndex >= 1 && stepInBar === 10 && bar % 2 === 1)) {
      this.triggerKick(time, zoneIndex >= 2 ? 0.56 : 0.5);
    }

    // 2. Heavy cyber snare on beats 2 & 4 (kicks in from Bar 2 so the flight grooves right away)
    if (bar >= 2 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 1 ? 0.3 : 0.23);
    }

    // 3. Crisp metallic hi-hats: rolling offbeats in Zone 1, 16th pulse in Zones 2–3
    if (zoneIndex === 0) {
      if (stepInBar % 2 === 0) {
        this.triggerHat(time, stepInBar % 4 === 2 ? 0.11 : 0.045, stepInBar % 4 === 2 ? 0.065 : 0.03);
      }
    } else {
      const openOffbeat = stepInBar % 4 === 2;
      this.triggerHat(time, openOffbeat ? 0.13 : 0.05, openOffbeat ? 0.075 : 0.025);
    }

    // 4. Syncopated Industrial Cyber-Bass (distinct groove from Level 1's straight 8ths)
    if (SOLAR_BASS_STEPS.has(stepInBar)) {
      const isOctave = stepInBar === 3 || stepInBar === 11 || stepInBar === 14;
      const bassMidi = chordObj.root + (isOctave ? 12 : 0);
      const cutoff = zoneIndex === 2 ? 1700 : zoneIndex === 1 ? 1380 : 1080;
      this.triggerBass(time, midiToFreq(bassMidi), stepDur * 1.45, cutoff);
    }

    // 5. Shimmering Solar Arpeggio (alternating 16ths with octave sparkle in Zone 3)
    const arpIdx = SOLAR_ARP_ORDER[stepInBar];
    const arpOctave = zoneIndex === 2 && stepInBar % 4 === 3 ? 24 : 12;
    const arpMidi = chordObj.chord[arpIdx] + arpOctave;
    this.triggerArp(time, midiToFreq(arpMidi), stepDur * 0.95, zoneIndex === 0 ? 0.1 : 0.125);

    // 6. Soaring Flight Lead Hook across all 3 zones (starts Bar 4 for immediate melody)
    if (bar >= 4) {
      const pattern = zoneIndex === 0 ? SOLAR_LEAD_1 : zoneIndex === 1 ? SOLAR_LEAD_2 : SOLAR_LEAD_3;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        const phraseLift = bar % 4 === 3 && stepInBar >= 8 ? 3 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + phraseLift), stepDur * 2.1, zoneIndex === 2 ? 0.16 : 0.13);
      }
    }

    // 7. Warm Solar Forge 3-note chord pad swell on every bar change
    if (stepInBar === 0) {
      this.triggerPadChord(
        time,
        [chordObj.chord[0], chordObj.chord[1], chordObj.chord[2]],
        stepDur * 14,
        0.055,
      );
    }
  }

  /**
   * Level 3 distinct cyber-synth track: 136 BPM F# minor Cryo Inversion cyber-trance.
   * Rolling offbeat trance bass, sparkling descending crystalline arps, and soaring glacial leads.
   */
  private scheduleCryoSpireStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(3, zoneIndex);

    const prog = zoneIndex === 2 ? CRYO_PROG_B : CRYO_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Driving 136 BPM 4-on-the-floor kick
    if (stepInBar % 4 === 0) {
      this.triggerKick(time, zoneIndex >= 2 ? 0.54 : 0.48);
    }

    // 2. Crisp glacial clap/snare on beats 2 & 4 (from Bar 4 onward)
    if (bar >= 4 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 2 ? 0.27 : 0.21);
    }

    // 3. Shimmering trance hi-hats (open on offbeats, sparkling 16ths in Zones 2–4)
    if (zoneIndex === 0) {
      if (stepInBar % 4 === 2) this.triggerHat(time, 0.11, 0.065);
    } else {
      const accent = stepInBar % 4 === 2;
      this.triggerHat(time, accent ? 0.13 : 0.045, accent ? 0.075 : 0.022);
    }

    // 4. Rolling 16th-note trance offbeat bass (ducked on the kick!)
    if (CRYO_BASS_STEPS.has(stepInBar)) {
      const isHigh = stepInBar % 4 === 2;
      const bassMidi = chordObj.root + (isHigh ? 12 : 0);
      const cutoff = zoneIndex >= 2 ? 1850 : 1350;
      this.triggerBass(time, midiToFreq(bassMidi), stepDur * 0.92, cutoff);
    }

    // 5. Crystalline descending 16th-note ice arpeggio (+1 octave shimmer)
    const arpIdx = CRYO_ARP_ORDER[stepInBar];
    const arpOct = zoneIndex === 3 && stepInBar % 2 === 0 ? 24 : 12;
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + arpOct), stepDur * 0.85, 0.12);

    // 6. Soaring glacial synth lead across all 4 zones (starts Bar 4)
    if (bar >= 4) {
      const pattern =
        zoneIndex === 0
          ? CRYO_LEAD_1
          : zoneIndex === 1
            ? CRYO_LEAD_2
            : zoneIndex === 2
              ? CRYO_LEAD_3
              : CRYO_LEAD_4;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        const lift = bar % 4 === 3 && stepInBar >= 10 ? 2 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + lift), stepDur * 1.9, zoneIndex === 3 ? 0.155 : 0.125);
      }
    }

    // 7. Ethereal glassy ice pad chord every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(time, [chordObj.chord[0] + 12, chordObj.chord[2] + 12], stepDur * 16, 0.05);
    }
  }

  /**
   * Level 4 distinct cyber-synth track: 132 BPM E minor Phase Rift cyber-electro groove.
   * Funky syncopated electro bass, jumping prism arpeggios, crisp offbeat snares, and futuristic leads.
   */
  private schedulePhaseRiftStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(3, zoneIndex);

    const prog = zoneIndex === 2 ? PHASE_PROG_B : PHASE_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Punchy 4-on-the-floor electro kick + syncopated pickup on step 14 in Zones 2-4
    if (stepInBar % 4 === 0 || (zoneIndex >= 1 && stepInBar === 14 && bar % 2 === 1)) {
      this.triggerKick(time, zoneIndex >= 2 ? 0.56 : 0.5);
    }

    // 2. Crisp cyber electro snare on beats 2 & 4 (from Bar 2 onward)
    if (bar >= 2 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 2 ? 0.3 : 0.23);
    }

    // 3. Driving 16th hats with sharp offbeat open accents
    if (zoneIndex === 0) {
      if (stepInBar % 2 === 0) {
        this.triggerHat(time, stepInBar % 4 === 2 ? 0.12 : 0.045, stepInBar % 4 === 2 ? 0.07 : 0.025);
      }
    } else {
      const openOffbeat = stepInBar % 4 === 2;
      this.triggerHat(time, openOffbeat ? 0.135 : 0.048, openOffbeat ? 0.075 : 0.022);
    }

    // 4. Syncopated Electro Gravity Bassline
    if (PHASE_BASS_STEPS.has(stepInBar)) {
      const isJump = stepInBar === 5 || stepInBar === 13 || stepInBar === 14;
      const bassMidi = chordObj.root + (isJump ? 12 : 0);
      const cutoff = zoneIndex >= 2 ? 1950 : 1450;
      this.triggerBass(time, midiToFreq(bassMidi), stepDur * 1.15, cutoff);
    }

    // 5. Jumping Prismatic 16th-note Arpeggio
    const arpIdx = PHASE_ARP_ORDER[stepInBar];
    const arpOct = zoneIndex === 3 && stepInBar % 4 === 1 ? 24 : 12;
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + arpOct), stepDur * 0.88, 0.125);

    // 6. Futuristic Electro Lead Hook (starts Bar 4)
    if (bar >= 4) {
      const pattern =
        zoneIndex === 0
          ? PHASE_LEAD_1
          : zoneIndex === 1
            ? PHASE_LEAD_2
            : zoneIndex === 2
              ? PHASE_LEAD_3
              : PHASE_LEAD_4;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        const lift = bar % 4 === 3 && stepInBar >= 8 ? 3 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + lift), stepDur * 1.85, zoneIndex === 3 ? 0.16 : 0.13);
      }
    }

    // 7. Deep ultraviolet pad chord every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(time, [chordObj.chord[0], chordObj.chord[1], chordObj.chord[3]], stepDur * 15, 0.055);
    }
  }

  /**
   * Level 5 distinct cyber-synth track: 128 BPM C minor Magnetic Polarity Synthwave.
   * Alternates grounded (Normal) and lifted (Inverted) harmonic moods across the four 8-bar (15 s) sectors.
   */
  private scheduleFluxCorridorStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(3, zoneIndex);

    const isInvertedSector = zoneIndex % 2 === 1;
    const prog = isInvertedSector ? FLUX_PROG_B : FLUX_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Tight cyber kick (4-on-the-floor + extra inverted-sector drive on step 14)
    if (stepInBar % 4 === 0 || (isInvertedSector && stepInBar === 14 && bar % 2 === 1)) {
      this.triggerKick(time, zoneIndex >= 2 ? 0.56 : 0.5);
    }

    // 2. Crisp cyber snare on beats 2 & 4 (from Bar 1 onward)
    if (bar >= 1 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 2 ? 0.3 : 0.24);
    }

    // 3. Magnetic 16th-note hats (brighter in inverted sectors)
    const openOffbeat = stepInBar % 4 === 2;
    this.triggerHat(
      time,
      openOffbeat ? (isInvertedSector ? 0.14 : 0.115) : 0.045,
      openOffbeat ? 0.075 : 0.022,
    );

    // 4. Syncopated C-minor magnetic bass pulse
    if (FLUX_BASS_STEPS.has(stepInBar)) {
      const jump = stepInBar === 3 || stepInBar === 11 || (isInvertedSector && stepInBar === 14);
      const bassMidi = chordObj.root + (jump ? 12 : 0);
      const cutoff = isInvertedSector ? 1950 : 1450;
      this.triggerBass(time, midiToFreq(bassMidi), stepDur * 1.05, cutoff);
    }

    // 5. Crisp polarity arpeggio (flips +1 octave higher during inverted gravity sectors!)
    const arpIdx = FLUX_ARP_ORDER[stepInBar];
    const arpOct = isInvertedSector ? 24 : 12;
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + arpOct), stepDur * 0.82, 0.115);

    // 6. Driving synth lead across all 4 sectors (starts Bar 2)
    if (bar >= 2) {
      const pattern =
        zoneIndex === 0
          ? FLUX_LEAD_1
          : zoneIndex === 1
            ? FLUX_LEAD_2
            : zoneIndex === 2
              ? FLUX_LEAD_3
              : FLUX_LEAD_4;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        const lift = bar % 4 === 3 && stepInBar >= 10 ? 2 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + lift), stepDur * 1.85, zoneIndex === 3 ? 0.155 : 0.13);
      }
    }

    // 7. Atmospheric magnetic chord wash every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(
        time,
        [chordObj.chord[0] + 12, chordObj.chord[2] + (isInvertedSector ? 24 : 12)],
        stepDur * 16,
        0.052,
      );
    }
  }

  /**
   * Level 6 distinct cyber-space track: 132 BPM G minor Orbital Ascent synthwave.
   * Bright soaring launchpad arpeggios gradually opening into shimmering deep-space pads & driving orbital bass.
   */
  private scheduleOrbitalAscentStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(3, zoneIndex);

    const prog = zoneIndex >= 2 ? ORBIT_PROG_B : ORBIT_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Driving 4-on-the-floor launch kick
    if (stepInBar % 4 === 0) {
      this.triggerKick(time, zoneIndex >= 2 ? 0.56 : 0.48);
    }

    // 2. Crisp snare on beats 2 & 4 (from Bar 1 onward)
    if (bar >= 1 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 2 ? 0.28 : 0.22);
    }

    // 3. Shimmering 16th-note space hi-hats
    const openOffbeat = stepInBar % 4 === 2;
    this.triggerHat(time, openOffbeat ? 0.125 : 0.042, openOffbeat ? 0.075 : 0.02);

    // 4. Rolling G-minor rocket bassline
    if (ORBIT_BASS_STEPS.has(stepInBar)) {
      const lift = stepInBar === 7 || stepInBar === 14;
      const bassMidi = chordObj.root + (lift ? 12 : 0);
      const cutoff = 1250 + zoneIndex * 240;
      this.triggerBass(time, midiToFreq(bassMidi), stepDur * 1.0, cutoff);
    }

    // 5. Soaring ascending cosmic arpeggio (climbs +1 octave higher in Deep Space!)
    const arpIdx = ORBIT_ARP_ORDER[stepInBar];
    const arpOct = zoneIndex >= 3 && stepInBar % 2 === 0 ? 24 : 12;
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + arpOct), stepDur * 0.9, 0.12);

    // 6. Uplifting orbital lead melody (from Bar 2 onward)
    if (bar >= 2) {
      const pattern =
        zoneIndex === 0
          ? ORBIT_LEAD_1
          : zoneIndex === 1
            ? ORBIT_LEAD_2
            : zoneIndex === 2
              ? ORBIT_LEAD_3
              : ORBIT_LEAD_4;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        const lift = bar % 4 === 3 && stepInBar >= 10 ? 2 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + lift), stepDur * 1.9, zoneIndex === 3 ? 0.155 : 0.125);
      }
    }

    // 7. Lush wide cosmic pad chord every 2 bars (stronger in upper atmosphere & space)
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(
        time,
        [chordObj.chord[0] + 12, chordObj.chord[2] + 12, chordObj.chord[3] + 12],
        stepDur * 16,
        0.045 + zoneIndex * 0.009,
      );
    }
  }

  /**
   * Level 7 distinct 3-act cyber-anthem: 128 BPM D minor Triad Overdrive.
   * Shifts harmonic palette & energy cleanly across Act I Runner, Act II Solar Flight, and Act III Inverted Overdrive.
   */
  private scheduleTriadOverdriveStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(4, zoneIndex);

    const prog = zoneIndex >= 3 ? TRIAD_PROG_C : zoneIndex === 2 ? TRIAD_PROG_B : TRIAD_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Punchy 4-on-the-floor kick (+ extra drive in Act III inverted flight)
    if (stepInBar % 4 === 0 || (zoneIndex >= 3 && stepInBar === 14 && bar % 2 === 1)) {
      this.triggerKick(time, zoneIndex >= 2 ? 0.56 : 0.5);
    }

    // 2. Crisp cyber snare on beats 2 & 4
    if (bar >= 1 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 3 ? 0.31 : 0.24);
    }

    // 3. Driving 16th hi-hats
    const openOffbeat = stepInBar % 4 === 2;
    this.triggerHat(time, openOffbeat ? 0.13 : 0.045, openOffbeat ? 0.075 : 0.022);

    // 4. Syncopated overdrive bassline
    if (TRIAD_BASS_STEPS.has(stepInBar)) {
      const jump = stepInBar === 3 || stepInBar === 11 || (zoneIndex >= 2 && stepInBar === 14);
      const bassMidi = chordObj.root + (jump ? 12 : 0);
      const cutoff = 1350 + zoneIndex * 190;
      this.triggerBass(time, midiToFreq(bassMidi), stepDur * 1.0, cutoff);
    }

    // 5. Shimmering arpeggio (+1 octave brighter in Act III inverted flight)
    const arpIdx = TRIAD_ARP_ORDER[stepInBar];
    const arpOct = zoneIndex >= 3 ? 24 : 12;
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + arpOct), stepDur * 0.85, 0.12);

    // 6. Three-movement lead hook
    if (bar >= 2) {
      const pattern =
        zoneIndex === 0
          ? TRIAD_LEAD_1
          : zoneIndex === 1
            ? TRIAD_LEAD_2
            : zoneIndex === 2
              ? TRIAD_LEAD_3
              : TRIAD_LEAD_4;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        const lift = bar % 4 === 3 && stepInBar >= 10 ? 2 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + lift), stepDur * 1.85, zoneIndex >= 3 ? 0.155 : 0.13);
      }
    }

    // 7. Atmospheric pad chord every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(time, [chordObj.chord[0] + 12, chordObj.chord[2] + 12], stepDur * 16, 0.052);
    }
  }

  /**
   * Level 8 distinct deep-space star-approach synthwave track: 132 BPM B minor Stellar Pull.
   */
  private scheduleStellarPullStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(4, zoneIndex);

    const prog = zoneIndex >= 2 ? STELLAR_PROG_B : STELLAR_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Deep resonant kick drum (extra propulsion on approach to star)
    if (stepInBar % 4 === 0 || (zoneIndex >= 3 && stepInBar === 14)) {
      this.triggerKick(time, zoneIndex >= 3 ? 0.56 : 0.49);
    }

    // 2. Crisp cyber snare on beats 2 & 4
    if (bar >= 1 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 3 ? 0.3 : 0.23);
    }

    // 3. Shimmering solar 16th hi-hats
    const accentHat = stepInBar % 4 === 2;
    this.triggerHat(time, accentHat ? 0.125 : 0.045, accentHat ? 0.075 : 0.022);

    // 4. Pulsing gravitational synth bassline
    if (STELLAR_BASS_STEPS.has(stepInBar)) {
      const octUp = stepInBar === 2 || stepInBar === 10 || (zoneIndex >= 2 && stepInBar === 14);
      const bassMidi = chordObj.root + (octUp ? 12 : 0);
      const cutoff = 1280 + zoneIndex * 210;
      this.triggerBass(time, midiToFreq(bassMidi), stepDur * 1.15, cutoff);
    }

    // 5. Starlight cascading arpeggio (lifts +1 octave during Corona Surge & Star Approach)
    const arpIdx = STELLAR_ARP_ORDER[stepInBar];
    const arpOct = zoneIndex >= 3 ? 24 : 12;
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + arpOct), stepDur * 0.88, 0.115);

    // 6. Soaring stellar synth lead
    if (bar >= 2) {
      const pattern =
        zoneIndex === 0
          ? STELLAR_LEAD_1
          : zoneIndex === 1
            ? STELLAR_LEAD_2
            : zoneIndex === 2
              ? STELLAR_LEAD_3
              : STELLAR_LEAD_4;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        const lift = bar % 4 === 3 && stepInBar >= 10 ? 2 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + lift), stepDur * 1.9, zoneIndex >= 3 ? 0.155 : 0.125);
      }
    }

    // 7. Wide cosmic solar pad swell every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(
        time,
        [chordObj.chord[0] + 12, chordObj.chord[2] + 12, chordObj.chord[3] + 12],
        stepDur * 16,
        0.048 + zoneIndex * 0.008,
      );
    }
  }

  /**
   * Level 9 distinct cyber-bounce synthwave track: 128 BPM F minor Orb Matrix.
   * Bright playful arpeggios, bouncy syncopated octave bass, and driving rhythmic beats
   * tailored for tapping orb ladders and split-second orb decisions.
   */
  private scheduleOrbMatrixStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(4, zoneIndex);

    const prog = zoneIndex >= 3 ? ORB_PROG_B : ORB_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Crisp 4-on-the-floor kick (+ bouncy pickup on climax bars)
    if (stepInBar % 4 === 0 || (zoneIndex >= 3 && stepInBar === 14 && bar % 2 === 1)) {
      this.triggerKick(time, zoneIndex >= 2 ? 0.54 : 0.48);
    }

    // 2. Snappy cyber snare on beats 2 & 4
    if (bar >= 1 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 3 ? 0.29 : 0.23);
    }

    // 3. Sparkling 16th hi-hats
    const openHat = stepInBar % 4 === 2;
    this.triggerHat(time, openHat ? 0.125 : 0.048, openHat ? 0.072 : 0.022);

    // 4. Bouncy syncopated cyber-funk octave bassline
    if (ORB_BASS_STEPS.has(stepInBar)) {
      const octJump = stepInBar === 5 || stepInBar === 13 || stepInBar === 14;
      const bassMidi = chordObj.root + (octJump ? 12 : 0);
      const cutoff = 1320 + zoneIndex * 185;
      this.triggerBass(time, midiToFreq(bassMidi), stepDur * 0.95, cutoff);
    }

    // 5. Playful glittering 16th orb-arpeggio (lifts an octave on final zone)
    const arpIdx = ORB_ARP_ORDER[stepInBar];
    const arpOct = zoneIndex >= 4 ? 24 : 12;
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + arpOct), stepDur * 0.86, 0.125);

    // 6. Melodic orb-bounce lead hook
    if (bar >= 2) {
      const pattern =
        zoneIndex === 0
          ? ORB_LEAD_1
          : zoneIndex === 1
            ? ORB_LEAD_2
            : zoneIndex === 2
              ? ORB_LEAD_3
              : ORB_LEAD_4;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        const lift = bar % 4 === 3 && stepInBar >= 10 ? 2 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + lift), stepDur * 1.85, zoneIndex >= 3 ? 0.155 : 0.13);
      }
    }

    // 7. Shimmering harmonic pad swell every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(time, [chordObj.chord[0] + 12, chordObj.chord[2] + 12], stepDur * 16, 0.05);
    }
  }

  /**
   * Level 10 epic cosmic singularity synthwave track: 128 BPM C# minor Event Horizon.
   * Driving relentless sub-octave bass, wide cinematic pad swells, sparkling space arps,
   * and an anthemic soaring lead climbing through gravity-well & warp-vortex phases.
   */
  private scheduleEventHorizonStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(4, zoneIndex);

    const prog = zoneIndex >= 3 ? HORIZON_PROG_B : HORIZON_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Deep punchy 4-on-the-floor kick (+ heroic double-kick on climax zones)
    if (stepInBar % 4 === 0 || (zoneIndex >= 3 && (stepInBar === 14 || (bar % 2 === 1 && stepInBar === 15)))) {
      this.triggerKick(time, zoneIndex >= 2 ? 0.56 : 0.48);
    }

    // 2. Massive cyber snare on beats 2 & 4
    if (bar >= 1 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 3 ? 0.3 : 0.24);
    }

    // 3. Relentless propulsion hi-hats
    const openHat = stepInBar % 4 === 2;
    this.triggerHat(time, openHat ? 0.13 : 0.05, openHat ? 0.075 : 0.025);

    // 4. Rolling dark-synth bassline with octave surges
    if (HORIZON_BASS_STEPS.has(stepInBar)) {
      const octLift = stepInBar === 6 || stepInBar === 14 || stepInBar === 15;
      const bassMidi = chordObj.root + (octLift ? 12 : 0);
      const cutoff = 1150 + zoneIndex * 220;
      this.triggerBass(time, midiToFreq(bassMidi), stepDur * 0.92, cutoff);
    }

    // 5. Shimmering orbital 16th arpeggio
    const arpIdx = HORIZON_ARP_ORDER[stepInBar];
    const arpOct = zoneIndex >= 3 ? 24 : 12;
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + arpOct), stepDur * 0.88, 0.12);

    // 6. Soaring Event Horizon lead anthem
    if (bar >= 2) {
      const pattern =
        zoneIndex === 0
          ? HORIZON_LEAD_1
          : zoneIndex === 1
            ? HORIZON_LEAD_2
            : zoneIndex === 2
              ? HORIZON_LEAD_3
              : HORIZON_LEAD_4;
      const leadMidi = pattern[stepInBar];
      if (leadMidi !== null) {
        const climaxLift = zoneIndex === 4 && bar % 4 === 3 && stepInBar >= 8 ? 2 : 0;
        this.triggerLead(time, midiToFreq(leadMidi + climaxLift), stepDur * 2.0, zoneIndex >= 3 ? 0.16 : 0.135);
      }
    }

    // 7. Wide cosmic orchestral pad wash every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(
        time,
        [chordObj.chord[0] + 12, chordObj.chord[1] + 12, chordObj.chord[2] + 12],
        stepDur * 18,
        0.055,
      );
    }
  }

  private scheduleRiftVelocityStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(4, zoneIndex);

    const prog = zoneIndex >= 3 ? RIFT_PROG_B : RIFT_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Snappy driving kick + cyber-syncopated ghost beat in upper zones
    if (stepInBar % 4 === 0 || (zoneIndex >= 2 && stepInBar === 14) || (zoneIndex >= 4 && stepInBar === 10 && bar % 2 === 1)) {
      this.triggerKick(time, zoneIndex >= 3 ? 0.56 : 0.49);
    }

    // 2. Tight electro snare on beats 2 & 4
    if (bar >= 1 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 3 ? 0.3 : 0.24);
    }

    // 3. Crisp 16th warp hi-hats
    const accentHat = stepInBar % 4 === 2;
    this.triggerHat(time, accentHat ? 0.13 : 0.048, accentHat ? 0.07 : 0.022);

    // 4. Syncopated acid-cyber bassline
    if (RIFT_BASS_STEPS.has(stepInBar)) {
      const oct = stepInBar === 3 || stepInBar === 10 || stepInBar === 14 ? 12 : 0;
      this.triggerBass(time, midiToFreq(chordObj.root + oct), stepDur * 0.88, 1250 + zoneIndex * 240);
    }

    // 5. Shimmering wormhole 16th arpeggio
    const arpIdx = RIFT_ARP_ORDER[stepInBar];
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + (zoneIndex >= 2 ? 24 : 12)), stepDur * 0.82, 0.115);

    // 6. High-velocity rift lead melody
    if (bar >= 2) {
      const pat =
        zoneIndex === 0
          ? RIFT_LEAD_1
          : zoneIndex === 1
            ? RIFT_LEAD_2
            : zoneIndex === 2
              ? RIFT_LEAD_3
              : RIFT_LEAD_4;
      const leadMidi = pat[stepInBar];
      if (leadMidi !== null) {
        this.triggerLead(time, midiToFreq(leadMidi), stepDur * 1.9, zoneIndex >= 3 ? 0.155 : 0.13);
      }
    }

    // 7. Prismatic harmonic pad swell every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(
        time,
        [chordObj.chord[0] + 12, chordObj.chord[1] + 12, chordObj.chord[2] + 12],
        stepDur * 18,
        0.052,
      );
    }
  }

  private scheduleGravitySlamStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(4, zoneIndex);

    const prog = zoneIndex >= 3 ? SLAM_PROG_B : SLAM_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Heavy drop-electro kick with punchy off-beat slam accents
    if (stepInBar % 4 === 0 || (zoneIndex >= 1 && stepInBar === 14) || (zoneIndex >= 3 && stepInBar === 6 && bar % 2 === 1)) {
      this.triggerKick(time, zoneIndex >= 3 ? 0.58 : 0.5);
    }

    // 2. Crisp snare on 2 & 4
    if (bar >= 1 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 3 ? 0.31 : 0.25);
    }

    // 3. Sharp driving 16th hats
    const openHat = stepInBar === 2 || stepInBar === 10;
    this.triggerHat(time, openHat ? 0.13 : 0.048, openHat ? 0.075 : 0.022);

    // 4. Syncopated sub-drop cyber bassline
    if (SLAM_BASS_STEPS.has(stepInBar)) {
      const oct = stepInBar === 3 || stepInBar === 11 || stepInBar === 15 ? 12 : 0;
      this.triggerBass(time, midiToFreq(chordObj.root + oct), stepDur * 0.85, 1180 + zoneIndex * 260);
    }

    // 5. Descending gravity-cascade 16th arpeggio
    const arpIdx = SLAM_ARP_ORDER[stepInBar];
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + (zoneIndex >= 2 ? 24 : 12)), stepDur * 0.8, 0.11);

    // 6. Cutting neon lead synth
    if (bar >= 2) {
      const pat =
        zoneIndex === 0
          ? SLAM_LEAD_1
          : zoneIndex === 1
            ? SLAM_LEAD_2
            : zoneIndex === 2
              ? SLAM_LEAD_3
              : SLAM_LEAD_4;
      const leadMidi = pat[stepInBar];
      if (leadMidi !== null) {
        this.triggerLead(time, midiToFreq(leadMidi), stepDur * 1.85, zoneIndex >= 3 ? 0.155 : 0.13);
      }
    }

    // 7. Dark emerald pad swell every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(
        time,
        [chordObj.chord[0] + 12, chordObj.chord[1] + 12, chordObj.chord[2] + 12],
        stepDur * 18,
        0.048,
      );
    }
  }

  private scheduleArachnidPhaseStep(step: number, time: number, stepDur: number): void {
    const bar = Math.floor(step / 16);
    const stepInBar = step % 16;

    let zoneIndex = 0;
    for (let i = 0; i < this.zoneStartBars.length; i++) {
      if (bar >= this.zoneStartBars[i]) zoneIndex = i;
    }
    zoneIndex = Math.min(4, zoneIndex);

    const prog = zoneIndex >= 3 ? ARACHNID_PROG_B : ARACHNID_PROG_A;
    const chordObj = prog[bar % prog.length];

    // 1. Taut skittering electro kick (syncopated spider pulse in Act I -> driving 4-on-floor in Acts II–III)
    if (stepInBar % 4 === 0 || (zoneIndex <= 1 && stepInBar === 14) || (zoneIndex >= 3 && stepInBar === 10)) {
      this.triggerKick(time, zoneIndex >= 3 ? 0.56 : 0.48);
    }

    // 2. Crisp cyber snare on beats 2 & 4
    if (bar >= 1 && (stepInBar === 4 || stepInBar === 12)) {
      this.triggerSnare(time, zoneIndex >= 2 ? 0.3 : 0.23);
    }

    // 3. Staccato arachnid 16th hi-hats
    const openHat = stepInBar % 4 === 2;
    this.triggerHat(time, openHat ? 0.13 : 0.052, openHat ? 0.065 : 0.018);

    // 4. Driving E-minor cyber bassline
    if (ARACHNID_BASS_STEPS.has(stepInBar)) {
      const oct = stepInBar === 2 || stepInBar === 7 || stepInBar === 15 ? 12 : 0;
      this.triggerBass(time, midiToFreq(chordObj.root + oct), stepDur * 0.84, 1280 + zoneIndex * 250);
    }

    // 5. Skittering arachnid 16th arpeggio
    const arpIdx = ARACHNID_ARP_ORDER[stepInBar];
    this.triggerArp(time, midiToFreq(chordObj.chord[arpIdx] + (zoneIndex >= 2 ? 24 : 12)), stepDur * 0.78, 0.115);

    // 6. Act-distinct neon lead melody (Act I Spider -> Act II Phase Rift -> Act III Flappy Warp)
    if (bar >= 1) {
      const pat = zoneIndex <= 1 ? ARACHNID_LEAD_1 : zoneIndex === 2 ? ARACHNID_LEAD_2 : ARACHNID_LEAD_3;
      const leadMidi = pat[stepInBar];
      if (leadMidi !== null) {
        this.triggerLead(time, midiToFreq(leadMidi), stepDur * 1.8, zoneIndex >= 3 ? 0.155 : 0.13);
      }
    }

    // 7. Atmospheric dark-violet pad swell every 2 bars
    if (stepInBar === 0 && bar % 2 === 0) {
      this.triggerPadChord(
        time,
        [chordObj.chord[0] + 12, chordObj.chord[1] + 12, chordObj.chord[2] + 12],
        stepDur * 18,
        0.048,
      );
    }
  }

  private triggerKick(time: number, volume: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.09);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.17);

    osc.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  private triggerSnare(time: number, volume: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;

    // Noise burst
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1850, time);
    filter.Q.value = 0.85;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    noise.start(time);
    noise.stop(time + 0.15);

    // Tonal body punch
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(110, time + 0.07);
    oscGain.gain.setValueAtTime(volume * 0.65, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    osc.connect(oscGain);
    oscGain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + 0.09);
  }

  private triggerHat(time: number, volume: number, duration: number): void {
    if (!this.ctx || !this.musicBus || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(7800, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.musicBus);
    src.start(time);
    src.stop(time + duration + 0.01);
  }

  private triggerBass(time: number, freq: number, duration: number, cutoffPeak: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(cutoffPeak, time);
    filter.frequency.exponentialRampToValueAtTime(190, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.24, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    osc.start(time);
    osc.stop(time + duration + 0.01);
  }

  private triggerArp(time: number, freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.musicBus);
    if (this.delayNode) gain.connect(this.delayNode);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private triggerLead(time: number, freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'square';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.005, time); // slight cyber detune

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3400, time);
    filter.frequency.exponentialRampToValueAtTime(1400, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicBus);
    if (this.delayNode) gain.connect(this.delayNode);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + duration + 0.02);
    osc2.stop(time + duration + 0.02);
  }

  private triggerPadChord(time: number, midis: number[], duration: number, volume: number): void {
    if (!this.ctx || !this.musicBus) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    filter.connect(gain);
    gain.connect(this.musicBus);

    for (const m of midis) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(m), time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.03);
    }
  }

  // ==================== SOUND EFFECTS ====================

  playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(290, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playPadBoost(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  playOrbBounce(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.12);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Soft twin cyber-sonar ping played 2 seconds before a lateral gravity switch */
  playGravityWarning(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 740 : 988, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  /** Shimmering rising synth chime on refuelling from a plasma fuel cell */
  playFuelPickup(newFuelFraction: number): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;
    const isFull = newFuelFraction >= 0.98;
    const baseMidi = 71 + Math.round(Math.min(1, newFuelFraction) * 5);
    const notes = isFull ? [baseMidi, baseMidi + 4, baseMidi + 7, baseMidi + 12] : [baseMidi, baseMidi + 5, baseMidi + 9];
    notes.forEach((m, idx) => {
      const t = now + idx * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(sfxBus);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  /** Crisp double warning ping when fuel drops into the critical red zone */
  playLowFuelWarning(): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(660, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(sfxBus);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  /** Descending engine flame-out power-down sputter when fuel reaches 0% */
  playFuelEmpty(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.42);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  /** Crystalline rising arpeggio on collecting an extra-life star shard */
  playShardPickup(count: number): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;
    const base = 76 + count * 3;
    [base, base + 4, base + 7].forEach((m, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(sfxBus);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /** Triumphant golden major-9th fanfare when collecting all 3 shards for +1 Extra Life */
  playExtraLife(): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;
    [73, 77, 80, 85, 89].forEach((m, idx) => {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(sfxBus);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  /** Short muted electric glitch tick when trying to fire the booster inside an EMP dead zone */
  playEmpBuzz(): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(95, now + 0.075);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /**
   * 5.0-second synced procedural cinematic soundscape for Level 10's opening:
   * 0.0–1.5s rising critical stellar rumble -> 1.5s supernova explosion boom & plasma roar ->
   * 2.7–4.2s deep gravitational collapse implosion sweep -> 4.2–5.0s singularity ignition hum.
   */
  playSupernovaIntro(): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;

    // 1. Rising critical stellar drone (0.0 -> 1.48 s)
    const riseOsc = ctx.createOscillator();
    const riseGain = ctx.createGain();
    riseOsc.type = 'sawtooth';
    riseOsc.frequency.setValueAtTime(68, now);
    riseOsc.frequency.exponentialRampToValueAtTime(240, now + 1.42);
    const riseFilter = ctx.createBiquadFilter();
    riseFilter.type = 'lowpass';
    riseFilter.frequency.setValueAtTime(220, now);
    riseFilter.frequency.exponentialRampToValueAtTime(1800, now + 1.42);
    riseGain.gain.setValueAtTime(0.001, now);
    riseGain.gain.linearRampToValueAtTime(0.24, now + 1.35);
    riseGain.gain.exponentialRampToValueAtTime(0.001, now + 1.52);
    riseOsc.connect(riseFilter);
    riseFilter.connect(riseGain);
    riseGain.connect(sfxBus);
    riseOsc.start(now);
    riseOsc.stop(now + 1.55);

    // 2. Supernova sub-boom detonation at t = 1.55 s
    const boomT = now + 1.55;
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(155, boomT);
    subOsc.frequency.exponentialRampToValueAtTime(28, boomT + 1.05);
    subGain.gain.setValueAtTime(0.001, boomT);
    subGain.gain.linearRampToValueAtTime(0.45, boomT + 0.025);
    subGain.gain.exponentialRampToValueAtTime(0.001, boomT + 1.15);
    subOsc.connect(subGain);
    subGain.connect(sfxBus);
    subOsc.start(boomT);
    subOsc.stop(boomT + 1.18);

    // 2b. Supernova broadband plasma blast roar
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(1400, boomT);
      nFilter.frequency.exponentialRampToValueAtTime(180, boomT + 1.2);
      nFilter.Q.value = 0.8;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, boomT);
      nGain.gain.linearRampToValueAtTime(0.36, boomT + 0.03);
      nGain.gain.exponentialRampToValueAtTime(0.001, boomT + 1.25);
      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(sfxBus);
      noise.start(boomT);
      noise.stop(boomT + 1.28);
    }

    // 3. Gravitational collapse suction sweep (2.75 -> 4.25 s)
    const suckT = now + 2.75;
    const suckOsc = ctx.createOscillator();
    const suckFilter = ctx.createBiquadFilter();
    const suckGain = ctx.createGain();
    suckOsc.type = 'triangle';
    suckOsc.frequency.setValueAtTime(420, suckT);
    suckOsc.frequency.exponentialRampToValueAtTime(44, suckT + 1.35);
    suckFilter.type = 'lowpass';
    suckFilter.frequency.setValueAtTime(2200, suckT);
    suckFilter.frequency.exponentialRampToValueAtTime(160, suckT + 1.35);
    suckGain.gain.setValueAtTime(0.001, suckT);
    suckGain.gain.linearRampToValueAtTime(0.28, suckT + 0.9);
    suckGain.gain.exponentialRampToValueAtTime(0.001, suckT + 1.45);
    suckOsc.connect(suckFilter);
    suckFilter.connect(suckGain);
    suckGain.connect(sfxBus);
    suckOsc.start(suckT);
    suckOsc.stop(suckT + 1.48);

    // 4. Event Horizon singularity ignition chord (4.15 -> 5.0 s)
    const ignT = now + 4.15;
    [49, 56, 61, 68].forEach((m) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(midiToFreq(m), ignT);
      const flt = ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(400, ignT);
      flt.frequency.exponentialRampToValueAtTime(1600, ignT + 0.75);
      g.gain.setValueAtTime(0.001, ignT);
      g.gain.linearRampToValueAtTime(0.09, ignT + 0.35);
      g.gain.exponentialRampToValueAtTime(0.001, ignT + 0.88);
      o.connect(flt);
      flt.connect(g);
      g.connect(sfxBus);
      o.start(ignT);
      o.stop(ignT + 0.9);
    });
  }

  /** Crisp wormhole blink SFX when warping through a paired teleport portal */
  playTeleportPortal(): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(280, now);
    osc1.frequency.exponentialRampToValueAtTime(1240, now + 0.09);
    osc1.frequency.exponentialRampToValueAtTime(620, now + 0.22);
    osc2.frequency.setValueAtTime(560, now);
    osc2.frequency.exponentialRampToValueAtTime(1860, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(sfxBus);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.26);
    osc2.stop(now + 0.26);
  }

  /** Distinct speed-shift SFX for FAST (rising turbo), SLOW (downward time-brake), or NORMAL orbs */
  playSpeedShift(mode: 'fast' | 'slow' | 'normal'): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = mode === 'fast' ? 'sawtooth' : 'triangle';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = mode === 'fast' ? 2400 : 1400;

    if (mode === 'fast') {
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
    } else if (mode === 'slow') {
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.22);
    } else {
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.exponentialRampToValueAtTime(660, now + 0.14);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Thruster plasma afterburner surge when grabbing a Level 11 black-hole escape speed boost */
  playSpeedBoost(collected: number, required: number): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;

    const baseFreq = 440 + Math.min(collected, 4) * 75;
    const notes = collected >= required ? [baseFreq, baseFreq * 1.25, baseFreq * 1.5, baseFreq * 2] : [baseFreq, baseFreq * 1.5];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq * 0.85, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, t + 0.16);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, t);
      filter.frequency.exponentialRampToValueAtTime(900, t + 0.24);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(sfxBus);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  /** Deep singularity implosion gulp when the chasing black hole overtakes and swallows the player */
  playBlackHoleSwallow(): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.42);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.42);

    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.32, now + 0.03);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    sub.connect(filter);
    filter.connect(subGain);
    subGain.connect(sfxBus);
    sub.start(now);
    sub.stop(now + 0.48);
  }

  /** Punchy downward bass-drop slam whoosh when triggering a Black Slam Orb (Level 12) */
  playSlamOrb(): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.16);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.18);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** Crisp high-voltage spider wall-teleport snap SFX (Level 13 Spider Mode) */
  playSpiderTeleport(toGravityDir: 1 | -1): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    if (toGravityDir === -1) {
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(1280, now + 0.085);
    } else {
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.085);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /**
   * 8.0-second Level 11 Black Hole Escape Finale soundscape:
   * 0.0–2.5s deep singularity gravitational roar pulling backward ->
   * 2.5–5.2s roaring overdrive climb fighting toward the Escape Rift ->
   * 5.2–6.6s blinding rift breach flash ->
   * 6.6–8.0s portal snapping shut behind us + triumphant safe-horizon chord.
   */
  playBlackHoleEscapeFinale(): void {
    const ctx = this.ensureContext();
    const sfxBus = this.sfxBus;
    if (!ctx || !sfxBus) return;
    const now = ctx.currentTime;

    // Act 1 (0.0 -> 2.7 s): menacing black hole gravitational pull drone
    const pullOsc = ctx.createOscillator();
    const pullSub = ctx.createOscillator();
    const pullFilter = ctx.createBiquadFilter();
    const pullGain = ctx.createGain();
    pullOsc.type = 'sawtooth';
    pullSub.type = 'sine';
    pullOsc.frequency.setValueAtTime(92, now);
    pullOsc.frequency.exponentialRampToValueAtTime(46, now + 2.4);
    pullSub.frequency.setValueAtTime(52, now);
    pullSub.frequency.exponentialRampToValueAtTime(30, now + 2.4);
    pullFilter.type = 'lowpass';
    pullFilter.frequency.setValueAtTime(680, now);
    pullFilter.frequency.exponentialRampToValueAtTime(210, now + 2.4);
    pullGain.gain.setValueAtTime(0.001, now);
    pullGain.gain.linearRampToValueAtTime(0.32, now + 0.4);
    pullGain.gain.linearRampToValueAtTime(0.28, now + 2.3);
    pullGain.gain.exponentialRampToValueAtTime(0.001, now + 2.8);
    pullOsc.connect(pullFilter);
    pullSub.connect(pullGain);
    pullFilter.connect(pullGain);
    pullGain.connect(sfxBus);
    pullOsc.start(now);
    pullSub.start(now);
    pullOsc.stop(now + 2.85);
    pullSub.stop(now + 2.85);

    // Act 2 (2.45 -> 5.25 s): heroic overdrive engine surge fighting against the pull
    const surgeT = now + 2.45;
    const surgeOsc = ctx.createOscillator();
    const surgeOsc2 = ctx.createOscillator();
    const surgeFilter = ctx.createBiquadFilter();
    const surgeGain = ctx.createGain();
    surgeOsc.type = 'sawtooth';
    surgeOsc2.type = 'triangle';
    surgeOsc.frequency.setValueAtTime(110, surgeT);
    surgeOsc.frequency.exponentialRampToValueAtTime(680, surgeT + 2.75);
    surgeOsc2.frequency.setValueAtTime(165, surgeT);
    surgeOsc2.frequency.exponentialRampToValueAtTime(1020, surgeT + 2.75);
    surgeFilter.type = 'lowpass';
    surgeFilter.frequency.setValueAtTime(380, surgeT);
    surgeFilter.frequency.exponentialRampToValueAtTime(4200, surgeT + 2.75);
    surgeGain.gain.setValueAtTime(0.001, surgeT);
    surgeGain.gain.linearRampToValueAtTime(0.24, surgeT + 2.4);
    surgeGain.gain.exponentialRampToValueAtTime(0.001, surgeT + 2.85);
    surgeOsc.connect(surgeFilter);
    surgeOsc2.connect(surgeFilter);
    surgeFilter.connect(surgeGain);
    surgeGain.connect(sfxBus);
    surgeOsc.start(surgeT);
    surgeOsc2.start(surgeT);
    surgeOsc.stop(surgeT + 2.9);
    surgeOsc2.stop(surgeT + 2.9);

    // Act 3 (5.2 -> 6.5 s): blinding warp breach flash through the Escape Rift
    const breachT = now + 5.2;
    const breachSub = ctx.createOscillator();
    const breachGain = ctx.createGain();
    breachSub.type = 'sine';
    breachSub.frequency.setValueAtTime(220, breachT);
    breachSub.frequency.exponentialRampToValueAtTime(48, breachT + 0.85);
    breachGain.gain.setValueAtTime(0.001, breachT);
    breachGain.gain.linearRampToValueAtTime(0.42, breachT + 0.03);
    breachGain.gain.exponentialRampToValueAtTime(0.001, breachT + 0.95);
    breachSub.connect(breachGain);
    breachGain.connect(sfxBus);
    breachSub.start(breachT);
    breachSub.stop(breachT + 0.98);

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = ctx.createBiquadFilter();
      nf.type = 'bandpass';
      nf.frequency.setValueAtTime(2400, breachT);
      nf.frequency.exponentialRampToValueAtTime(320, breachT + 1.15);
      nf.Q.value = 1.1;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, breachT);
      ng.gain.linearRampToValueAtTime(0.28, breachT + 0.04);
      ng.gain.exponentialRampToValueAtTime(0.001, breachT + 1.2);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(sfxBus);
      n.start(breachT);
      n.stop(breachT + 1.25);
    }

    // Act 4 (6.55 -> 7.95 s): portal snapping shut behind us + radiant B-major victory chord
    const shutT = now + 6.55;
    const shutOsc = ctx.createOscillator();
    const shutGain = ctx.createGain();
    shutOsc.type = 'triangle';
    shutOsc.frequency.setValueAtTime(1180, shutT);
    shutOsc.frequency.exponentialRampToValueAtTime(140, shutT + 0.34);
    shutGain.gain.setValueAtTime(0.001, shutT);
    shutGain.gain.linearRampToValueAtTime(0.3, shutT + 0.02);
    shutGain.gain.exponentialRampToValueAtTime(0.001, shutT + 0.38);
    shutOsc.connect(shutGain);
    shutGain.connect(sfxBus);
    shutOsc.start(shutT);
    shutOsc.stop(shutT + 0.4);

    // Triumphant safe-horizon harmonic lock chord (B major 9)
    const chordT = now + 6.72;
    [59, 63, 66, 71, 73].forEach((m, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = idx % 2 === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(midiToFreq(m), chordT + idx * 0.045);
      g.gain.setValueAtTime(0.001, chordT + idx * 0.045);
      g.gain.linearRampToValueAtTime(0.11, chordT + idx * 0.045 + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 7.98);
      o.connect(g);
      g.connect(sfxBus);
      o.start(chordT + idx * 0.045);
      o.stop(now + 8.0);
    });
  }

  playCheckpoint(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const notes = [69, 73, 76, 81]; // A major ascending cyber chime
    notes.forEach((n, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(n), t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.27);
    });
  }

  playHit(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    // Sub drop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.26);
    gain.gain.setValueAtTime(0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.29);

    // Shatter noise
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'lowpass';
      bp.frequency.setValueAtTime(2800, now);
      bp.frequency.exponentialRampToValueAtTime(300, now + 0.24);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.3, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.sfxBus);
      noise.start(now);
      noise.stop(now + 0.26);
    }
  }

  playFullReset(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    // Dramatic power-down followed by shield recharge shimmer
    const down = ctx.createOscillator();
    const downGain = ctx.createGain();
    down.type = 'sawtooth';
    down.frequency.setValueAtTime(320, now);
    down.frequency.exponentialRampToValueAtTime(48, now + 0.35);
    downGain.gain.setValueAtTime(0.28, now);
    downGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    down.connect(downGain);
    downGain.connect(this.sfxBus);
    down.start(now);
    down.stop(now + 0.4);

    // Recharge pulse at +0.36s
    const up = ctx.createOscillator();
    const upGain = ctx.createGain();
    up.type = 'triangle';
    up.frequency.setValueAtTime(240, now + 0.36);
    up.frequency.exponentialRampToValueAtTime(720, now + 0.72);
    upGain.gain.setValueAtTime(0.2, now + 0.36);
    upGain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
    up.connect(upGain);
    upGain.connect(this.sfxBus);
    up.start(now + 0.36);
    up.stop(now + 0.76);
  }

  playGravityFlip(newDirection: 1 | -1): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    // Flipping to upward gravity (-1): bright rising phase sweep; downward (+1): crisp descending lock
    const startFreq = newDirection === -1 ? 320 : 780;
    const endFreq = newDirection === -1 ? 860 : 280;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc2.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.11);
    osc2.frequency.setValueAtTime(startFreq * 1.5, now);
    osc2.frequency.exponentialRampToValueAtTime(endFreq * 1.5, now + 0.11);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.14);
    osc2.stop(now + 0.14);
  }

  playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    // 1. Swirling portal warp riser (0.0s -> 1.55s)
    const riser = ctx.createOscillator();
    const riserFilter = ctx.createBiquadFilter();
    const riserGain = ctx.createGain();
    riser.type = 'sawtooth';
    riser.frequency.setValueAtTime(180, now);
    riser.frequency.exponentialRampToValueAtTime(980, now + 1.52);
    riserFilter.type = 'bandpass';
    riserFilter.frequency.setValueAtTime(420, now);
    riserFilter.frequency.exponentialRampToValueAtTime(3600, now + 1.52);
    riserFilter.Q.value = 2.0;
    riserGain.gain.setValueAtTime(0.01, now);
    riserGain.gain.linearRampToValueAtTime(0.16, now + 1.35);
    riserGain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
    riser.connect(riserFilter);
    riserFilter.connect(riserGain);
    riserGain.connect(this.sfxBus);
    riser.start(now);
    riser.stop(now + 1.62);

    // 2. Ascending laser-harp cyber fanfare notes
    const fanfare = [69, 73, 76, 81, 85, 88, 93];
    fanfare.forEach((m, idx) => {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.62);
      osc.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(t);
      osc.stop(t + 0.65);
    });

    // 3. Supernova detonation sub-boom + radiant synth chord right at warp peak (~1.55s)
    const boomTime = now + 1.55;
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(140, boomTime);
    sub.frequency.exponentialRampToValueAtTime(34, boomTime + 0.55);
    subGain.gain.setValueAtTime(0.38, boomTime);
    subGain.gain.exponentialRampToValueAtTime(0.001, boomTime + 0.6);
    sub.connect(subGain);
    subGain.connect(this.sfxBus);
    sub.start(boomTime);
    sub.stop(boomTime + 0.62);

    const climaxChord = [69, 73, 76, 81, 88];
    climaxChord.forEach((m) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(m), boomTime);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, boomTime);
      lp.frequency.exponentialRampToValueAtTime(900, boomTime + 0.85);
      gain.gain.setValueAtTime(0.08, boomTime);
      gain.gain.exponentialRampToValueAtTime(0.001, boomTime + 0.9);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.sfxBus!);
      osc.start(boomTime);
      osc.stop(boomTime + 0.92);
    });
  }

  dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
