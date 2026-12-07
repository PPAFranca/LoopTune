// Written with help from Claude (Anthropic), per CS50's rules on citing AI.

import { createScheduler, playClick } from "./scheduler.js";
import { clamp } from "./shared.js";

const MIN_BPM = 30;
const MAX_BPM = 300;
const START_DELAY_SECONDS = 0.05;
const STOP_FADE_SECONDS = 0.005;
const BUS_CLEANUP_MS = 300; // How long Stop waits before it disconnects the old bus (milliseconds).

const tempoInput = document.getElementById("tempo-input");
const tempoRange = document.getElementById("tempo-range");
const tempoReadout = document.getElementById("tempo-readout");
const playBtn = document.getElementById("play-btn");
const beatSelect = document.getElementById("beat");
const subdivisionRadios = Array.from(document.querySelectorAll('input[name="subdivision"]'));

let bpm = 100;
let pattern = "1";
let accentEvery = 0;
let playing = false;
let startAttempt = 0;
let context;
let bus = null;
let debugKinds = ""; // DEBUG-M4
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

function onSlot({ time, kind, maxDuration }) {
    if (!bus) return;
    debugKinds = (debugKinds + kind[0].toUpperCase()).slice(-16); // DEBUG-M4
    console.log("DEBUG-M4", debugKinds, "n", accentEvery); // DEBUG-M4
    playClick(context, bus, time, kind, maxDuration);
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
        debugKinds = ""; // DEBUG-M4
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
}

for (const radio of subdivisionRadios) {
    radio.addEventListener("change", () => {
        setPattern(radio.dataset.pattern);
    });
}
