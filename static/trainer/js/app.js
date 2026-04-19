const STORAGE_KEYS = {
    draftConfig: "cardiomind:draft-config",
    presets: "cardiomind:presets",
    session: "cardiomind:session"
};

const DEFAULT_CONFIG = {
    presetName: "Starter Run/Walk",
    warmup: 300,
    run: 60,
    walk: 90,
    rounds: 8,
    cooldown: 240
};

const DEFAULT_PRESETS = [
    { id: "starter", ...DEFAULT_CONFIG },
    {
        id: "quick-start",
        presetName: "Quick Start",
        warmup: 120,
        run: 45,
        walk: 60,
        rounds: 8,
        cooldown: 120
    }
];

const PHASE_LABELS = {
    warmup: "Warmup",
    run: "Run",
    walk: "Walk",
    cooldown: "Cooldown",
    complete: "Complete"
};

const form = document.getElementById("workout-form");
const presetNameInput = document.getElementById("preset-name");
const warmupInput = document.getElementById("warmup-input");
const runInput = document.getElementById("run-input");
const walkInput = document.getElementById("walk-input");
const roundsInput = document.getElementById("rounds-input");
const cooldownInput = document.getElementById("cooldown-input");
const startPauseButton = document.getElementById("start-pause-btn");
const skipButton = document.getElementById("skip-btn");
const resetButton = document.getElementById("reset-btn");
const savePresetButton = document.getElementById("save-preset-btn");
const phaseLabel = document.getElementById("phase-label");
const roundLabel = document.getElementById("round-label");
const timeRemaining = document.getElementById("time-remaining");
const nextLabel = document.getElementById("next-label");
const totalTime = document.getElementById("total-time");
const elapsedTime = document.getElementById("elapsed-time");
const statusLabel = document.getElementById("status-label");
const presetList = document.getElementById("preset-list");
const timerCard = document.getElementById("timer-card");

let draftConfig = normalizeConfig(loadJson(STORAGE_KEYS.draftConfig, DEFAULT_CONFIG), DEFAULT_CONFIG);
let presets = normalizePresets(loadJson(STORAGE_KEYS.presets, DEFAULT_PRESETS));
let activeConfig = { ...draftConfig };
let sequence = buildSequence(activeConfig);
let currentIndex = 0;
let remainingMs = sequence[0]?.durationMs || 0;
let currentDurationMs = sequence[0]?.durationMs || 0;
let phaseStartTime = 0;
let phaseStartRemainingMs = remainingMs;
let timerId = null;
let running = false;
let finished = false;
let audioContext = null;

bootstrap();

function bootstrap() {
    hydrateForm(draftConfig);
    restoreSession();
    attachEvents();
    renderPresets();
    renderTimer();
    registerServiceWorker();
}

function attachEvents() {
    form.addEventListener("input", handleDraftInput);
    startPauseButton.addEventListener("click", toggleStartPause);
    skipButton.addEventListener("click", skipPhase);
    resetButton.addEventListener("click", resetWorkout);
    savePresetButton.addEventListener("click", savePreset);
}

function handleDraftInput() {
    draftConfig = readConfigFromForm();
    persistDraftConfig();

    if (!hasSessionProgress()) {
        applyDraftAsActive();
        renderTimer();
    }
}

function hydrateForm(config) {
    presetNameInput.value = config.presetName;
    warmupInput.value = config.warmup;
    runInput.value = config.run;
    walkInput.value = config.walk;
    roundsInput.value = config.rounds;
    cooldownInput.value = config.cooldown;
}

function readConfigFromForm() {
    return normalizeConfig({
        presetName: (presetNameInput.value || "Custom Workout").trim() || "Custom Workout",
        warmup: warmupInput.value,
        run: runInput.value,
        walk: walkInput.value,
        rounds: roundsInput.value,
        cooldown: cooldownInput.value
    }, DEFAULT_CONFIG);
}

function applyDraftAsActive() {
    activeConfig = { ...draftConfig };
    sequence = buildSequence(activeConfig);
    currentIndex = 0;
    currentDurationMs = sequence[0]?.durationMs || 0;
    remainingMs = currentDurationMs;
    phaseStartRemainingMs = remainingMs;
    running = false;
    finished = false;
    clearTimer();
    statusLabel.textContent = "Ready";
    persistSession();
}

function hasSessionProgress() {
    return finished || currentIndex > 0 || remainingMs !== currentDurationMs || running;
}

function buildSequence(config) {
    const items = [];

    if (config.warmup > 0) {
        items.push({ key: "warmup", round: 0, durationMs: config.warmup * 1000 });
    }

    for (let round = 1; round <= config.rounds; round += 1) {
        items.push({ key: "run", round, durationMs: config.run * 1000 });
        items.push({ key: "walk", round, durationMs: config.walk * 1000 });
    }

    if (config.cooldown > 0) {
        items.push({ key: "cooldown", round: config.rounds, durationMs: config.cooldown * 1000 });
    }

    return items;
}

