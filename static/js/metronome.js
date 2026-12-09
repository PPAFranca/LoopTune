// Written with help from Claude (Anthropic), per CS50's rules on citing AI.

import { createScheduler, playClick } from "./scheduler.js";
import { clamp } from "./shared.js";

const MIN_BPM = 30;
const MAX_BPM = 300;
const START_DELAY_SECONDS = 0.05;
const STOP_FADE_SECONDS = 0.005;
const BUS_CLEANUP_MS = 300; // How long Stop waits before it disconnects the old bus (milliseconds).
const PULSE_MS = 120; // Longest a dot pulse lasts (milliseconds). Shortened at fast tempos, see showBeat().
const PULSE_SLOT_FRACTION = 0.8; // A pulse lasts at most this fraction of a slot, so two pulses never blur together.
const STALE_SECONDS = 0.1; // A beat event older than this when drawn (frame hiccup, hidden tab) skips its pulse.
const TAP_MAX_TAPS = 8;
const TAP_RESET_MS = 60000 / MIN_BPM;


const tempoInput = document.getElementById("tempo-input");
const tempoRange = document.getElementById("tempo-range");
const tempoReadout = document.getElementById("tempo-readout");
const playBtn = document.getElementById("play-btn");
const beatSelect = document.getElementById("beat");
const subdivisionRadios = Array.from(document.querySelectorAll('input[name="subdivision"]'));
const beatsContainer = document.getElementById("beats");
const tapBtn = document.getElementById("tap-btn");

let bpm = 100;
let pattern = "1";
let accentEvery = 0;
let playing = false;
let startAttempt = 0;
let context;
let bus = null;
let beatQueue = [];
let frameId = null;
let tapTimes = [];

function setBpm(newBpm) {
    // NaN (an empty or unreadable box) and Infinity keep the last valid tempo.
    const target = Number.isFinite(newBpm) ? newBpm : bpm;
    bpm = clamp(Math.round(target), MIN_BPM, MAX_BPM);
    tempoInput.value = bpm;
    tempoRange.value = bpm;
    tempoReadout.textContent = bpm;
}

tempoRange.addEventListener("input", () => {
    setBpm(tempoRange.valueAsNumber);
});

tempoInput.addEventListener("change", () => {
    setBpm(tempoInput.valueAsNumber);
});

// Draw the starting tempo once, so box, slider and readout agree from the first frame.
setBpm(bpm);

export function getSettings() {
    return { bpm, pattern, accentEvery };
}


function onSlot({ time, kind, audible, maxDuration, beatInGroup, slot }) {
    if (!bus) return;

    beatQueue.push({ time, beatInGroup, slot, maxDuration });

    if (audible) {
        playClick(context, bus, time, kind, maxDuration);
    }
}

function renderBeats() {
    beatsContainer.replaceChildren();
    const columnCount = Math.max(accentEvery, 1);
    for (let i = 0; i < columnCount; i++) {
        const column = document.createElement("div");
        column.className = "d-flex flex-column align-items-center gap-1";

        const dot = document.createElement("div");
        dot.className = "beat-dot";
        dot.classList.toggle("rest", pattern[0] === "0");
        column.appendChild(dot);

        const subDots = document.createElement("div");
        subDots.className = "sub-dots d-flex gap-1";
        for (let slot = 1; slot < pattern.length; slot++) {
            const subDot = document.createElement("div");
            subDot.className = "sub-dot";
            subDot.classList.toggle("rest", pattern[slot] === "0");
            subDots.appendChild(subDot);
        }
        column.appendChild(subDots);

        beatsContainer.appendChild(column);
    }
}

