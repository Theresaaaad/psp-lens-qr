import qrcode from "./vendor/qrcode.mjs";
import {
  DEFAULTS,
  LIMITS,
  PrescriptionError,
  encodeToken,
  parseDiopter,
  summarize,
  validatePrescription,
} from "./psp-codec.js";

const $ = (selector) => document.querySelector(selector);

const inputs = {
  leftSph: $("#left-sph"),
  leftCyl: $("#left-cyl"),
  leftAxis: $("#left-axis"),
  rightSph: $("#right-sph"),
  rightCyl: $("#right-cyl"),
  rightAxis: $("#right-axis"),
  serial: $("#serial"),
};

const els = {
  form: $("#prescription-form"),
  resetButton: $("#reset-form"),
  saveButton: $("#save-png"),
  copyButton: $("#copy-token"),
  status: $("#status"),
  canvas: $("#qr-canvas"),
  qrFrame: $("#qr-frame"),
  placeholder: $("#qr-placeholder"),
  placeholderText: $("#qr-placeholder-text"),
  spinner: $("#qr-spinner"),
  summary: $("#summary"),
  qrMeta: $("#qr-meta"),
  plaintext: $("#plaintext-output"),
  token: $("#token-output"),
  payloadMeta: $("#payload-meta"),
};

const eyes = {
  left: {
    name: "左眼",
    cyl: inputs.leftCyl,
    axis: inputs.leftAxis,
  },
  right: {
    name: "右眼",
    cyl: inputs.rightCyl,
    axis: inputs.rightAxis,
  },
};

const errorFields = [
  ["左眼球镜", inputs.leftSph],
  ["左眼柱镜", inputs.leftCyl],
  ["左眼轴位", inputs.leftAxis],
  ["右眼球镜", inputs.rightSph],
  ["右眼柱镜", inputs.rightCyl],
  ["右眼轴位", inputs.rightAxis],
  ["镜片序列号", inputs.serial],
];

let debounceTimer = null;
let revision = 0;
let current = null;

function inputWrap(input) {
  return input.closest(".input-wrap");
}

function readInputs() {
  return Object.fromEntries(
    Object.entries(inputs).map(([key, input]) => [key, input.value]),
  );
}

function setActionsEnabled(enabled) {
  els.saveButton.disabled = !enabled;
  els.copyButton.disabled = !enabled;
}

function setStatus(message, tone = "info") {
  els.status.textContent = message;
  els.status.classList.remove("is-ok", "is-error", "is-loading");
  if (tone !== "info") els.status.classList.add(`is-${tone}`);
}

function clearFieldErrors() {
  for (const input of Object.values(inputs)) {
    input.removeAttribute("aria-invalid");
    inputWrap(input)?.classList.remove("is-invalid");
  }
}

function markFieldError(input) {
  input.setAttribute("aria-invalid", "true");
  inputWrap(input)?.classList.add("is-invalid");
}

function showPlaceholder(text, { loading = false } = {}) {
  els.canvas.hidden = true;
  els.placeholder.hidden = false;
  els.placeholderText.textContent = text;
  els.spinner.hidden = !loading;
}

function clearOutput(message) {
  current = null;
  setActionsEnabled(false);
  showPlaceholder(message);
  els.summary.textContent = "—";
  els.plaintext.textContent = "—";
  els.token.textContent = "—";
  els.payloadMeta.textContent = "—";
  els.qrMeta.textContent = "等待有效输入";
}

function syncAxisState(eyeKey) {
  const eye = eyes[eyeKey];
  let cylinderQuarters;
  try {
    cylinderQuarters = parseDiopter(
      eye.cyl.value,
      `${eye.name}柱镜`,
      LIMITS.cylinder.min,
      LIMITS.cylinder.max,
    );
  } catch {
    return;
  }

  const wrap = inputWrap(eye.axis);
  if (cylinderQuarters === 0) {
    eye.axis.value = "0";
    eye.axis.disabled = true;
    wrap?.classList.add("is-disabled");
  } else {
    eye.axis.disabled = false;
    wrap?.classList.remove("is-disabled");
  }
}

function hidePlaceholder() {
  els.placeholder.hidden = true;
  els.canvas.hidden = false;
}

function drawQr(token, summaryText) {
  const qr = qrcode(0, "Q");
  qr.addData(token, "Byte");
  qr.make();

  const moduleCount = qr.getModuleCount();
  const quietZone = 4;
  const totalModules = moduleCount + quietZone * 2;
  // Aim for a ~700px download while keeping every module on a whole pixel.
  const scale = Math.max(8, Math.floor(700 / totalModules));
  const size = totalModules * scale;
  const canvas = els.canvas;
  const context = canvas.getContext("2d");

  canvas.width = size;
  canvas.height = size;
  context.imageSmoothingEnabled = false;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);
  context.fillStyle = "#0b1526";

  for (let row = 0; row < moduleCount; row += 1) {
    for (let col = 0; col < moduleCount; col += 1) {
      if (!qr.isDark(row, col)) continue;
      context.fillRect(
        (col + quietZone) * scale,
        (row + quietZone) * scale,
        scale,
        scale,
      );
    }
  }

  const version = (moduleCount - 17) / 4;
  els.qrMeta.textContent = `版本 ${version} · Q 级纠错`;
  els.canvas.setAttribute("aria-label", `二维码：${summaryText}`);
  hidePlaceholder();
}

