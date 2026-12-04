# LoopTune: TODO

Last updated: 2026-12-04, from the files as they were that day. The pitch pipe tone (Start/Stop with fade) works in Zen and Helium.

## Open decisions

- [ ] Looper mixdown: in the browser (OfflineAudioContext, no new dependency) or on the server (numpy).
- [ ] Language dropdown labels: codes ("en", "pt-BR") or full names ("English", "Português").
- [ ] Language dropdown on phones: visible next to the hamburger (current) or inside the menu.
- [x] Where the shared look-ahead scheduler lives: separate module, scheduler.js.
- [x] Portuguese wording of "take" (currently "gravação").
- [x] "Diapasão" for the pitch pipe: it literally means tuning fork. Check with another Brazilian musician.
- [x] Pitch pipe waveform: triangle (decided in 3d).
- [ ] First-visit note style: from the page language (pt-BR -> Do Re Mi, en -> letters) or always letters.
- [ ] Changing instrument while the tone is playing: keep playing on the new instrument's first string (current behavior, cheapest) or stop.
- [x] Accidental selected (say C♯4): the note select shows "C" while the now-playing line says "C♯4". Keep on purpose or change.
- [x] JS naming: variables are snake_case but functions mix camelCase and snake_case. Pick one before the codebase grows.

## Known bugs

- [x] A4 input, empty field: restores the last valid A4 instead of clamping to 415.
- [x] letterToMidi returns NaN for an unknown letter; callers guard with Number.isFinite.
- [x] Firefox form-state restoration: #a4 (and other fields) could show a different value than the JS state after a soft reload.
- [x] Navbar: current page now gets a visible highlight.
- [x] metronome.html: tempo label no longer has conflicting display classes; beat label uses d-inline-flex.
- [x] package.json: "type": "module" added (eslint.config.js uses export default).
- [x] style.css: stylelint warnings fixed.
- [ ] layout.html: aria-label="Main" and aria-label="Toggle navigation" are hard-coded English. Add keys to both JSON files.
- [ ] requirements.txt: remove dotenv and python-dotenv (the app has no .env on purpose).
- [ ] Check that static/images/subdivisions/1.png to 7.png all exist (broken images otherwise show only the alt text).

## Cleanups

pitchpipe.js
- [x] note_select and octave_select handlers no longer call updateDisplay() after setMidi().
- [x] Redundant Number(...) wraps.
- [x] fullName(midi) parameter shadowing.
- [x] Audio variables moved up with the other state variables.

app.py
- [x] session and os imports removed.
- [x] Trailing space after `from pathlib import Path`.

Templates and translations
- [ ] layout.html: the navbar link list is hand-written; it could loop over FEATURES like index.html does.
- [ ] index.html: tagline is an <h2>; <p class="lead"> would be more semantic (optional).
- [ ] pt-BR tagline capitalizes the tool names mid-sentence ("Diapasão", "Afinador"...); Portuguese normally doesn't.
- [ ] tuner.html and looper.html are placeholders: hard-coded "Hello ..." text and no title block. tuner.js and looper.js are empty.

Citations (CS50 requires citing AI use in comments)
- [x] shared.js, scheduler.js, metronome.js, app.py, layout.html, index.html, pitchpipe.html, metronome.html and style.css have citation comments.
- [x] pitchpipe.js: confirm the functions without a citation comment (populate*, updateDisplay, updateTone, applyInstrument) are fully your own work, or cite them.

## To verify in a browser

- [x] pt-BR: every label on the pitch pipe page translated, no raw keys.
- [x] Navbar below 576px with the menu open (brand, dropdown and hamburger on one row).
- [x] stop_tone: click Start/Stop quickly about ten times.
- [x] Each instrument: first string selected, all open strings listed (ukulele order is G C E A).
- [x] Chromatic: ♭ disabled at A0, ♯ disabled at C8.
- [x] Reference values: A4 = 440.0 Hz, C4 = 261.6, guitar E2 = 82.4, bass E1 = 41.2.
- [x] Firefox soft reload on the pitch pipe: A4 box and sound agree.

## Pitch pipe, still to do

- [x] 3c: updateTone() called from updateDisplay().
- [x] 3d: tone quality.
- [ ] 5: preferences in localStorage (helpers in shared.js, try/catch, validate on load).
- [ ] Final pass: keyboard, narrow window, pt-BR, citations.

## Metronome, still to do

- [ ] Subdivision radios: listen for change and set `pattern` from data-pattern.
- [ ] Beat select (#beat): set `accentEvery`.
- [ ] Tap tempo (#tap-btn).
- [ ] Preferences in localStorage (BPM, subdivision, beat).
- [ ] Verify in a browser: start/stop, tempo change while playing, subdivisions, accent group.

## Tuner and looper

- [ ] Tuner: not started.
- [ ] Looper: not started (see build order in the project notes).