function showBeat(event, stale) {
    const columns = beatsContainer.children;
    for (let i = 0; i < columns.length; i++) {
        columns[i].querySelector(".beat-dot").classList.toggle("active", i === event.beatInGroup);
    }
    // Only one small dot is lit at a time.
    for (const subDot of beatsContainer.querySelectorAll(".sub-dot.active")) {
        subDot.classList.remove("active");
    }
    // Slot 0 lights the beat dot; any other slot lights its small dot (slot 1 is the first one).
    // The column or the small dot can be missing for a moment after the accent group or the pattern changes mid-play.
    const column = columns[event.beatInGroup];
    let dot = null;
    if (column) {
        dot = (event.slot === 0)
            ? column.querySelector(".beat-dot")
            : column.querySelector(".sub-dots").children[event.slot - 1];
    }
    if (dot && event.slot > 0) {
        dot.classList.add("active");
    }
    if (!dot || stale || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // A rest makes no sound, so its small dot does not pulse (it still lights up as a position marker).
    if (dot.classList.contains("rest")) return;
    const duration = Math.min(PULSE_MS, event.maxDuration * 1000 * PULSE_SLOT_FRACTION);
    dot.animate([{ transform: "scale(1.35)" }, { transform: "scale(1)" }], { duration });
}

function drawLoop() {
    frameId = requestAnimationFrame(drawLoop);
    const currentTime = context.currentTime;
    // Take every slot whose time has come, but only draw the latest one.
    let latest = null;
    while (beatQueue.length > 0 && beatQueue[0].time <= currentTime) {
        latest = beatQueue.shift();
    }
    if (latest) {
        showBeat(latest, currentTime - latest.time > STALE_SECONDS);
    }
}

function startDrawing() {
    stopDrawing();
    frameId = requestAnimationFrame(drawLoop);
}

function stopDrawing() {
    if (frameId !== null) {
        cancelAnimationFrame(frameId);
        frameId = null;
    }
    beatQueue = [];
    for (const dot of beatsContainer.querySelectorAll(".active")) {
        dot.classList.remove("active");
    }
}

const scheduler = createScheduler({
    now: () => context.currentTime,
    getSettings,
    onSlot,
});

function setButtonLabel() {
    const key = playing ? "common.stop" : "common.start";
    playBtn.textContent = window.I18N[key] ?? key;
}

async function startMetronome() {
    const attempt = ++startAttempt;
    playing = true;
    setButtonLabel();

    try {
        context ??= new AudioContext();

        if (context.state === "suspended") {
            await context.resume();
        }

        if (attempt !== startAttempt) return;

        bus = context.createGain();
        bus.gain.value = 1;
        bus.connect(context.destination);
        startDrawing();
        scheduler.start(context.currentTime + START_DELAY_SECONDS);
    } catch (error) {
        console.error(error);
        if (attempt === startAttempt) {
            playing = false;
            setButtonLabel();
        }
    }
}

function stopMetronome() {
    startAttempt++;
    playing = false;
    scheduler.stop();
    stopDrawing();

    if (bus) {
        const oldBus = bus;
        bus = null;

        const stopTime = context.currentTime;
        oldBus.gain.cancelScheduledValues(stopTime);
        oldBus.gain.setValueAtTime(oldBus.gain.value, stopTime);
        oldBus.gain.linearRampToValueAtTime(0, stopTime + STOP_FADE_SECONDS);
        setTimeout(() => oldBus.disconnect(), BUS_CLEANUP_MS);
    }

    setButtonLabel();
}

playBtn.addEventListener("click", () => {
    if (playing) {
        stopMetronome();
    } else {
        startMetronome();
    }
});

function setAccentEvery(newValue) {
    const allowed = Array.from(beatSelect.options, (option) => Number(option.value));
    if (allowed.includes(newValue)) {
        accentEvery = newValue;
    }
    beatSelect.value = accentEvery;
    renderBeats();
}

beatSelect.addEventListener("change", () => {
    setAccentEvery(Number(beatSelect.value));
});

setAccentEvery(accentEvery);

function setPattern(newPattern) {
    if (subdivisionRadios.some((radio) => radio.dataset.pattern === newPattern)) {
        pattern = newPattern;
    }
    for (const radio of subdivisionRadios) {
        radio.checked = radio.dataset.pattern === pattern;
    }
   
    renderBeats();
}

for (const radio of subdivisionRadios) {
    radio.addEventListener("change", () => {
        setPattern(radio.dataset.pattern);
    });
}

function tapTempo() {
    const now = performance.now();
    if (tapTimes.length > 0 && now - tapTimes[tapTimes.length - 1] > TAP_RESET_MS) {
        tapTimes = [];
    }

    tapTimes.push(now);

    if (tapTimes.length > TAP_MAX_TAPS) {
        tapTimes.shift();
    }
    if (tapTimes.length < 2) {
        return;
    }
    let avgInterval = (tapTimes[tapTimes.length - 1] - tapTimes[0]) / (tapTimes.length - 1);

    setBpm(60000 / avgInterval);
}

tapBtn.addEventListener("click", tapTempo);