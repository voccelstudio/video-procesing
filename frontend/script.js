const API_BASE = "";

let currentInfo = null;

function showError(msg) {
    const el = document.getElementById("error");
    el.textContent = msg;
    el.classList.remove("hidden");
}

function hideError() {
    document.getElementById("error").classList.add("hidden");
}

function showStatus(msg, type = "loading") {
    const el = document.getElementById("status");
    el.className = `status ${type}`;
    if (type === "loading") {
        el.innerHTML = `<span class="spinner"></span> ${msg}`;
    } else {
        el.textContent = msg;
    }
    el.classList.remove("hidden");
}

function hideStatus() {
    document.getElementById("status").classList.add("hidden");
}

function formatDuration(seconds) {
    if (!seconds) return "";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
}

function formatFilesize(bytes) {
    if (!bytes) return "";
    if (bytes < 1024 * 1024) return ` (${(bytes / 1024).toFixed(0)} KB)`;
    return ` (${(bytes / (1024 * 1024)).toFixed(1)} MB)`;
}

async function fetchInfo() {
    hideError();
    hideStatus();

    const url = document.getElementById("urlInput").value.trim();
    if (!url) {
        showError("Pegá una URL de YouTube primero.");
        return;
    }

    if (!/youtu(\.be|be\.com)/.test(url)) {
        showError("La URL no parece ser de YouTube.");
        return;
    }

    const btn = document.getElementById("fetchBtn");
    btn.disabled = true;
    btn.textContent = "Cargando...";
    showStatus("Obteniendo información del video...");

    try {
        const res = await fetch(`${API_BASE}/api/info`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url }),
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Error al obtener info");
        }

        currentInfo = await res.json();
        hideStatus();
        renderPreview(currentInfo);
    } catch (e) {
        hideStatus();
        showError(e.message);
    } finally {
        btn.disabled = false;
        btn.textContent = "Obtener Info";
    }
}

function renderPreview(info) {
    document.getElementById("thumbnail").src = info.thumbnail;
    document.getElementById("videoTitle").textContent = info.title;
    document.getElementById("videoUploader").textContent = info.uploader || "";
    document.getElementById("videoDuration").textContent = formatDuration(info.duration);

    const select = document.getElementById("formatSelect");
    select.innerHTML = "";

    info.formats.forEach((f) => {
        const opt = document.createElement("option");
        opt.value = f.format_id;
        opt.textContent = f.label + formatFilesize(f.filesize);
        select.appendChild(opt);
    });

    updateOutputFormats();
    document.getElementById("videoPreview").classList.remove("hidden");
}

function updateOutputFormats() {
    if (!currentInfo) return;

    const formatSelect = document.getElementById("formatSelect");
    const outputSelect = document.getElementById("outputFormat");
    const selected = currentInfo.formats.find((f) => f.format_id === formatSelect.value);

    const mp4Opt = outputSelect.querySelector('[value="mp4"]');
    const mp3Opt = outputSelect.querySelector('[value="mp3"]');
    const webmOpt = outputSelect.querySelector('[value="webm"]');

    if (selected && !selected.has_video) {
        mp4Opt.disabled = true;
        webmOpt.disabled = true;
        mp3Opt.disabled = false;
        outputSelect.value = "mp3";
    } else {
        mp4Opt.disabled = false;
        mp3Opt.disabled = false;
        webmOpt.disabled = false;
    }
}

async function downloadVideo() {
    if (!currentInfo) return;

    hideError();

    const formatId = document.getElementById("formatSelect").value;
    const outputFormat = document.getElementById("outputFormat").value;
    const url = document.getElementById("urlInput").value.trim();

    const btn = document.getElementById("downloadBtn");
    btn.disabled = true;
    btn.textContent = "Descargando...";
    showStatus("Descargando... esto puede tardar unos segundos.");

    try {
        const res = await fetch(`${API_BASE}/api/download`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                url,
                format_id: formatId,
                output_format: outputFormat,
            }),
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.detail || "Error al descargar");
        }

        const data = await res.json();
        showStatus(`Descarga completa: ${data.title}`, "success");

        addHistory(data.title, data.filename);

        const a = document.createElement("a");
        a.href = `${API_BASE}/api/file/${encodeURIComponent(data.filename)}`;
        a.download = data.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
    } catch (e) {
        showStatus(e.message, "error");
    } finally {
        btn.disabled = false;
        btn.textContent = "Descargar";
    }
}

function addHistory(title, filename) {
    const historyEl = document.getElementById("history");
    const list = document.getElementById("historyList");

    historyEl.classList.remove("hidden");

    const li = document.createElement("li");
    li.textContent = `${title}`;
    li.style.cursor = "pointer";
    li.title = "Clic para descargar de nuevo";
    li.onclick = () => {
        const a = document.createElement("a");
        a.href = `${API_BASE}/api/file/${encodeURIComponent(filename)}`;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
    };

    list.insertBefore(li, list.firstChild);

    while (list.children.length > 10) {
        list.removeChild(list.lastChild);
    }
}

document.getElementById("urlInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") fetchInfo();
});
