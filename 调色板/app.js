/* ============================
   调色板生成工具 - 核心逻辑
   ============================ */

(function () {
  'use strict';

  // ── DOM References ──
  const dom = {
    colorPicker: document.getElementById('color-picker'),
    colorHex: document.getElementById('color-hex'),
    paletteStrip: document.getElementById('palette-strip'),
    paletteDetails: document.getElementById('palette-details'),
    undoBtn: document.getElementById('btn-undo'),
    redoBtn: document.getElementById('btn-redo'),
    uploadZone: document.getElementById('upload-zone'),
    fileInput: document.getElementById('file-input'),
    extractCanvas: document.getElementById('extract-canvas'),
    extractedColors: document.getElementById('extracted-colors'),
    swatchRow: document.getElementById('swatch-row'),
    applyExtracted: document.getElementById('apply-extracted'),
    exportOutput: document.getElementById('export-output'),
    exportCode: document.getElementById('export-code'),
    previewFrame: document.getElementById('preview-frame'),
    previewHero: document.getElementById('preview-hero'),
    previewCard1: document.getElementById('preview-card-1'),
    previewCard2: document.getElementById('preview-card-2'),
    previewCard3: document.getElementById('preview-card-3'),
    previewFooter: document.getElementById('preview-footer'),
    svgContainer: document.getElementById('svg-export-container'),
  };

  // ── State ──
  let currentMode = 'complementary';
  let currentCVD = 'none';
  let baseColor = '#4A90D9';
  let palette = [];
  let extractedPalette = [];
  let historyStack = [];
  let historyIndex = -1;
  const MAX_HISTORY = 50;

  // ── Color Utilities ──

  function hexToHSL(hex) {
    let r = parseInt(hex.slice(1, 3), 16) / 255;
    let g = parseInt(hex.slice(3, 5), 16) / 255;
    let b = parseInt(hex.slice(5, 7), 16) / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }
    return [h * 360, s * 100, l * 100];
  }

  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    const a = s * Math.min(l, 1 - l);
    const f = n => {
      const k = (n + h / 30) % 12;
      const color = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  }

  function hexToRGB(hex) {
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16),
    };
  }

  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v =>
      Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
    ).join('');
  }

  function luminance(hex) {
    const { r, g, b } = hexToRGB(hex);
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  }

  function isLight(hex) { return luminance(hex) > 0.55; }

  // ── Color Theory Generators ──

  function generatePalette(hex, mode) {
    const [h, s, l] = hexToHSL(hex);
    const colors = [hex];

    switch (mode) {
      case 'complementary':
        colors.push(hslToHex(h + 180, s, l));
        colors.push(hslToHex(h + 180, s, Math.min(l + 15, 90)));
        colors.push(hslToHex(h, s, Math.min(l + 20, 90)));
        colors.push(hslToHex(h, s, Math.max(l - 20, 10)));
        colors.push(hslToHex(h + 180, s, Math.max(l - 15, 10)));
        break;

      case 'analogous':
        for (let i = -2; i <= 2; i++) {
          if (i === 0) continue;
          colors.push(hslToHex(h + i * 30, s, l));
        }
        colors.push(hslToHex(h - 30, s, Math.min(l + 15, 85)));
        colors.push(hslToHex(h + 30, s, Math.max(l - 15, 15)));
        break;

      case 'triadic':
        colors.push(hslToHex(h + 120, s, l));
        colors.push(hslToHex(h + 240, s, l));
        colors.push(hslToHex(h, s, Math.min(l + 20, 90)));
        colors.push(hslToHex(h + 120, s, Math.max(l - 15, 15)));
        colors.push(hslToHex(h + 240, s, Math.min(l + 15, 85)));
        break;

      case 'split':
        colors.push(hslToHex(h + 150, s, l));
        colors.push(hslToHex(h + 210, s, l));
        colors.push(hslToHex(h, s, Math.min(l + 20, 90)));
        colors.push(hslToHex(h + 150, s, Math.max(l - 15, 15)));
        colors.push(hslToHex(h + 210, s, Math.min(l + 15, 85)));
        break;

      case 'tetradic':
        colors.push(hslToHex(h + 90, s, l));
        colors.push(hslToHex(h + 180, s, l));
        colors.push(hslToHex(h + 270, s, l));
        colors.push(hslToHex(h, s, Math.min(l + 20, 90)));
        colors.push(hslToHex(h + 180, s, Math.max(l - 15, 15)));
        break;

      case 'monochromatic':
        for (let i = 1; i <= 5; i++) {
          colors.push(hslToHex(h, Math.max(s - i * 5, 10), Math.min(l + i * 12, 92)));
        }
        colors.push(hslToHex(h, Math.min(s + 10, 100), Math.max(l - 25, 8)));
        colors.pop(); // keep 6 colors
        break;
    }
    return colors.slice(0, 6);
  }

  // ── Color Blindness Simulation (Brettel / Viénot matrices) ──

  const cvdMatrices = {
    none: null,
    protanopia: [
      0.152286, 1.052583, -0.204868,
      0.114503, 0.786281, 0.099216,
      -0.003882, -0.048116, 1.051998
    ],
    deuteranopia: [
      0.367322, 0.860646, -0.227968,
      0.280085, 0.672501, 0.047413,
      -0.011820, 0.042940, 0.968881
    ],
    tritanopia: [
      1.255528, -0.076749, -0.178779,
      -0.078411, 0.930809, 0.147602,
      0.004733, 0.691367, 0.303900
    ],
  };

  function simulateCVD(hex, type) {
    if (type === 'none') return hex;
    const m = cvdMatrices[type];
    if (!m) return hex;
    const { r, g, b } = hexToRGB(hex);
    const nr = Math.round(Math.max(0, Math.min(255, m[0] * r + m[1] * g + m[2] * b)));
    const ng = Math.round(Math.max(0, Math.min(255, m[3] * r + m[4] * g + m[5] * b)));
    const nb = Math.round(Math.max(0, Math.min(255, m[6] * r + m[7] * g + m[8] * b)));
    return rgbToHex(nr, ng, nb);
  }

  function applyCVDToPalette(colors) {
    return colors.map(c => simulateCVD(c, currentCVD));
  }

  // ── History (Undo/Redo) ──

  function pushHistory() {
    const state = { baseColor, mode: currentMode, palette: [...palette] };
    // remove any redo states
    historyStack = historyStack.slice(0, historyIndex + 1);
    historyStack.push(state);
    if (historyStack.length > MAX_HISTORY) historyStack.shift();
    historyIndex = historyStack.length - 1;
    updateHistoryButtons();
  }

  function undo() {
    if (historyIndex <= 0) return;
    historyIndex--;
    restoreState(historyStack[historyIndex]);
  }

  function redo() {
    if (historyIndex >= historyStack.length - 1) return;
    historyIndex++;
    restoreState(historyStack[historyIndex]);
  }

  function restoreState(state) {
    baseColor = state.baseColor;
    currentMode = state.mode;
    palette = [...state.palette];
    dom.colorPicker.value = baseColor;
    dom.colorHex.value = baseColor;
    document.querySelectorAll('.mode-grid .mode-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.mode === currentMode);
    });
    render();
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    dom.undoBtn.disabled = historyIndex <= 0;
    dom.redoBtn.disabled = historyIndex >= historyStack.length - 1;
  }

  // ── Rendering ──

  function render() {
    const displayPalette = applyCVDToPalette(palette);
    renderPaletteStrip(displayPalette);
    renderPaletteDetails(displayPalette);
    renderPreview(displayPalette);
    renderExportIfOpen(displayPalette);
  }

  function renderPaletteStrip(colors) {
    dom.paletteStrip.innerHTML = colors.map(c => `
      <div class="color-block" style="background:${c}" data-color="${c}" title="${c}">
        <span class="label">${c.toUpperCase()}</span>
      </div>
    `).join('');

    // click to copy
    dom.paletteStrip.querySelectorAll('.color-block').forEach(el => {
      el.addEventListener('click', () => {
        navigator.clipboard.writeText(el.dataset.color).then(() => showToast('已复制 ' + el.dataset.color));
      });
    });
  }

  function renderPaletteDetails(colors) {
    dom.paletteDetails.innerHTML = colors.map(c => `
      <div class="palette-detail-chip" data-color="${c}" title="${c}">
        <span class="dot" style="background:${c}"></span>
        <span>${c.toUpperCase()}</span>
      </div>
    `).join('');
  }

  function renderPreview(colors) {
    const [c1, c2, c3, c4, c5, c6] = colors;
    const textOn1 = isLight(c1) ? '#1a1a2e' : '#ffffff';
    const textOnNav = isLight(c1) ? '#333' : '#fff';
    const frame = dom.previewFrame;

    // Navbar
    frame.querySelector('.preview-navbar').style.cssText =
      `background:${c1};color:${textOnNav};`;
    frame.querySelector('.preview-logo').style.cssText =
      `color:${textOnNav};`;
    frame.querySelectorAll('.preview-nav-links span').forEach(s => {
      s.style.cssText = `color:${textOnNav};opacity:.8;`;
    });
    frame.querySelector('.preview-nav-btn').style.cssText =
      `background:${c2};color:${isLight(c2) ? '#333' : '#fff'};border-radius:4px;`;

    // Hero
    dom.previewHero.style.cssText =
      `background:linear-gradient(135deg,${c1},${c2});color:${textOn1};`;
    dom.previewHero.querySelector('h1').style.color = textOn1;
    dom.previewHero.querySelector('p').style.color = textOn1;
    frame.querySelector('.preview-btn-primary').style.cssText =
      `background:${c3};color:${isLight(c3) ? '#333' : '#fff'};`;
    frame.querySelector('.preview-btn-secondary').style.cssText =
      `border-color:${textOn1};color:${textOn1};`;

    // Cards
    [dom.previewCard1, dom.previewCard2, dom.previewCard3].forEach((card, i) => {
      const bgColor = isLight(c4) ? '#f8f9fa' : c4;
      card.style.cssText = `background:${bgColor};border-radius:8px;`;
      card.querySelector('.feature-icon').style.color = colors[(i * 2) % colors.length];
      card.querySelector('h3').style.color = isLight(bgColor) ? c1 : c5;
      card.querySelector('p').style.color = isLight(bgColor) ? '#666' : 'rgba(255,255,255,.6)';
    });

    // Footer
    dom.previewFooter.style.cssText = `background:${c6};color:${isLight(c6) ? '#333' : '#fff'};padding:20px 24px;text-align:center;font-size:12px;opacity:.7;`;
  }

  // ── Export ──

  function renderExportIfOpen(colors) {
    if (dom.exportOutput.style.display === 'none') return;
    const fmt = document.querySelector('.export-btn.active')?.dataset.format || 'css';
    generateExport(fmt, colors);
  }

  const colorNames = ['primary', 'secondary', 'accent', 'surface', 'surfaceDark', 'highlight'];

  function generateExport(format, colors) {
    let code = '';
    colors = colors || applyCVDToPalette(palette);

    if (format === 'css') {
      code = `:root {\n${colors.map((c, i) => `  --color-${colorNames[i]}: ${c};`).join('\n')}\n}`;
    } else if (format === 'scss') {
      code = colors.map((c, i) => `$${colorNames[i]}: ${c};`).join('\n');
    } else if (format === 'svg') {
      const cw = 600, ch = 100;
      const sw = cw / colors.length;
      code = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cw} ${ch}" width="${cw}" height="${ch}">\n`;
      code += colors.map((c, i) =>
        `  <rect x="${i * sw}" y="0" width="${sw}" height="${ch}" fill="${c}"/>\n  <text x="${i * sw + sw / 2}" y="${ch / 2 + 4}" font-size="9" font-family="monospace" fill="#fff" text-anchor="middle">${c}</text>`
      ).join('\n');
      code += '\n</svg>';
    }
    dom.exportCode.textContent = code;
  }

  // ── Image Palette Extraction ──

  function extractColorsFromImage(file) {
    const reader = new FileReader();
    reader.onload = function (e) {
      const img = new Image();
      img.onload = function () {
        const canvas = dom.extractCanvas;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const size = 150;
        canvas.width = size;
        canvas.height = size;
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        // K-means-ish simple quantization
        const buckets = {};
        for (let i = 0; i < data.length; i += 16) { // sample every 4th pixel
          const r = Math.round(data[i] / 32) * 32;
          const g = Math.round(data[i + 1] / 32) * 32;
          const b = Math.round(data[i + 2] / 32) * 32;
          const key = `${r},${g},${b}`;
          buckets[key] = (buckets[key] || 0) + 1;
        }

        const sorted = Object.entries(buckets)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 50);

        // Filter out very similar colors, pick up to 6
        const picked = [];
        for (const [key] of sorted) {
          const [r, g, b] = key.split(',').map(Number);
          const hex = rgbToHex(r, g, b);
          const tooClose = picked.some(p => colorDistance(hex, p) < 30);
          if (!tooClose) {
            picked.push(hex);
            if (picked.length >= 6) break;
          }
        }

        extractedPalette = picked;
        showExtractedSwatches(picked);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }

  function colorDistance(a, b) {
    const ar = hexToRGB(a), br = hexToRGB(b);
    return Math.sqrt((ar.r - br.r) ** 2 + (ar.g - br.g) ** 2 + (ar.b - br.b) ** 2);
  }

  function showExtractedSwatches(colors) {
    dom.extractedColors.style.display = 'block';
    dom.swatchRow.innerHTML = colors.map(c =>
      `<div class="swatch" style="background:${c}" title="${c}" data-color="${c}"></div>`
    ).join('');
  }

  // ── Toast ──

  function showToast(msg) {
    let toast = document.querySelector('.toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'toast';
      document.body.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2000);
  }

  // ── Update ──

  function update() {
    palette = generatePalette(baseColor, currentMode);
    pushHistory();
    render();
  }

  // ── Event Listeners ──

  // Color Picker
  dom.colorPicker.addEventListener('input', e => {
    baseColor = e.target.value.toUpperCase();
    dom.colorHex.value = baseColor;
    update();
  });

  dom.colorHex.addEventListener('change', e => {
    let val = e.target.value.trim();
    if (!val.startsWith('#')) val = '#' + val;
    if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
      baseColor = val.toUpperCase();
      dom.colorPicker.value = baseColor;
      dom.colorHex.value = baseColor;
      update();
    } else {
      dom.colorHex.value = baseColor;
    }
  });

  // Mode buttons
  document.querySelectorAll('.mode-grid .mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-grid .mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentMode = btn.dataset.mode;
      update();
    });
  });

  // CVD buttons
  document.querySelectorAll('.cvd-selector .mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.cvd-selector .mode-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentCVD = btn.dataset.cvd;
      render();
    });
  });

  // Upload
  dom.uploadZone.addEventListener('click', () => dom.fileInput.click());
  dom.uploadZone.addEventListener('dragover', e => {
    e.preventDefault();
    dom.uploadZone.classList.add('dragover');
  });
  dom.uploadZone.addEventListener('dragleave', () => dom.uploadZone.classList.remove('dragover'));
  dom.uploadZone.addEventListener('drop', e => {
    e.preventDefault();
    dom.uploadZone.classList.remove('dragover');
    if (e.dataTransfer.files.length) extractColorsFromImage(e.dataTransfer.files[0]);
  });
  dom.fileInput.addEventListener('change', e => {
    if (e.target.files.length) extractColorsFromImage(e.target.files[0]);
  });

  dom.applyExtracted.addEventListener('click', () => {
    if (!extractedPalette.length) return;
    baseColor = extractedPalette[0].toUpperCase();
    dom.colorPicker.value = baseColor;
    dom.colorHex.value = baseColor;
    palette = [...extractedPalette];
    pushHistory();
    // switch to monochromatic-free display
    document.querySelectorAll('.mode-grid .mode-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('[data-mode="complementary"]').classList.add('active');
    currentMode = 'complementary';
    render();
  });

  // Undo / Redo
  dom.undoBtn.addEventListener('click', undo);
  dom.redoBtn.addEventListener('click', redo);

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && e.shiftKey) { e.preventDefault(); redo(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); redo(); }
  });

  // Export buttons
  document.querySelectorAll('.export-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const wasActive = btn.classList.contains('active');
      document.querySelectorAll('.export-btn').forEach(b => b.classList.remove('active'));
      if (wasActive) {
        dom.exportOutput.style.display = 'none';
        return;
      }
      btn.classList.add('active');
      dom.exportOutput.style.display = 'block';
      generateExport(btn.dataset.format);
    });
  });

  document.getElementById('btn-copy').addEventListener('click', () => {
    navigator.clipboard.writeText(dom.exportCode.textContent).then(() => showToast('已复制到剪贴板'));
  });

  // ── Init ──
  update();

})();