function toggleStartPause() {
    if (finished) {
        resetWorkout();
        startWorkout();
        return;
    }

    if (running) {
        pauseWorkout();
    } else {
        startWorkout();
    }
}

function startWorkout() {
    if (!sequence.length || finished) {
        return;
    }

    clearTimer();
    running = true;
    phaseStartTime = Date.now();
    phaseStartRemainingMs = remainingMs;
    timerId = window.setInterval(tick, 250);
    statusLabel.textContent = "Running";
    renderTimer();
}

function pauseWorkout() {
    if (!running) {
        return;
    }

    updateRemaining();
    running = false;
    clearTimer();
    statusLabel.textContent = "Paused";
    persistSession();
    renderTimer();
}

function resetWorkout() {
    draftConfig = readConfigFromForm();
    persistDraftConfig();
    applyDraftAsActive();
    renderTimer();
}

function skipPhase() {
    if (finished || !sequence.length) {
        return;
    }

    const wasRunning = running;
    moveToNextPhase();
    if (wasRunning && !finished) {
        startWorkout();
    }
}

function tick() {
    updateRemaining();
    if (remainingMs <= 0) {
        moveToNextPhase();
        if (!finished) {
            startWorkout();
        }
    }
    renderTimer();
}

function updateRemaining() {
    if (!running) {
        return;
    }

    const elapsed = Date.now() - phaseStartTime;
    remainingMs = Math.max(phaseStartRemainingMs - elapsed, 0);
}

function moveToNextPhase() {
    clearTimer();
    running = false;
    currentIndex += 1;

    if (currentIndex >= sequence.length) {
        finished = true;
        currentIndex = Math.max(sequence.length - 1, 0);
        remainingMs = 0;
        currentDurationMs = sequence[currentIndex]?.durationMs || 0;
        statusLabel.textContent = "Complete";
        cueUser();
        persistSession();
        renderTimer();
        return;
    }

    currentDurationMs = sequence[currentIndex].durationMs;
    remainingMs = currentDurationMs;
    phaseStartRemainingMs = remainingMs;
    statusLabel.textContent = "Ready";
    cueUser();
    persistSession();
}

function renderTimer() {
    const current = finished
        ? { key: "complete", round: activeConfig.rounds, durationMs: 0 }
        : sequence[currentIndex];
    const next = sequence[currentIndex + 1];
    const totalMs = sequence.reduce((sum, item) => sum + item.durationMs, 0);
    const elapsedMs = finished
        ? totalMs
        : sequence.slice(0, currentIndex).reduce((sum, item) => sum + item.durationMs, 0) + (currentDurationMs - remainingMs);
    const progress = currentDurationMs ? ((currentDurationMs - remainingMs) / currentDurationMs) * 100 : 100;

    timerCard.className = `timer card phase-${current?.key || "warmup"}`;
    timerCard.style.setProperty("--progress", `${Math.max(0, Math.min(progress, 100))}%`);

    phaseLabel.textContent = PHASE_LABELS[current?.key || "warmup"];
    roundLabel.textContent = current?.key === "warmup"
        ? `Warmup / ${activeConfig.rounds}`
        : current?.key === "cooldown" || finished
            ? `Done / ${activeConfig.rounds}`
            : `${Math.min(current?.round || 0, activeConfig.rounds)} / ${activeConfig.rounds}`;
    timeRemaining.textContent = formatTime(remainingMs);
    totalTime.textContent = formatTime(totalMs);
    elapsedTime.textContent = formatTime(elapsedMs);
    nextLabel.textContent = finished
        ? "Workout complete."
        : next
            ? `Next: ${PHASE_LABELS[next.key]} for ${formatTime(next.durationMs)}`
            : "Final phase in progress";
    startPauseButton.textContent = finished ? "Restart" : running ? "Pause" : "Start";
    skipButton.disabled = finished;

    if (running) {
        persistSession();
    }
}

function savePreset() {
    draftConfig = readConfigFromForm();
    persistDraftConfig();

    const preset = {
        id: slugify(draftConfig.presetName),
        ...draftConfig
    };

    presets = [preset, ...presets.filter((item) => item.id !== preset.id)].slice(0, 10);
    localStorage.setItem(STORAGE_KEYS.presets, JSON.stringify(presets));
    renderPresets();
}

