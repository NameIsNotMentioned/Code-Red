// Arc Reactor Energy Panel Logic
// Pure vanilla JS: handles validation, real-time updates, and event logging.

const targetOutputInput = document.getElementById("targetOutput");
const targetOutputSlider = document.getElementById("targetOutputSlider");
const targetOutputError = document.getElementById("targetOutputError");

const coolantLevelSlider = document.getElementById("coolantLevel");
const coolantLabel = document.getElementById("coolantLabel");

const currentOutputBar = document.getElementById("currentOutputBar");
const currentOutputLabel = document.getElementById("currentOutputLabel");

const thermalLoadBar = document.getElementById("thermalLoadBar");
const thermalLoadLabel = document.getElementById("thermalLoadLabel");

const stabilityReadout = document.getElementById("stabilityReadout");
const runtimeReadout = document.getElementById("runtimeReadout");

const arcCore = document.getElementById("arcCore");
const corePercentLabel = document.getElementById("corePercentLabel");

const emergencyModeCheckbox = document.getElementById("emergencyMode");

const reactorStatusBadge = document.getElementById("reactorStatusBadge");
const reactorStatusText = document.getElementById("reactorStatusText");
const footerStatus = document.getElementById("footerStatus");

const eventLog = document.getElementById("eventLog");
const clearLogBtn = document.getElementById("clearLogBtn");
const shutdownBtn = document.getElementById("shutdownBtn");
const controlForm = document.getElementById("controlForm");

// Energy allocation UI
const totalEnergyValue = document.getElementById("totalEnergyValue");
const usedEnergyValue = document.getElementById("usedEnergyValue");
const remainingEnergyValue = document.getElementById("remainingEnergyValue");
const energyBalanceFill = document.getElementById("energyBalanceFill");
const allocationError = document.getElementById("allocationError");
const allocationRows = document.getElementById("allocationRows");
const resetAllocationBtn = document.getElementById("resetAllocationBtn");
const optimizeAllocationBtn = document.getElementById("optimizeAllocationBtn");

// --- Helper functions ------------------------------------------------------

function createRollingCounter(containerEl, { digits = 3, height = 22, fontSize = 18 } = {}) {
  if (!containerEl) return null;

  containerEl.innerHTML = "";

  const counter = document.createElement("span");
  counter.className = "counter-counter";
  counter.style.setProperty("--counter-height", `${height}px`);
  counter.style.fontSize = `${fontSize}px`;

  const gradients = document.createElement("span");
  gradients.className = "counter-gradients";

  const state = {
    digits,
    height,
    // For each digit column we keep an integer "position" in an infinite scroll.
    positions: Array.from({ length: digits }, () => 0),
    stacks: []
  };

  for (let i = 0; i < digits; i++) {
    const digitCol = document.createElement("span");
    digitCol.className = "counter-digit";

    const stack = document.createElement("span");
    stack.className = "counter-stack";

    // Repeat 0-9 twice so we can scroll through wrap transitions cleanly.
    const numbers = [];
    for (let r = 0; r < 2; r++) {
      for (let n = 0; n < 10; n++) {
        const num = document.createElement("span");
        num.className = "counter-number";
        num.textContent = String(n);
        numbers.push(num);
      }
    }
    numbers.forEach((n) => stack.appendChild(n));

    digitCol.appendChild(stack);
    counter.appendChild(digitCol);
    state.stacks.push(stack);
  }

  containerEl.appendChild(counter);
  containerEl.appendChild(gradients);

  function setValue(value) {
    const clamped = clamp(Math.round(value), 0, 999);
    const str = String(clamped).padStart(state.digits, "0");

    for (let i = 0; i < state.digits; i++) {
      const desiredDigit = Number(str[i]);
      const currentPos = state.positions[i];
      const currentDigit = ((currentPos % 10) + 10) % 10;

      // Choose shortest roll direction (same logic as your motion component).
      let offset = (10 + desiredDigit - currentDigit) % 10;
      if (offset > 5) offset -= 10;

      state.positions[i] = currentPos + offset;
      const translateY = -state.positions[i] * state.height;
      state.stacks[i].style.transform = `translateY(${translateY}px)`;
    }
  }

  // Initialize at 0
  setValue(0);
  return { setValue };
}

