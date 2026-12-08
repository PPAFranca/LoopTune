// Written with help from Claude (Anthropic), per CS50's rules on citing AI.


const LOOKAHEAD_SECONDS = 0.1; // How far ahead to schedule audio (in seconds)
const TICK_INTERVAL_MS = 25; // How often to check for new notes to schedule (in milliseconds)
const LATE_TOLERANCE_SECONDS = 0.02; // How late a note can be before it's considered "late" (in seconds)

// Click shape: a short burst that jumps to full volume and then fades
const CLICK_SECONDS = 0.03;
const ATTACK_SECONDS = 0.002;

// One voice per kind of click. Pitch and loudness are the only differences (decision 3).
const VOICES = {
    accent: { frequency: 1600, peak: 0.6 },
    beat:   { frequency: 1000, peak: 0.45 },
    sub:    { frequency: 800,  peak: 0.2 },
};

export function createScheduler({ now, getSettings, onSlot }) { 
    let running = false;
    let timerId = null;
    let nextBeatStart = 0; // The time (in seconds) when the next beat starts
    let beatStart = 0; // The time (in seconds) when the current beat starts
    let slotIndex = 0; // Next slot of the current beat (0 is the beat itself)
    let snapshot = null; // settings of the current beat, read once when it began
    let beatInGroup = 0; // The index of the current beat in the group (0 is the accented beat)
    let lastAccentEvery = null; // accentEvery of the previous beat, null before the first
    let beatNumber = 0; // Beats scheduled since start, counted from 0

    function nextSlotTime() {
        if (slotIndex === 0) {
            return nextBeatStart;
        }
        return beatStart + slotIndex * snapshot.slotDuration;
    }

    function beginBeat() {
        const settings = getSettings();
        if (settings.accentEvery !== lastAccentEvery) {
            beatInGroup = 0;
            lastAccentEvery = settings.accentEvery;
        }
        const beatDuration = 60 / settings.bpm;
        const slotCount = settings.pattern.length;
        beatStart = nextBeatStart;
        snapshot = {
            pattern: settings.pattern,
            slotCount: slotCount,
            beatDuration: beatDuration,
            slotDuration: beatDuration / slotCount,
            accentEvery: settings.accentEvery,
            accented: settings.accentEvery > 0 && beatInGroup === 0,
            beatInGroup: beatInGroup,
        };
    }

    function endBeat() {
        slotIndex = 0;
        nextBeatStart = beatStart + snapshot.beatDuration;
        if (snapshot.accentEvery > 0) {
            beatInGroup = (beatInGroup + 1) % snapshot.accentEvery;
        } else {
            beatInGroup = 0;
        }
        beatNumber += 1;
    }

    function tick() {
        if (!running) return;
        const currentTime = now();
        const horizon = currentTime + LOOKAHEAD_SECONDS;
        while (nextSlotTime() < horizon) {
            if (slotIndex === 0) {
                beginBeat();
            }
            const time = beatStart + slotIndex * snapshot.slotDuration;
            // Written with help from Claude (Anthropic), per CS50's rules on citing AI.
            // Before: if (snapshot.pattern[slotIndex] === "1" && time >= currentTime - LATE_TOLERANCE_SECONDS) {
            // onSlot now fires for EVERY slot (so the beat dots can follow rests too).
            // "audible" keeps the old condition: only slots marked "1" and not too late make a sound.
            const audible = snapshot.pattern[slotIndex] === "1" && time >= currentTime - LATE_TOLERANCE_SECONDS;
            let kind = "sub";
            if (slotIndex === 0) {
                kind = snapshot.accented ? "accent" : "beat";
            }
            // Before: onSlot({ time, kind, maxDuration: snapshot.slotDuration, beat: beatNumber, slot: slotIndex });
            onSlot({
                time,
                kind,
                audible,
                maxDuration: snapshot.slotDuration,
                beat: beatNumber,
                slot: slotIndex,
                beatInGroup: snapshot.beatInGroup,
            });
            slotIndex += 1;
            if (slotIndex === snapshot.slotCount) {
                endBeat();
            }
        }
        timerId = setTimeout(tick, TICK_INTERVAL_MS);
    }

    function start(firstTime) {
        clearTimeout(timerId);
        running = true;
        nextBeatStart = firstTime;
        slotIndex = 0;
        beatInGroup = 0;
        lastAccentEvery = null;
        beatNumber = 0;
        tick();
    }

    function stop() {
        running = false;
        clearTimeout(timerId);
        timerId = null;
    }

    return { start, stop };
}

export function playClick(context, destination, time, kind, maxDuration) {
    const voice = VOICES[kind];
    const duration = Math.min(CLICK_SECONDS, maxDuration);
    const osc = context.createOscillator();
    const gainNode = context.createGain();
    osc.type = "square";
    osc.frequency.value = voice.frequency;
    gainNode.gain.setValueAtTime(0, time);
    gainNode.gain.linearRampToValueAtTime(voice.peak, time + ATTACK_SECONDS);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gainNode).connect(destination);
    osc.addEventListener("ended", () => {
        osc.disconnect();
        gainNode.disconnect();
    });
    osc.start(time);
    osc.stop(time + duration + 0.01);
}