function fieldForMessage(message) {
  return errorFields.find(([prefix]) => message.includes(prefix))?.[1] ?? null;
}

function showError(error) {
  clearFieldErrors();
  const message = error?.message || String(error);
  const field = fieldForMessage(message);
  if (field) markFieldError(field);
  clearOutput("请先修正输入");

  if (error instanceof PrescriptionError) {
    setStatus(
      field ? `输入有误：${message}` : `生成失败：${message}`,
      "error",
    );
  } else {
    setStatus(`生成失败：${message}`, "error");
  }
}

function defaultFilename(prescription) {
  const signed = (quarters) => {
    if (quarters === 0) return "0.00";
    const value = quarters / 4;
    return `${value > 0 ? "+" : ""}${value.toFixed(2)}`;
  };

  const parts = ["PSP_Lens_QR", `L${signed(prescription.leftSphQ)}`];
  if (prescription.leftCylQ !== 0) {
    parts.push(
      `LC${signed(prescription.leftCylQ)}x${prescription.leftAxis}`,
    );
  }
  parts.push(`R${signed(prescription.rightSphQ)}`);
  if (prescription.rightCylQ !== 0) {
    parts.push(
      `RC${signed(prescription.rightCylQ)}x${prescription.rightAxis}`,
    );
  }
  parts.push(prescription.serial);
  return `${parts.join("_")}.png`;
}

async function generateNow() {
  clearTimeout(debounceTimer);
  debounceTimer = null;
  const ownRevision = ++revision;

  setActionsEnabled(false);
  clearFieldErrors();

  let prescription;
  try {
    prescription = validatePrescription(readInputs());
  } catch (error) {
    if (ownRevision === revision) showError(error);
    return;
  }

  setStatus("正在生成二维码…", "loading");

  let result;
  try {
    result = await encodeToken(prescription);
  } catch (error) {
    if (ownRevision === revision) showError(error);
    return;
  }

  if (ownRevision !== revision) return;

  const summaryText = summarize(prescription);
  current = { prescription, ...result };

  drawQr(result.token, summaryText);
  els.summary.textContent = summaryText;
  els.plaintext.textContent = result.plaintext;
  els.token.textContent = result.token;
  els.payloadMeta.textContent = `${result.paddedLength} 字节密文 · ${result.token.length} 字符 Base64`;
  els.canvas.hidden = false;
  setActionsEnabled(true);
  setStatus("二维码已生成并更新。", "ok");
}

function scheduleUpdate() {
  revision += 1;
  setActionsEnabled(false);
  setStatus("正在更新二维码…", "loading");
  clearTimeout(debounceTimer);
  debounceTimer = window.setTimeout(() => {
    generateNow();
  }, 180);
}

function handleInput(event) {
  if (event.target === inputs.leftCyl) syncAxisState("left");
  if (event.target === inputs.rightCyl) syncAxisState("right");
  scheduleUpdate();
}

function resetToDefaults() {
  for (const [key, input] of Object.entries(inputs)) {
    input.value = DEFAULTS[key];
  }
  clearFieldErrors();
  syncAxisState("left");
  syncAxisState("right");
  generateNow();
}

function savePng() {
  if (!current) return;
  const filename = defaultFilename(current.prescription);
  const link = document.createElement("a");
  link.download = filename;
  link.href = els.canvas.toDataURL("image/png");
  document.body.append(link);
  link.click();
  link.remove();
  setStatus(`已保存 PNG：${filename}`, "ok");
}

function fallbackCopy(text) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.top = "-1000px";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  textarea.remove();
  return copied;
}

async function copyToken() {
  if (!current) return;
  let copied = false;

  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(current.token);
      copied = true;
    } catch {
      copied = false;
    }
  }
  if (!copied) copied = fallbackCopy(current.token);

  if (copied) {
    setStatus("二维码内容已复制到剪贴板。", "ok");
  } else {
    setStatus("复制失败，请展开“技术信息”手动复制。", "error");
  }
}

inputs.serial.addEventListener("blur", () => {
  const normalized = inputs.serial.value.trim().toUpperCase();
  if (inputs.serial.value !== normalized) {
    inputs.serial.value = normalized;
    scheduleUpdate();
  }
});

for (const input of Object.values(inputs)) {
  input.addEventListener("input", handleInput);
}

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  generateNow();
});

els.resetButton.addEventListener("click", resetToDefaults);
els.saveButton.addEventListener("click", savePng);
els.copyButton.addEventListener("click", copyToken);

syncAxisState("left");
syncAxisState("right");
generateNow();