function logEvent(message, tag = "INFO") {
  if (!eventLog) return;
  const li = document.createElement("li");

  const timeSpan = document.createElement("span");
  timeSpan.className = "log-time";
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  timeSpan.textContent = `${hh}:${mm}:${ss}`;

  const msgWrapper = document.createElement("span");
  msgWrapper.className = "log-message";
  const tagSpan = document.createElement("span");
  tagSpan.className = "log-tag";
  tagSpan.textContent = `[${tag}] `;
  const textSpan = document.createElement("span");
  textSpan.textContent = message;
  msgWrapper.appendChild(tagSpan);
  msgWrapper.appendChild(textSpan);

  li.appendChild(timeSpan);
  li.appendChild(msgWrapper);
  eventLog.prepend(li);
}

function setStatus(status, tone) {
  // tone: "idle" | "normal" | "warning" | "critical"
  reactorStatusText.textContent = status;
  footerStatus.textContent = status;

  reactorStatusBadge.style.background = "rgba(15, 23, 42, 0.9)";
  reactorStatusBadge.style.borderColor = "rgba(148, 163, 184, 0.6)";

  const dot = reactorStatusBadge.querySelector(".status-dot");
  dot.style.boxShadow = "none";

  if (tone === "normal") {
    reactorStatusBadge.style.background = "rgba(22, 163, 74, 0.12)";
    reactorStatusBadge.style.borderColor = "rgba(74, 222, 128, 0.6)";
    dot.style.background = "#22c55e";
    dot.style.boxShadow = "0 0 14px rgba(34, 197, 94, 0.9)";
  } else if (tone === "warning") {
    reactorStatusBadge.style.background = "rgba(245, 158, 11, 0.16)";
    reactorStatusBadge.style.borderColor = "rgba(251, 191, 36, 0.8)";
    dot.style.background = "#facc15";
    dot.style.boxShadow = "0 0 14px rgba(250, 204, 21, 0.9)";
  } else if (tone === "critical") {
    reactorStatusBadge.style.background = "rgba(220, 38, 38, 0.18)";
    reactorStatusBadge.style.borderColor = "rgba(248, 113, 113, 0.9)";
    dot.style.background = "#ef4444";
    dot.style.boxShadow = "0 0 16px rgba(248, 113, 113, 0.95)";
  } else {
    dot.style.background = "#22c55e";
    dot.style.boxShadow = "0 0 8px rgba(34, 197, 94, 0.7)";
  }
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function sum(values) {
  return values.reduce((acc, v) => acc + v, 0);
}

function updateCoolantLabel() {
  const value = Number(coolantLevelSlider.value);
  coolantLabel.textContent = `${value}%`;
}

// --- Energy allocation logic -----------------------------------------------

const TOTAL_ENERGY_UNITS = 100;
const ENERGY_STEP = 1;

const recommended = {
  propulsion: 35,
  defense: 25,
  navigation: 20,
  communication: 20
};

const defaultAllocations = {
  propulsion: 25,
  defense: 15,
  navigation: 10,
  communication: 10
};

const allocationState = { ...defaultAllocations };

function computeEfficiency(subsystem, units) {
  const rec = recommended[subsystem] ?? 20;
  if (units <= 0) return 0;
  if (units <= rec) return clamp((units / rec) * 100, 0, 100);

  // Above recommended, diminishing returns / inefficiency penalty.
  const over = units - rec;
  const penalty = over * 2.2; // tune: 2.2% per unit over recommended
  return clamp(100 - penalty, 0, 100);
}

function subsystemStatusFromEfficiency(eff, units) {
  if (units === 0) return { label: "Standby", tone: "idle" };
  if (eff >= 80) return { label: "Optimal", tone: "normal" };
  if (eff >= 50) return { label: "Degraded", tone: "warning" };
  return { label: "Critical", tone: "critical" };
}

function setAllocationError(message) {
  if (!allocationError) return;
  allocationError.textContent = message || "";
}

function renderAllocationUI() {
  if (!allocationRows) return;

  const used = sum(Object.values(allocationState));
  const remaining = TOTAL_ENERGY_UNITS - used;

  if (totalEnergyValue) totalEnergyValue.textContent = String(TOTAL_ENERGY_UNITS);
  if (usedEnergyValue) usedEnergyValue.textContent = String(used);
  if (remainingEnergyValue) remainingEnergyValue.textContent = String(remaining);

  if (energyBalanceFill) {
    energyBalanceFill.style.width = `${clamp((used / TOTAL_ENERGY_UNITS) * 100, 0, 100)}%`;
  }

  // Update each row
  const rows = allocationRows.querySelectorAll(".alloc-row");
  rows.forEach((row) => {
    const key = row.getAttribute("data-subsystem");
    if (!key) return;
    const units = allocationState[key] ?? 0;

    const input = row.querySelector(".alloc-input");
    const decBtn = row.querySelector('.alloc-btn[data-action="dec"]');
    const incBtn = row.querySelector('.alloc-btn[data-action="inc"]');

    if (input && document.activeElement !== input) {
      input.value = String(units);
    }

    if (decBtn) decBtn.disabled = units <= 0;
    if (incBtn) incBtn.disabled = remaining <= 0;

    const eff = Math.round(computeEfficiency(key, units));
    const effEl = document.getElementById(`eff-${key}`);
    if (effEl) effEl.textContent = `${eff}%`;

    const meter = document.getElementById(`meter-${key}`);
    if (meter) meter.style.width = `${clamp(eff, 0, 100)}%`;

    const status = subsystemStatusFromEfficiency(eff, units);
    const statusEl = document.getElementById(`status-${key}`);
    if (statusEl) statusEl.textContent = status.label;

    row.classList.remove("is-warning", "is-critical");
    if (status.tone === "warning") row.classList.add("is-warning");
    if (status.tone === "critical") row.classList.add("is-critical");
  });

  // Global validation: never allow used > total (should be prevented by logic)
  if (used > TOTAL_ENERGY_UNITS) {
    setAllocationError("Over-allocation detected. Reduce subsystem energy to continue.");
  } else if (remaining === 0) {
    setAllocationError("All energy allocated. Reduce any subsystem to free remaining units.");
  } else {
    setAllocationError("");
  }
}

function trySetSubsystem(key, nextUnits, { source = "input" } = {}) {
  const current = allocationState[key] ?? 0;
  const cleaned = clamp(Math.floor(Number(nextUnits) || 0), 0, TOTAL_ENERGY_UNITS);

  // Compute remaining excluding current subsystem to validate.
  const usedWithout = sum(
    Object.entries(allocationState)
      .filter(([k]) => k !== key)
      .map(([, v]) => v)
  );
  const maxAllowed = TOTAL_ENERGY_UNITS - usedWithout;

  if (cleaned > maxAllowed) {
    // Reject change: prevents over-allocation.
    allocationState[key] = maxAllowed;
    setAllocationError(`Cannot allocate beyond ${TOTAL_ENERGY_UNITS} total units (over-allocation prevented).`);

    if (source !== "silent") {
      logEvent(`Blocked over-allocation attempt for ${key}.`, "ERROR");
    }
  } else {
    allocationState[key] = cleaned;
  }

  if (allocationState[key] !== current && source !== "silent") {
    logEvent(`Energy set: ${key}=${allocationState[key]}u.`, "ENERGY");
  }

  renderAllocationUI();
}

function optimizeAllocations() {
  // Greedy move toward recommended while respecting remaining energy.
  const keys = Object.keys(recommended);
  // Start by clamping any overages (shouldn't exist) then fill deficits
  keys.forEach((k) => {
    trySetSubsystem(k, allocationState[k], { source: "silent" });
  });

  let used = sum(Object.values(allocationState));
  let remaining = TOTAL_ENERGY_UNITS - used;

  // Fill deficits up to recommended
  for (const k of keys) {
    if (remaining <= 0) break;
    const deficit = Math.max(0, recommended[k] - allocationState[k]);
    const add = Math.min(deficit, remaining);
    allocationState[k] += add;
    remaining -= add;
  }

  // If still remaining, distribute to propulsion/defense first (common priority)
  const priority = ["propulsion", "defense", "navigation", "communication"];
  let idx = 0;
  while (remaining > 0) {
    const k = priority[idx % priority.length];
    allocationState[k] += 1;
    remaining -= 1;
    idx += 1;
  }

  logEvent("Optimization applied: allocations balanced within total energy.", "ENERGY");
  renderAllocationUI();
}

function updateGauges(targetOutput, coolant, emergencyEnabled) {
  // Current output chases target output with a small offset.
  const adjustedTarget = emergencyEnabled ? targetOutput : Math.min(targetOutput, 100);
  currentOutputBar.style.width = `${clamp(adjustedTarget, 0, 150)}%`;
  currentOutputLabel.textContent = `${Math.round(adjustedTarget)}%`;

  // Circular dial around sigma.png: map 0–150% to a full 360° sweep.
  if (arcCore) {
    const clamped = clamp(adjustedTarget, 0, 150);
    const sweep = (clamped / 150) * 360; // 0..360
    const angle = sweep - 90; // start at top
    arcCore.style.setProperty("--output-sweep", `${sweep}deg`);
    arcCore.style.setProperty("--output-angle", `${angle}deg`);
  }
  if (corePercentLabel) {
    // The rolling counter itself is wired below via corePercentCounter.
  }
  if (typeof corePercentCounter !== "undefined" && corePercentCounter) {
    corePercentCounter.setValue(clamp(adjustedTarget, 0, 150));
  }

  // Thermal load rises with output and drops with coolant.
  const thermalBase = adjustedTarget * 3; // base temperature component
  const coolantEffect = (100 - coolant) * 1.2;
  const thermal = clamp(thermalBase + coolantEffect, 20, 420);

  const thermalPercent = clamp((thermal / 420) * 100, 0, 100);
  thermalLoadBar.style.width = `${thermalPercent}%`;
  thermalLoadLabel.textContent = `${Math.round(thermal)}°C`;

  // Stability and runtime (simple derived metrics).
  let stability = clamp(120 - adjustedTarget - coolantEffect / 5, 5, 100);
  if (thermal > 360) stability -= 15;
  stability = clamp(stability, 0, 100);
  stabilityReadout.textContent = `${Math.round(stability)}%`;

  const runtimeMinutes = clamp((coolant / 100) * (150 - adjustedTarget), 0, 240);
  runtimeReadout.textContent = `${Math.round(runtimeMinutes)} min`;

  // Determine status tone.
  if (adjustedTarget === 0) {
    setStatus("Reactor idle", "idle");
  } else if (thermal < 280 && stability >= 70) {
    setStatus("Output stable", "normal");
  } else if (thermal < 340 && stability >= 45) {
    setStatus("High load, monitor core", "warning");
  } else {
    setStatus("Critical heat! Immediate cooldown required", "critical");
  }
}

function validateTargetOutput(value, emergencyEnabled) {
  if (value === "") {
    targetOutputError.textContent = "Target output is required.";
    return null;
  }

  const num = Number(value);
  if (Number.isNaN(num)) {
    targetOutputError.textContent = "Enter a numeric value.";
    return null;
  }

  const min = 0;
  const max = emergencyEnabled ? 150 : 100;
  if (num < min || num > max) {
    targetOutputError.textContent = emergencyEnabled
      ? `Value must be between ${min} and ${max}% in emergency mode.`
      : `Value must be between ${min} and ${max}% (enable overdrive for higher output).`;
    return null;
  }

  targetOutputError.textContent = "";
  return num;
}

// --- Event wiring ----------------------------------------------------------

// Sync number input and slider both ways.
targetOutputInput.addEventListener("input", () => {
  const emergencyEnabled = emergencyModeCheckbox.checked;
  const value = targetOutputInput.value;
  const numeric = Number(value);
  if (!Number.isNaN(numeric)) {
    targetOutputSlider.value = clamp(numeric, 0, 150);
  }
  validateTargetOutput(value, emergencyEnabled);
});

targetOutputSlider.addEventListener("input", () => {
  const emergencyEnabled = emergencyModeCheckbox.checked;
  const sliderValue = Number(targetOutputSlider.value);
  targetOutputInput.value = String(sliderValue);
  validateTargetOutput(sliderValue, emergencyEnabled);
});

coolantLevelSlider.addEventListener("input", () => {
  updateCoolantLabel();
});

emergencyModeCheckbox.addEventListener("change", () => {
  const state = emergencyModeCheckbox.checked ? "enabled" : "disabled";
  logEvent(`Emergency overdrive ${state}.`, "MODE");
});

controlForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const emergencyEnabled = emergencyModeCheckbox.checked;
  const rawValue = targetOutputInput.value.trim();
  const validTarget = validateTargetOutput(rawValue, emergencyEnabled);
  if (validTarget === null) {
    logEvent("Rejected invalid target output configuration.", "ERROR");
    return;
  }

  const coolant = Number(coolantLevelSlider.value);
  updateGauges(validTarget, coolant, emergencyEnabled);

  logEvent(
    `Applied settings: target=${validTarget}%, coolant=${coolant}%, emergency=${emergencyEnabled ? "ON" : "OFF"}.`,
    "APPLY"
  );
});