function renderPresets() {
    if (!presets.length) {
        presetList.innerHTML = '<div class="empty">No presets saved yet.</div>';
        return;
    }

    presetList.innerHTML = presets.map((preset) => `
        <article class="preset-item">
            <h3>${escapeHtml(preset.presetName)}</h3>
            <p>Warmup ${formatTime(preset.warmup * 1000)} | Run ${formatTime(preset.run * 1000)} | Walk ${formatTime(preset.walk * 1000)} | Rounds ${preset.rounds} | Cooldown ${formatTime(preset.cooldown * 1000)}</p>
            <div class="preset-actions">
                <button type="button" class="button secondary compact" data-load="${preset.id}">Load</button>
                <button type="button" class="button ghost compact" data-delete="${preset.id}">Delete</button>
            </div>
        </article>
    `).join("");

    presetList.querySelectorAll("[data-load]").forEach((button) => {
        button.addEventListener("click", () => loadPreset(button.dataset.load));
    });

    presetList.querySelectorAll("[data-delete]").forEach((button) => {
        button.addEventListener("click", () => deletePreset(button.dataset.delete));
    });
}

function loadPreset(id) {
    const preset = presets.find((item) => item.id === id);
    if (!preset) {
        return;
    }

    draftConfig = normalizeConfig(preset, DEFAULT_CONFIG);
    hydrateForm(draftConfig);
    persistDraftConfig();
    applyDraftAsActive();
    renderTimer();
}

function deletePreset(id) {
    presets = presets.filter((item) => item.id !== id);
    localStorage.setItem(STORAGE_KEYS.presets, JSON.stringify(presets));
    renderPresets();
}

function restoreSession() {
    const saved = loadJson(STORAGE_KEYS.session, null);
    if (!saved) {
        applyDraftAsActive();
        return;
    }

    activeConfig = normalizeConfig(saved.activeConfig, draftConfig);
    sequence = buildSequence(activeConfig);

    if (!sequence.length) {
        applyDraftAsActive();
        return;
    }

    currentIndex = clamp(saved.currentIndex, 0, sequence.length - 1, 0);
    currentDurationMs = sequence[currentIndex]?.durationMs || 0;
    remainingMs = clamp(saved.remainingMs, 0, currentDurationMs, currentDurationMs);
    phaseStartRemainingMs = remainingMs;
    finished = Boolean(saved.finished);
    running = false;
    statusLabel.textContent = finished ? "Complete" : saved.statusLabel || "Ready";
}

function persistDraftConfig() {
    localStorage.setItem(STORAGE_KEYS.draftConfig, JSON.stringify(draftConfig));
}

function persistSession() {
    localStorage.setItem(STORAGE_KEYS.session, JSON.stringify({
        activeConfig,
        currentIndex,
        remainingMs,
        finished,
        statusLabel: statusLabel.textContent
    }));
}

function clearTimer() {
    if (timerId) {
        window.clearInterval(timerId);
        timerId = null;
    }
}

function cueUser() {
    if ("vibrate" in navigator) {
        navigator.vibrate([120, 70, 120]);
    }

    try {
        audioContext = audioContext || new window.AudioContext();
        if (audioContext.state === "suspended") {
            audioContext.resume().catch(() => {});
        }
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = 740;
        gainNode.gain.value = 0.04;
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 0.16);
    } catch (error) {
        // Audio can be blocked until the user interacts with the page.
    }
}

function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) {
        return;
    }

    window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js?v=2").catch(() => {});
    });
}

function formatTime(ms) {
    const totalSeconds = Math.max(0, Math.round(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function clamp(value, min, max, fallback) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
        return fallback;
    }
    return Math.min(Math.max(parsed, min), max);
}

function slugify(value) {
    return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || `preset-${Date.now()}`;
}

function loadJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
        return fallback;
    }
}

function normalizeConfig(raw, fallback) {
    const source = raw && typeof raw === "object" ? raw : fallback;
    return {
        presetName: typeof source.presetName === "string" && source.presetName.trim()
            ? source.presetName.trim()
            : fallback.presetName,
        warmup: clamp(source.warmup, 0, 1800, fallback.warmup),
        run: clamp(source.run, 5, 1800, fallback.run),
        walk: clamp(source.walk, 5, 1800, fallback.walk),
        rounds: clamp(source.rounds, 1, 50, fallback.rounds),
        cooldown: clamp(source.cooldown, 0, 1800, fallback.cooldown)
    };
}

function normalizePresets(raw) {
    if (!Array.isArray(raw)) {
        return DEFAULT_PRESETS.map((preset) => ({ ...preset }));
    }

    return raw
        .map((preset) => {
            const config = normalizeConfig(preset, DEFAULT_CONFIG);
            return {
                id: typeof preset?.id === "string" && preset.id ? preset.id : slugify(config.presetName),
                ...config
            };
        })
        .slice(0, 10);
}

function escapeHtml(value) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}