shutdownBtn.addEventListener("click", () => {
  targetOutputInput.value = "0";
  targetOutputSlider.value = "0";
  emergencyModeCheckbox.checked = false;
  updateCoolantLabel();
  updateGauges(0, Number(coolantLevelSlider.value), false);
  logEvent("Manual shutdown command executed. Core output set to 0%.", "SYS");
});

clearLogBtn.addEventListener("click", () => {
  eventLog.innerHTML = "";
  logEvent("Event log cleared by operator.", "SYS");
});

// Energy allocation events (event delegation for buttons + inputs)
if (allocationRows) {
  allocationRows.addEventListener("click", (e) => {
    const btn = e.target.closest(".alloc-btn");
    if (!btn) return;

    const row = btn.closest(".alloc-row");
    if (!row) return;
    const key = row.getAttribute("data-subsystem");
    if (!key) return;

    const action = btn.getAttribute("data-action");
    const current = allocationState[key] ?? 0;
    const delta = action === "inc" ? ENERGY_STEP : action === "dec" ? -ENERGY_STEP : 0;
    trySetSubsystem(key, current + delta, { source: "button" });
  });

  allocationRows.addEventListener("input", (e) => {
    const input = e.target.closest(".alloc-input");
    if (!input) return;
    const row = input.closest(".alloc-row");
    if (!row) return;
    const key = row.getAttribute("data-subsystem");
    if (!key) return;

    // Live validation + UI update
    trySetSubsystem(key, input.value, { source: "input" });
  });
}

if (resetAllocationBtn) {
  resetAllocationBtn.addEventListener("click", () => {
    Object.keys(defaultAllocations).forEach((k) => {
      allocationState[k] = defaultAllocations[k];
    });
    logEvent("Energy allocations reset to defaults.", "ENERGY");
    renderAllocationUI();
  });
}

if (optimizeAllocationBtn) {
  optimizeAllocationBtn.addEventListener("click", () => {
    optimizeAllocations();
  });
}

// --- Initial state ---------------------------------------------------------

updateCoolantLabel();

// Rolling counter for the core % label (vanilla JS version of the motion counter)
const corePercentCounter = createRollingCounter(corePercentLabel, { digits: 3, height: 22, fontSize: 18 });
updateGauges(0, Number(coolantLevelSlider.value), false);
renderAllocationUI();
setStatus("Waiting for operator input…", "idle");
logEvent("Console initialized. Reactor in idle state.", "SYS");


