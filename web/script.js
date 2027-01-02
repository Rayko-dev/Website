/* =========================================================
   RAYKO STREAM — SCRIPT PRINCIPAL
   ========================================================= */


"use strict";

/* Sons d'interface RaykoStream : effets synthétiques légers, sans fichiers externes. */
const RAYKO_SOUND_KEY = "rayko-stream:sound-settings";
const RAYKO_SOUND_DEFAULTS = { enabled: true, volume: 35, hover: "soft", click: "pop", launch: "cinema" };
// Conserver les identifiants des profils pour respecter les réglages déjà enregistrés.
// Chaque impulsion a une attaque brève et une courbe de fréquence indépendante.
const RAYKO_SOUND_PRESETS = {
    hover: {
        silent: [],
        soft: [{ f: 545, to: 810, d: .085, v: .031 }, { f: 1550, to: 1510, d: .062, v: .009 }],
        bubble: [{ f: 345, to: 960, d: .104, v: .039 }, { f: 1280, to: 1470, at: .018, d: .078, v: .008 }],
        tick: [{ f: 1420, to: 940, d: .038, v: .025 }, { f: 440, to: 350, d: .043, v: .025, type: "triangle" }]
    },
    click: {
        silent: [],
        pop: [{ f: 470, to: 162, d: .095, v: .072 }, { f: 1020, to: 1280, at: .009, d: .135, v: .029 }, { f: 2150, to: 2050, d: .067, v: .011 }],
        tap: [{ f: 310, to: 105, d: .09, v: .085, type: "triangle" }, { f: 1350, to: 580, d: .035, v: .023 }],
        digital: [{ f: 755, to: 1150, d: .07, v: .04 }, { f: 1550, to: 1490, at: .025, d: .123, v: .022 }, { f: 290, to: 220, d: .077, v: .05 }]
    },

    launch: { silent: [], cinema: [{f:392,d:.12,v:.04,type:"sine"},{f:523.25,d:.16,v:.035,type:"sine",at:.08},{f:783.99,d:.22,v:.03,type:"triangle",at:.16}], anime: [{f:440,d:.08,v:.035,type:"triangle"},{f:660,d:.1,v:.035,type:"triangle",at:.07},{f:880,d:.16,v:.03,type:"sine",at:.14}], soft: [{f:523.25,d:.16,v:.035,type:"sine"},{f:659.25,d:.2,v:.025,type:"sine",at:.1}] }
};
let raykoAudioContext = null;
let raykoLastHoverSound = 0;
function getRaykoSoundSettings() {
    try { return { ...RAYKO_SOUND_DEFAULTS, ...JSON.parse(localStorage.getItem(RAYKO_SOUND_KEY) || "{}") }; }
    catch { return { ...RAYKO_SOUND_DEFAULTS }; }
}
function saveRaykoSoundSettings(settings) {
    try { localStorage.setItem(RAYKO_SOUND_KEY, JSON.stringify(settings)); } catch {}
}
function playRaykoSound(kind = "click", presetOverride = null, settings = getRaykoSoundSettings()) {
    const preset = presetOverride || settings[kind] || "silent";
    const tones = RAYKO_SOUND_PRESETS[kind]?.[preset];
    if (!settings.enabled || !settings.volume || !tones?.length) return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        raykoAudioContext ||= new AudioCtx();
        const ctx = raykoAudioContext;
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        const now = ctx.currentTime, master = Math.max(0, Math.min(1, Number(settings.volume) / 100));
        tones.forEach(tone => {
            const osc = ctx.createOscillator(), gain = ctx.createGain(), start = now + (tone.at || 0);
            osc.type = tone.type;
            osc.frequency.setValueAtTime(tone.f, start);
            if (tone.to) osc.frequency.exponentialRampToValueAtTime(tone.to, start + tone.d * .75);
            gain.gain.setValueAtTime(.0001, start);
            gain.gain.exponentialRampToValueAtTime(Math.max(.0001, tone.v * master), start + (tone.to ? .004 : .012));
            gain.gain.exponentialRampToValueAtTime(.0001, start + tone.d);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(start); osc.stop(start + tone.d + .02);
        });
    } catch {}
}
const SOUND_TARGET = "button, a[href], [role='button'], .live-card, .ry-opt, select, input[type='checkbox']";
const motionReduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.body.classList.contains("graphics-potato");

document.addEventListener("pointerover", event => {
    // Ne pas empiler de sons suspendus avant le premier geste autorisant l'audio.
    if (event.pointerType === "touch" || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) return;
    const target = event.target.closest?.(SOUND_TARGET);
    if (!target || target.matches(":disabled, [aria-disabled='true']") || target.contains(event.relatedTarget)) return;
    const now = performance.now();
    if (now - raykoLastHoverSound < 115) return;
    raykoLastHoverSound = now;
    playRaykoSound("hover");
}, { passive: true });

document.addEventListener("click", event => {
    const target = event.target.closest?.(SOUND_TARGET);
    if (!target || target.matches(":disabled, [aria-disabled='true'], [data-preview]")) return;
    playRaykoSound("click");
    if (motionReduced() || !target.matches(".filter-btn, .view-switch button, .top10-arrow, .nav-link")) return;
    target.animate?.([{ transform: "scale(1)" }, { transform: "scale(.965)" }, { transform: "scale(1)" }],
        { duration: 230, easing: "ease-out" });
}, true);


 // F11 plein ecran (navigateur; l'app RaykoStream gere deja F11 nativement)
document.addEventListener("keydown", function (e) {
    if (e.key === "F11" && !window.pywebview) {
        e.preventDefault();
        if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
        else document.exitFullscreen?.();
    }
}, true);

const CONFIG = {
    API_BASE: "https://api.purstream.bot/api/v1",
    IMAGE_BASE: "https://image.tmdb.org/t/p/w500",
    STILL_BASE: "https://image.tmdb.org/t/p/w300",
    TMDB_API_KEY: "5defc39c0b804a0e85b4a71ad9176699",
    NORTHLIVE_API_BASE: "https://northlive.lol/api/v1/index.php",
    NORTHLIVE_API_KEY: "ff_31cbac3fabe624f150f9f1edaa85dc2802f48b102b200b6082e98fd3203761dd",
    AUTHORIZED_MEDIA_HOSTS: ["free.finepulfe.xyz", "northlive.lol", "pro1.goliath.website"],
    SEEK_SECONDS: 10,
    ENDPOINTS: {
        SEARCH: q => `/search-bar/search/${encodeURIComponent(q)}`,
        SHEET: id => `/media/${id}/sheet`,
        SEASON: (id, s) => `/media/${id}/season/${s}`,
        EPISODE: (id, s, e) => `/stream/${id}/episode?season=${s}&episode=${e}`,
        MOVIE: id => `/stream/${id}/`,
        LIVE: () => `/tv/`,
        TOP10: "/catalog/top-10-for-home",
        CATALOG_MOVIES: (page = 1) => `/catalog/movies?page=${page}&sortBy=newest&types=movie&categoriesIds=*&franchisesIds=*&displayMode=large&perPage=20`
    }
};

const DOM = {
    searchForm: document.getElementById("searchForm"),
    searchInput: document.getElementById("searchInput"),
    searchButton: document.getElementById("searchButton"),
    apiStatus: document.getElementById("apiStatus"),
    apiIndicator: document.getElementById("apiIndicator"),
    catalogMessage: document.getElementById("catalogMessage"),
    mediaGrid: document.getElementById("mediaGrid"),
    resultCount: document.getElementById("resultCount"),
    detailSection: document.getElementById("detailSection"),
    detailContent: document.getElementById("detailContent"),
    playerSection: document.getElementById("playerSection"),
    playerTitle: document.getElementById("playerTitle"),
    playerMessage: document.getElementById("playerMessage"),
    closePlayerButton: document.getElementById("closePlayerButton"),
    video: document.getElementById("raykoPlayer"),
    playerWrapper: document.querySelector(".player-wrapper")
};

const STATE = {
    player: null,
    hls: null, // Instance HLS pour le Live
    currentMedia: null,
    currentSheet: null,
    currentSeason: 1,
    currentEpisode: 1,
    currentEpisodes: [],
    currentSearch: [],
    seasonNumbers: [],
    seasonCache: new Map(),
    searchRequestId: 0,
    sheetRequestId: 0,
    seasonLoadId: 0,
    episodeRequestId: 0,
    isLoadingEpisode: false,
    liveChannels: [],
    currentLiveCategory: "all",
    liveSearchQuery: "",
    livePage: 1,
    activeResumeKey: null,
    liveTotalPages: 1,
    downloadJob: null,
    downloadCancelled: false,
    downloadController: null,
    explorerPage: 1,
    explorerTotalPages: 1,
    explorerFilter: null,
    detailOrigin: null,
    liveServers: [],
    currentLiveChannel: null,
    currentQuality: "auto"
};

/* =========================================================
   OUTILS DE BASE
========================================================= */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[c]);
}

function slugify(value) {
    return String(value || "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80) || "media";
}

function formatTime(seconds) {
    const s = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = n => String(n).padStart(2, "0");
    return h ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

function getData(r) {
    return r?.data ?? r;
}

function normalizeImageUrl(url) {
    if (!url || typeof url !== "string") return "";
    const v = url.trim();
    if (/^https?:\/\//i.test(v)) return v;
    if (v.startsWith("//")) return `https:${v}`;
    if (v.startsWith("/")) return `${CONFIG.IMAGE_BASE}${v}`;
    return "";
}

function getMediaId(m) {
    return m?.id ?? m?.mediaId ?? m?.media_id ?? m?.tmdbId ?? null;
}

function getCurrentMediaId() {
    return getMediaId(STATE.currentSheet) ?? getMediaId(STATE.currentMedia);
}

function getMediaTitle(m) {
    return m?.title || m?.name || m?.original_title || m?.original_name || "Titre inconnu";
}

function getMediaPoster(m) {
    const c = [
        m?.poster_path, m?.poster, m?.posterPath,
        m?.posterUrl, m?.posterUrl?.original, m?.posterUrl?.large, m?.posterUrl?.medium,
        m?.large_poster_path, m?.small_poster_path,
        m?.posters?.large, m?.posters?.medium, m?.posters?.original,
        m?.image, m?.thumbnail, m?.cover, m?.coverUrl,
        m?.backdrop_path, m?.wallpaper_poster_path
    ];
    const p = c.find(v => typeof v === "string" && v.trim());
    return normalizeImageUrl(p);
}

function getMediaBackdrop(m) {
    const c = [
        m?.backdrop_path, m?.wallpaper_poster_path,
        m?.backdrop, m?.backdropUrl,
        m?.poster_path, m?.poster, m?.posterPath,
        m?.image, m?.thumbnail, m?.cover,
        m?.small_poster_path, m?.large_poster_path
    ];
    const b = c.find(v => typeof v === "string" && v.trim());
    return normalizeImageUrl(b);
}

function getMediaYear(m) {
    const d = m?.release_date || m?.releaseDate || m?.first_air_date || m?.firstAirDate;
    return d ? (String(d).match(/\d{4}/)?.[0] || "") : "";
}

function getMediaType(m) {
    return m?.type === "tv" ? "tv" : "movie";
}

function formatDuration(minutes) {
    if (!minutes || isNaN(Number(minutes))) return "";
    const v = Number(minutes);
    const h = Math.floor(v / 60);
    const r = v % 60;
    return h ? `${h} h ${r} min` : `${r} min`;
}

function setMessage(msg) {
    const status = document.getElementById("catalogStatus");
    if (status) status.textContent = msg || "";
}

function showElement(el) {
    if (!el) return;
    el.hidden = false;
    el.removeAttribute("hidden");
    el.classList.remove("hidden");
}

function hideElement(el) {
    if (!el) return;
    el.hidden = true;
    el.setAttribute("hidden", "");
    el.classList.add("hidden");
}

/* =========================================================
   TMDB — MINIATURES ÉPISODES
========================================================= */

const STILL_CACHE = new Map();

async function resolveTmdbId(sheet) {
    if (!sheet) return null;

    const direct = sheet.tmdb_id ?? sheet.tmdbId ?? sheet.tmdbID;
    if (direct) return Number(direct);
    if (!CONFIG.TMDB_API_KEY) return null;

    const type = getMediaType(sheet) === "tv" ? "tv" : "movie";
    const year = getMediaYear(sheet);

    const params = new URLSearchParams({
        api_key: CONFIG.TMDB_API_KEY,
        language: "fr-FR",
        query: getMediaTitle(sheet)
    });

    if (year) params.set("year", year);

    try {
        const res = await fetch(`https://api.themoviedb.org/3/search/${type}?${params}`);
        const json = await res.json();
        const id = json?.results?.[0]?.id ?? null;

        if (id) {
            sheet.tmdb_id = id;
            if (STATE.currentSheet) STATE.currentSheet.tmdb_id = id;
        }

        return id;
    } catch {
        return null;
    }
}

async function fetchTmdbSeasonStills(tmdbId, seasonNumber) {
    if (!tmdbId || !CONFIG.TMDB_API_KEY) return new Map();

    const cacheKey = `${tmdbId}-${seasonNumber}`;
    if (STILL_CACHE.has(cacheKey)) return STILL_CACHE.get(cacheKey);

    const map = new Map();

    try {
        const url = `https://api.themoviedb.org/3/tv/${tmdbId}/season/${seasonNumber}?api_key=${CONFIG.TMDB_API_KEY}&language=fr-FR`;
        const res = await fetch(url);
        const json = await res.json();

        (json.episodes || []).forEach(ep => {
            if (ep.still_path) {
                map.set(Number(ep.episode_number), `${CONFIG.STILL_BASE}${ep.still_path}`);
            }
        });
    } catch {}

    STILL_CACHE.set(cacheKey, map);
    return map;
}

/* =========================================================
   TOGGLE FLOU MINIATURES
========================================================= */

const BLUR_KEY = "rayko-stream:blur-episode-thumbs";

function isBlurEnabled() {
    try { return localStorage.getItem(BLUR_KEY) === "1"; } catch { return false; }
}

function setBlurEnabled(value) {
    try { localStorage.setItem(BLUR_KEY, value ? "1" : "0"); } catch {}
    applyBlurState();
}

function applyBlurState() {
    const on = isBlurEnabled();
    document.body.classList.toggle("episode-thumbs-blurred", on);
    const btn = document.getElementById("blurToggle");
    if (btn) {
        btn.setAttribute("aria-pressed", on ? "true" : "false");
        const label = btn.querySelector(".blur-toggle-label");
        if (label) label.textContent = on ? "Miniatures nettes" : "Miniatures floues";
        const icon = btn.querySelector(".blur-toggle-icon");
        if (icon) icon.textContent = on ? "◉" : "○";
    }
}

function initializeBlurToggle() {
    applyBlurState();
    const btn = document.getElementById("blurToggle");
    if (btn) {
        btn.addEventListener("click", () => setBlurEnabled(!isBlurEnabled()));
    }
}

/* =========================================================
   REPRENDRE LA LECTURE
========================================================= */

const RESUME_KEY = "rayko-stream:resume";
const RESUME_MAX = 20;
let resumeTickInterval = null;
let resumePauseTimer = null;

function getResumeEntries() {
    try {
        const r = localStorage.getItem(RESUME_KEY);
        return r ? JSON.parse(r) : [];
    } catch {
        return [];
    }
}

let resumePushTimer = null;
let lastResumePush = 0;

function saveResumeEntries(e, immediate = false) {
    try {
        localStorage.setItem(RESUME_KEY, JSON.stringify(e.slice(0, RESUME_MAX)));
    } catch {}
}

function makeResumeKey(id, type) {
    return `${type || "movie"}:${id}`;
}

function upsertResumeEntry(entry, setActive = false) {
    const type = entry.episode ? "tv" : "movie";
    const key = makeResumeKey(entry.mediaId, type);
    const entries = getResumeEntries().filter(e => e.key !== key);

    entries.unshift({
        ...entry,
        key,
        status: (setActive ? "active" : entry.status || null),
        updatedAt: Date.now()
    });

    saveResumeEntries(entries);
    renderResumeGrid();
}

function removeResumeEntry(key) {
    const entries = getResumeEntries().filter(e => e.key !== key);
    saveResumeEntries(entries, true);
    renderResumeGrid();
}

function clearAllResume() {
    saveResumeEntries([], true);
    renderResumeGrid();
}

function renderResumeGrid() {
    const grid = document.getElementById("resumeGrid");
    const empty = document.getElementById("resumeEmpty");

    if (!grid) return;

    const entries = getResumeEntries();

    grid.closest(".resume-section")?.classList.toggle("is-empty", !entries.length);
    if (!entries.length) {
        grid.innerHTML = "";
        if (empty) empty.style.display = "block";
        return;
    }

    if (empty) empty.style.display = "none";

    grid.innerHTML = entries.map(entry => {
        const pct = Math.min(100, Math.max(0, Math.round(entry.percent || 0)));
        const poster = entry.poster || "";
        const epLabel = entry.episode ? `Ép. ${entry.episode}` : "Film";
        const seasonLabel = entry.season && entry.episode ? `S${entry.season} · ` : "";

        const key = escapeHTML(entry.key);
        const isActive = entry.key === STATE.activeResumeKey;
        const statusBadge = isActive && entry.percent < 100
            ? `<span class="resume-status status-active">En cours</span>`
            : entry.status === "done" || entry.percent >= 100
            ? `<span class="resume-status status-done">Terminé</span>`
            : "";
        return `
            <div class="anime-card resume-card" data-key="${key}" role="button" tabindex="0">
                <div class="img-container">
                    ${poster ? `<img src="${escapeHTML(poster)}" alt="" loading="lazy">` : `<div class="poster-placeholder">▶</div>`}
                    <div class="progress-bar-wrap">
                        <div class="progress-bar-fill" style="width:${pct}%"></div>
                    </div>
                    <div class="resume-badge">${pct}%</div>
                    ${statusBadge}
                    <button type="button" class="resume-menu-btn" data-key="${key}" title="Options">⋮</button>
                    <div class="resume-menu" data-key="${key}">
                        <button type="button" class="resume-menu-delete" data-key="${key}">Supprimer</button>
                    </div>
                </div>
                <div class="anime-info">
                    <h3>${escapeHTML(entry.title || "Sans titre")}</h3>
                    <p>${escapeHTML(seasonLabel + epLabel)}${entry.duration ? ` · ${formatTime(entry.currentTime)} / ${formatTime(entry.duration)}` : ""}</p>
                </div>
            </div>`;
    }).join("");

    grid.querySelectorAll(".resume-card").forEach(card => {
        card.addEventListener("click", ev => {
            if (ev.target.closest(".resume-menu-btn, .resume-menu")) return;
            resumeFromEntry(card.dataset.key);
        });
    });

    grid.querySelectorAll(".resume-menu-btn").forEach(btn => {
        btn.addEventListener("click", ev => {
            ev.stopPropagation();
            const menu = btn.parentElement.querySelector(".resume-menu");
            const isOpen = menu.classList.contains("open");
            grid.querySelectorAll(".resume-menu.open").forEach(m => m.classList.remove("open"));
            if (!isOpen) menu.classList.add("open");
        });
    });

    grid.querySelectorAll(".resume-menu-delete").forEach(btn => {
        btn.addEventListener("click", ev => {
            ev.stopPropagation();
            removeResumeEntry(btn.dataset.key);
        });
    });
}

function startResumeTick() {
    stopResumeTick();

    resumeTickInterval = setInterval(() => {
        const player = STATE.player;

        if (!player || !STATE.currentSheet) return;
        if (player.paused()) return;

        const current = Number(player.currentTime()) || 0;
        const duration = Number(player.duration()) || 0;

        if (!duration || current < 2) return;

        const sheet = STATE.currentSheet;
        const mediaId = getMediaId(sheet);

        if (!mediaId) return;

        const isEpisode = getMediaType(sheet) === "tv" && STATE.currentSeason && STATE.currentEpisode;

        const poster = getMediaPoster(sheet);

        const key = makeResumeKey(mediaId, isEpisode ? "tv" : "movie");
        STATE.activeResumeKey = key;
        if (!getResumeEntries().some(e => e.key === key)) return;

        upsertResumeEntry({
            mediaId,
            slug: slugify(getMediaTitle(sheet)),
            title: getMediaTitle(sheet),
            poster,
            season: isEpisode ? STATE.currentSeason : null,
            episode: isEpisode ? STATE.currentEpisode : null,
            currentTime: current,
            duration,
            percent: (current / duration) * 100
        }, true);
    }, 1000);
}

function stopResumeTick() {
    if (resumeTickInterval) {
        clearInterval(resumeTickInterval);
        resumeTickInterval = null;
    }
    if (resumePauseTimer) { clearTimeout(resumePauseTimer); resumePauseTimer = null; }
    const key = STATE.activeResumeKey;
    STATE.activeResumeKey = null;
    if (key) {
        const entries = getResumeEntries();
        const ent = entries.find(e => e.key === key);
        if (ent) {
            ent.status = null;
            saveResumeEntries(entries);
            renderResumeGrid();
        }
    }
}

async function enterRaykoFullscreen() {
    // Utilise exactement la même commande que le bouton plein écran / touche F
    // du lecteur Rayko, y compris son mode de secours si l'API navigateur échoue.
    const player = document.querySelector(".ry-player");
    if (!player || player._ry?.fsActive?.()) return false;
    if (typeof player._ry?.toggleFs === "function") {
        player._ry.toggleFs();
        return true;
    }
    const request = player.requestFullscreen || player.webkitRequestFullscreen;
    if (!request) return false;
    try { await request.call(player); return true; } catch (_) { return false; }
}

// Un seul écran de transition pour les films, les épisodes et la reprise.
function startCinema(title, subtitle, resuming = false) {
    document.querySelector(".resume-cinema-transition")?.remove();
    const layer = document.createElement("div");
    layer.className = "resume-cinema-transition";
    layer.setAttribute("role", "status");
    const reduced = motionReduced();
    const simple = reduced || document.body.classList.contains("graphics-low");
    const strands = simple ? 0 : document.body.classList.contains("graphics-ultra") ? 16 : 9;
    const waves = Array.from({ length: strands }, (_, i) => {
        const y = i * 95 / strands;
        return `<path d="M-20 ${188 + y} C290 ${160 + y * 3.2} 356 ${510 - y} 695 303 S1120 ${127 + y * 2} 1460 ${405 - y * 1.6}"/>`;
    }).join("");
    layer.innerHTML = `
        <video class="cinema-background-video" autoplay muted loop playsinline aria-hidden="true">
            <source src="/liquid-glass-background.mp4" type="video/mp4">
        </video>
        <div class="cinema-light" aria-hidden="true">
            <svg class="cinema-waves" viewBox="0 0 1440 600" preserveAspectRatio="none">
                <defs>
                    <linearGradient id="waveInk">
                        <stop stop-color="#2692ff"/><stop offset=".25" stop-color="#68eaff"/>
                        <stop offset=".5" stop-color="#f0ffff"/><stop offset=".75" stop-color="#6fffdc"/>
                        <stop offset="1" stop-color="#02c29f"/>
                    </linearGradient>
                    <path id="wavePath" d="M-20 174C245 126 411 493 695 303S1135 68 1460 414"/>
                </defs>
                <g fill="none" stroke="url(#waveInk)">
                    <g opacity=".23">${waves}</g>
                    <use href="#wavePath" stroke-width="2"/>
                    <use class="wave-flare" href="#wavePath" stroke-width="5"/>
                </g>
            </svg>
        </div>
        <div class="cinema-content">
            <div class="cinema-lens" aria-hidden="true">
                <svg viewBox="0 0 56 56"><path fill="currentColor" d="M17 11.6Q17 7 21 9l27 16q5 3 0 6L21 47q-4 2-4-3Z"/></svg>
            </div>
            <div class="cinema-kicker">${resuming ? "Reprise de lecture" : "Rayko Stream"}</div>
            <h2>${escapeHTML(title)}</h2>
            <p>${escapeHTML(subtitle)}</p>
            <div class="cinema-loader" aria-hidden="true"></div>
        </div>`;
    // Le premier plan du navigateur reste visible même pendant le passage en plein écran.
    if (layer.showPopover) layer.popover = "manual";
    document.body.appendChild(layer);
    layer.showPopover?.();
    playRaykoSound("launch");
    return {
        ready: new Promise(resolve => setTimeout(resolve, reduced ? 0 : resuming ? 640 : 460)),
        close() {
            if (reduced || !layer.isConnected) return layer.remove();
            layer.classList.add("is-leaving");
            setTimeout(() => layer.remove(), 340);
        }
    };
}

async function playCinematicTransition(label) {
    const transition = startCinema(label, "Préparation de la lecture…");
    await transition.ready;
    transition.close();
}

async function resumeFromEntry(key) {
    const entry = getResumeEntries().find(e => e.key === key);
    if (!entry) return;
    enterRaykoFullscreen();
    const episode = entry.episode ? `Saison ${entry.season} · Épisode ${entry.episode}` : "Film";
    const transition = startCinema(entry.title || "Lecture", episode + " · " + formatTime(entry.currentTime || 0), true);
    await transition.ready;

    try {
        pushUrl(buildResumeUrl(entry.title, entry.season, entry.episode));
        let media = findMediaBySlug(entry.slug);
        if (!media) {
            await searchMedia(entry.title, { fromRoute: true });
            media = findMediaBySlug(entry.slug);
        }
        if (!media) {
            setMessage("Contenu introuvable.");
            return;
        }

        await openMedia(media, { fromRoute: true });
        const trySeek = (attempt = 0) => {
            const player = STATE.player;
            if (!player) return;
            if (player.readyState() >= 1) {
                player.currentTime(entry.currentTime);
                player.play().catch(() => {});
            } else if (attempt < 30) {
                setTimeout(() => trySeek(attempt + 1), 300);
            }
        };

        if (entry.episode) {
            await loadSeason(entry.season);
            await playEpisode(entry.season, entry.episode, { fromRoute: true, resuming: true });
            setTimeout(() => trySeek(), 500);
        } else {
            await playMovie(STATE.currentSheet, { fromRoute: true, resuming: true });
            setTimeout(() => trySeek(), 500);
        }
    } finally {
        transition.close();
    }
}

/* =========================================================
   EXPLORATEUR, LIVE TV, NORTHLIVE
========================================================= */

const TMDB_GENRES = {
    28: "Action", 12: "Aventure", 16: "Animation", 35: "Comédie",
    80: "Crime", 99: "Documentaire", 18: "Drame", 14: "Fantastique",
    27: "Horreur", 9648: "Mystère", 10749: "Romance", 878: "Sci-Fi", 53: "Thriller"
};

async function fetchExplorerPage(filter, page) {
    if (filter === "movie") {
        const response = await apiRequest(CONFIG.ENDPOINTS.CATALOG_MOVIES(page));
        const movies = response?.data?.items;
        const current = Number(movies?.current_page);
        const last = Number(movies?.last_page);
        if (!Array.isArray(movies?.data) || current !== page || !Number.isInteger(last) || last < 0) {
            throw new Error("Page de films invalide.");
        }
        return {
            items: movies.data,
            totalPages: Math.max(1, last),
            title: "Films",
            description: "Du plus récent au plus ancien"
        };
    }

    const params = new URLSearchParams({
        api_key: CONFIG.TMDB_API_KEY,
        language: "fr-FR",
        page: String(page)
    });
    let path;
    let title;
    let description;
    if (filter === "trending") {
        path = "trending/all/week";
        title = "Tendances de la semaine";
        description = "Les films et séries les plus populaires.";
    } else if (filter === "tv") {
        path = "discover/tv";
        params.set("sort_by", "popularity.desc");
        title = "Séries & Animes";
        description = "Les séries les plus regardées.";
    } else {
        path = "discover/movie";
        params.set("sort_by", "popularity.desc");
        const [kind, value] = filter.split("-");
        if (kind === "genre") {
            params.set("with_genres", value);
            title = TMDB_GENRES[value];
            description = "Films populaires de la catégorie";
        } else {
            params.set("with_original_language", value);
            title = { ja: "Japonais", fr: "Français", en: "Anglais" }[value];
            description = "Films en version originale";
        }
    }
    const response = await fetch(`https://api.themoviedb.org/3/${path}?${params}`);
    if (!response.ok) throw new Error("Catalogue indisponible.");
    const data = await response.json();
    const today = new Date().toISOString().slice(0, 10);
    const items = data.results.filter(item => {
        const date = item.release_date || item.first_air_date;
        return item.media_type !== "person" && (!date || date <= today);
    });
    return { items, title, description, totalPages: Math.max(1, data.total_pages || 1) };
}

function setExplorerFilter(filter) {
    for (const button of document.querySelectorAll("#catalog [data-filter]")) {
        const active = button.dataset.filter === filter;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    }
}

function renderExplorerPagination(loading = false) {
    const pagination = document.getElementById("explorerPagination");
    if (!pagination) return;
    const { explorerPage: page, explorerTotalPages: total } = STATE;
    pagination.hidden = !STATE.explorerFilter || total <= 1;
    document.getElementById("explorerPageInfo").textContent = `Page ${page} / ${total}`;
    const jump = document.getElementById("openPageJump");
    jump.disabled = loading;
    jump.hidden = false;
    jump.setAttribute("aria-label", `Page ${page} sur ${total}, aller à une autre page`);
    document.getElementById("pageJump").hidden = true;
    document.getElementById("explorerPrevPage").disabled = loading || page <= 1;
    document.getElementById("explorerNextPage").disabled = loading || page >= total;
}

function explorerURL(filter, page) {
    const base = document.body.dataset.page === "catalog" ? "/catalog" : "/";
    const params = new URLSearchParams({ filter, page: String(page) });
    return base + "?" + params + "#catalog";
}

async function loadExplorer(filter, page, navigate = false) {
    if (!DOM.mediaGrid) return;
    // Search and filters share the grid. Only the latest request may update it.
    const requestId = ++STATE.searchRequestId;
    DOM.mediaGrid.setAttribute("aria-busy", "true");
    setExplorerFilter(filter);
    renderExplorerPagination(true);
    const status = document.getElementById("catalogStatus");
    status.textContent = "Chargement de la page " + page + "…";
    try {
        const result = await fetchExplorerPage(filter, page);
        if (requestId !== STATE.searchRequestId) return;
        if (page > result.totalPages) {
            return loadExplorer(filter, result.totalPages, navigate);
        }
        STATE.explorerFilter = filter;
        STATE.explorerPage = page;
        STATE.explorerTotalPages = result.totalPages;
        STATE.currentSearch = filter === "movie" ? result.items : [];
        document.getElementById("explorerTitle").textContent = result.title;
        document.getElementById("explorerDesc").textContent = result.description;
        DOM.catalogMessage.style.display = "block";
        status.textContent = result.items.length ? "" : "Aucun résultat.";
        if (DOM.searchInput) DOM.searchInput.value = "";
        renderMediaGrid(result.items, filter === "movie" ? openMedia : searchByTitle);
        if (navigate) {
            const url = explorerURL(filter, page);
            if (location.pathname + location.search + location.hash !== url) {
                history.pushState({ rayko: true }, "", url);
            }
            document.getElementById("catalog").scrollIntoView({ block: "start" });
        }
    } catch (error) {
        if (requestId !== STATE.searchRequestId) return;
        setExplorerFilter(STATE.explorerFilter);
        status.textContent = "Impossible de charger la page " + page + ". ";
        const retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = "Réessayer";
        retry.addEventListener("click", () => loadExplorer(filter, page, navigate));
        status.appendChild(retry);
        if (navigate) document.getElementById("catalog").scrollIntoView({ block: "start" });
    } finally {
        if (requestId === STATE.searchRequestId) {
            DOM.mediaGrid.removeAttribute("aria-busy");
            renderExplorerPagination();
        }
    }
}

function loadExplorerFromURL() {
    const params = new URLSearchParams(location.search);
    const filter = params.get("filter");
    const page = Number(params.get("page"));
    const valid = Array.from(document.querySelectorAll("#catalog [data-filter]"))
        .some(button => button.dataset.filter === filter);
    return loadExplorer(valid ? filter : "movie", Number.isSafeInteger(page) && page > 0 ? page : 1);
}

function initializeExplorer() {
    if (!DOM.mediaGrid) return;
    const jump = document.getElementById("openPageJump");
    const form = document.getElementById("pageJump");
    const input = document.getElementById("pageTarget");
    function cancelJump() {
        form.hidden = true;
        jump.hidden = false;
        jump.focus();
    }
    jump.addEventListener("click", () => {
        jump.hidden = true;
        form.hidden = false;
        input.max = STATE.explorerTotalPages;
        input.value = STATE.explorerPage;
        input.focus();
        input.select();
    });
    document.getElementById("cancelPageJump").addEventListener("click", cancelJump);
    form.addEventListener("keydown", event => {
        if (event.key === "Escape") cancelJump();
    });
    form.addEventListener("submit", event => {
        event.preventDefault();
        if (input.valueAsNumber === STATE.explorerPage) return cancelJump();
        loadExplorer(STATE.explorerFilter, input.valueAsNumber, true);
    });
    document.querySelectorAll("#catalog [data-filter]").forEach(button => {
        button.addEventListener("click", () => loadExplorer(button.dataset.filter, 1, true));
    });
    document.getElementById("explorerPrevPage").addEventListener("click", () => {
        if (STATE.explorerPage > 1) loadExplorer(STATE.explorerFilter, STATE.explorerPage - 1, true);
    });
    document.getElementById("explorerNextPage").addEventListener("click", () => {
        if (STATE.explorerPage < STATE.explorerTotalPages) loadExplorer(STATE.explorerFilter, STATE.explorerPage + 1, true);
    });
    if (parseRoute().type === "home") loadExplorerFromURL();
}

function searchByTitle(item) {
    const title = getMediaTitle(item);
    if (DOM.searchInput) DOM.searchInput.value = title;
    searchMedia(title);
}


function initializeGlassNavigation() {
    const nav = document.querySelector(".header-nav");
    if (!nav) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // Luma 1.3.0 feeds local pointer coordinates to its highlight and bevel.
    nav.addEventListener("pointermove", event => {
        const link = event.target.closest(".nav-link");
        if (!link || event.pointerType === "touch" || reducedMotion.matches ||
            document.body.classList.contains("graphics-potato")) return;
        const rect = link.getBoundingClientRect();
        const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
        link.style.setProperty("--gx", (100 * x).toFixed(1) + "%");
        link.style.setProperty("--gy", (100 * y).toFixed(1) + "%");
        link.style.setProperty("--tilt", (120 + (x - .5) * 68 + (y - .5) * 24).toFixed(1) + "deg");
        link.style.setProperty("--dx", ((x - .5) * 3.2).toFixed(1) + "px");
        link.style.setProperty("--dy", ((y - .5) * 3.2).toFixed(1) + "px");
    }, { passive: true });

    const catalog = document.getElementById("catalog");
    if (!catalog || !document.querySelector(".hero")) return;
    const homeLink = document.getElementById("homeNav");
    const catalogLink = document.getElementById("catalogNav");
    const observer = new IntersectionObserver(([entry]) => {
        const inCatalog = entry.isIntersecting || entry.boundingClientRect.bottom < 0;
        for (const [link, active] of [[homeLink, !inCatalog], [catalogLink, inCatalog]]) {
            link.classList.toggle("active", active);
            if (active) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        }
    }, { rootMargin: "0px 0px -65% 0px" });
    observer.observe(catalog);
}

// Le classement et le catalogue peuvent être parcourus sans télécharger leurs affiches.
function initializeViewSwitch(section) {
    if (!section?.querySelector(".view-switch")) return;
    const key = "rayko-stream:view:" + section.id;
    const controls = section.querySelector(".view-switch");
    function setView(view) {
        section.dataset.view = view;
        for (const button of controls.querySelectorAll("button")) {
            button.setAttribute("aria-pressed", String(button.dataset.view === view));
        }
        if (view === "grid") {
            section.querySelectorAll("[data-poster]").forEach(loadCardPoster);
        }
    }
    let initialView;
    try { initialView = localStorage.getItem(key); } catch {}
    setView(initialView === "list" ? "list" : "grid");
    controls.addEventListener("click", event => {
        const button = event.target.closest("button");
        if (!button || section.dataset.view === button.dataset.view) return;
        setView(button.dataset.view);
        try { localStorage.setItem(key, section.dataset.view); } catch {}
    });
}

function loadCardPoster(slot) {
    if (!slot.dataset.poster || slot.querySelector("img")) return;
    const image = new Image();
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.addEventListener("error", () => image.remove(), { once: true });
    image.src = slot.dataset.poster;
    slot.prepend(image);
}

function renderCardPoster(slot, media, container) {
    const url = getMediaPoster(media);
    if (!url) return;
    slot.dataset.poster = url;
    if (container.closest("[data-view]")?.dataset.view !== "list") loadCardPoster(slot);
}

function mediaKind(item) {
    if (item.isAnime) return "Anime";
    return (item.media_type || (item.first_air_date ? "tv" : getMediaType(item))) === "tv" ? "Série" : "Film";
}

function openRankedMedia(item, source) {
    const origin = location.pathname + location.search + "#" + source.id;
    openMedia(item, { returnTo: origin, source });
}

function initializeSpotlight(items) {
    const section = document.getElementById("spotlight");
    if (!section || !section.hidden) return;
    const films = items.slice(0, 5);
    const image = document.getElementById("spotlightImage");
    const title = document.getElementById("spotlightTitle");
    const meta = document.getElementById("spotlightMeta");
    const button = document.getElementById("spotlightFilm");
    const steps = section.querySelector(".spotlight-steps");
    const markers = films.map(() => steps.appendChild(document.createElement("span")));
    let index = 0;
    function displayFilm(next) {
        index = (next + films.length) % films.length;
        const film = films[index];
        title.textContent = getMediaTitle(film);
        meta.textContent = ["N° " + (index + 1), mediaKind(film), getMediaYear(film)].filter(Boolean).join(" · ");
        button.setAttribute("aria-label", "Ouvrir la fiche de « " + title.textContent + " »");
        const src = normalizeImageUrl(film.small_poster_path) || getMediaBackdrop(film);
        image.hidden = !src;
        if (src) image.src = src;
        markers.forEach((marker, position) => marker.classList.toggle("current", index === position));
    }
    image.addEventListener("error", () => { image.hidden = true; });
    document.getElementById("spotlightPrev").addEventListener("click", () => displayFilm(index - 1));
    document.getElementById("spotlightNext").addEventListener("click", () => displayFilm(index + 1));
    section.querySelector(".spotlight-paging").hidden = films.length < 2;
    button.addEventListener("click", () => openRankedMedia(films[index], section));
    displayFilm(0);
    section.hidden = false;
}

function initializeTop10Controls(grid) {
    const prev = document.getElementById("top10Prev");
    const next = document.getElementById("top10Next");
    const updateArrows = () => {
        prev.disabled = grid.scrollLeft <= 2;
        next.disabled = grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 2;
    };
    function step(direction) {
        const cards = grid.children;
        if (cards.length < 2) return;
        const stride = cards[1].offsetLeft - cards[0].offsetLeft;
        const amount = Math.max(1, Math.floor(grid.clientWidth / stride)) * stride;
        grid.scrollBy({ left: direction * amount, behavior: motionReduced() ? "instant" : "smooth" });
    }
    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    grid.addEventListener("scroll", updateArrows, { passive: true });
    new ResizeObserver(updateArrows).observe(grid);
    updateArrows();
}

async function loadTop10() {
    const grid = document.getElementById("top10Grid");
    if (!grid) return;
    const status = document.getElementById("top10Status");
    grid.setAttribute("aria-busy", "true");
    status.textContent = "Chargement du classement…";
    let items;
    try {
        const response = await apiRequest(CONFIG.ENDPOINTS.TOP10);
        items = response?.data?.items;
        if (!Array.isArray(items) || !items.length || items.some(item => !getMediaId(item))) {
            throw new Error("Classement indisponible");
        }
    } catch {
        status.textContent = "Classement indisponible. ";
        const retry = document.createElement("button");
        retry.type = "button";
        retry.textContent = "Réessayer";
        retry.addEventListener("click", loadTop10, { once: true });
        status.appendChild(retry);
        return;
    } finally {
        grid.removeAttribute("aria-busy");
    }
    status.textContent = "";
    initializeSpotlight(items);
    const section = grid.closest("section");
    const cards = items.slice(0, 10).map((item, i) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "top10-card";
        card.dataset.mediaId = String(getMediaId(item));
        const meta = [mediaKind(item), getMediaYear(item)].filter(Boolean).join(" · ");
        card.innerHTML = `
            <span class="top10-poster" aria-hidden="true"></span>
            <span class="top10-rank">${i + 1}</span>
            <span class="top10-info"><strong>${escapeHTML(getMediaTitle(item))}</strong><small>${escapeHTML(meta)}</small></span>`;
        renderCardPoster(card.querySelector(".top10-poster"), item, grid);
        card.addEventListener("click", () => openRankedMedia(item, section));
        return card;
    });
    grid.replaceChildren(...cards);
    initializeTop10Controls(grid);
}


/* =========================================================
   LIVE TV — CHARGEMENT DES CHAÎNES
========================================================= */

const PRIORITY = [
    ["tf1", "tf1 fhd"],
    ["france 2", "france 2 hd"],
    ["france 3", "france 3 hd"],
    ["__canal__"],
    ["france 5", "france 5 hd"],
    ["m6", "m6 fhd"],
    ["arte", "arte hd"],
    ["c8", "c8 hd"],
    ["w9", "w9 hd"],
    ["tmc", "tmc hd"],
    ["tfx"],
    ["lcp", "lcp hd", "lcp public senat"],
    ["france 4", "france 4 hd"],
    ["bfm tv", "bfm tv hd"],
    ["cnews", "c news", "i tele"],
    ["cstar", "c star", "cstar fhd", "c star fhd"],
    ["gulli", "gulli fhd"],
    ["france o", "france o hd"],
    ["tf1 series films", "tf1 series film hd", "hd1"],
    ["l equipe", "lequipe", "l equipe 21"],
    ["6ter", "6 ter", "6ter fhd"],
    ["rmc story", "rmc story hd"],
    ["rmc decouverte", "rmc decouverte hd"],
    ["cherie 25", "cherie25"],
    ["lci", "lci hd"],
    ["france info", "franceinfo", "france info hd"],
];

const norm = s => String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function priorityIndex(ch) {
    const nn = norm(ch?.name);
    if (nn === "canal" || nn === "canal hd" || nn === "canal fhd" || nn === "canal plus") return 3;
    for (let i = 0; i < PRIORITY.length; i++) {
        if (PRIORITY[i].includes(nn)) return i;
    }
    return 999;
}

function getLiveChannelRoute(channel) {
    const raw = channel?.api_name || channel?.slug || channel?.code || channel?.name || "";
    const route = slugify(raw);
    console.log("[Live] Channel:", channel?.name, "-> raw:", raw, "-> route:", route);
    return route;
}

async function loadLiveTV(page = 1, category = "all") {
    const liveGrid = document.getElementById("liveGrid");
    if (!liveGrid) return;

    STATE.livePage = page;
    STATE.currentLiveCategory = category;

    liveGrid.innerHTML = `<div class="loading-spinner" style="margin: 40px auto;"></div>`;

    try {
        let allChannels = [];
        let apiPage = 1;
        const perPage = 100;

        while (true) {
            const params = new URLSearchParams({ page: String(apiPage), perPage: String(perPage) });
            if (category && category !== "all") params.set("categories", category);
            const res = await fetch(`${CONFIG.API_BASE}${CONFIG.ENDPOINTS.LIVE()}?${params}`);
            const json = await res.json();

            const items = json?.data?.items || json?.items || [];
            if (!items || !items.length) break;

            allChannels = allChannels.concat(items);
            if (items.length < perPage) break;
            apiPage++;

            if (apiPage > 50) break;
        }

        let channels = allChannels;

        channels.sort((a, b) => {
            const pa = priorityIndex(a);
            const pb = priorityIndex(b);
            if (pa !== pb) return pa - pb;
            return String(a.name || "").localeCompare(String(b.name || ""));
        });

        // Liste des chaines avec logo (vue par defaut) + toutes les chaines (recherche)
        const LOGO_NAMES = new Set(PRIORITY.flat().filter(x => x && x !== "__canal__"));
        ["canal", "canal hd", "canal fhd", "canal plus"].forEach(n => LOGO_NAMES.add(n));
        STATE.liveLogoChannels = channels.filter(c => LOGO_NAMES.has(norm(c.name)));
        STATE.liveChannels = channels;

        const countEl = document.getElementById("liveCount");
        if (countEl) countEl.textContent = STATE.liveLogoChannels.length;

        const categories = ["all", ...new Set(STATE.liveChannels.map(c => c.category || "Autres"))];
        const catContainer = document.getElementById("liveCategories");

        if (catContainer) {
            catContainer.innerHTML = categories.map(cat => `
                <button class="filter-btn ${cat === category ? "active" : ""}" data-live-category="${escapeHTML(cat)}">
                    ${cat === "all" ? "Toutes les chaînes" : escapeHTML(cat)}
                </button>
            `).join("");

            catContainer.querySelectorAll(".filter-btn").forEach(btn => {
                btn.addEventListener("click", () => {
                    const cat = btn.getAttribute("data-live-category");
                    catContainer.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
                    btn.classList.add("active");
                    loadLiveTV(1, cat);
                });
            });
        }

        renderLiveGrid();
    } catch (err) {
        console.error("[Live] Erreur:", err);
        liveGrid.innerHTML = `<p class="empty-message">Erreur de chargement des chaînes.</p>`;
    }
}

function renderLiveGrid() {
    const liveGrid = document.getElementById("liveGrid");
    if (!liveGrid) return;

    const query = (document.getElementById("liveSearchInput")?.value || "").toLowerCase();

    // Sans recherche : uniquement les chaines avec logo. Avec recherche : toutes les chaines.
    const base = query ? STATE.liveChannels : (STATE.liveLogoChannels || STATE.liveChannels);

    const filtered = base.filter(c => {
        const name = String(c?.name || "");
        const category = String(c?.category || "Autres");

        const matchCat =
            STATE.currentLiveCategory === "all" ||
            category === STATE.currentLiveCategory;

        return matchCat && name.toLowerCase().includes(query);
    });

    const perPage = 48;
    const total = filtered.length;
    const countEl = document.getElementById("liveCount");
    if (countEl) countEl.textContent = total;
    STATE.liveTotalPages = Math.ceil(total / perPage) || 1;
    if (STATE.livePage > STATE.liveTotalPages) STATE.livePage = 1;

    const start = (STATE.livePage - 1) * perPage;
    const paged = filtered.slice(start, start + perPage);

    if (!paged.length) {
        liveGrid.innerHTML = `<p class="empty-message">Aucune chaîne trouvée.</p>`;
        renderLivePagination(0, 1);
        return;
    }

    liveGrid.innerHTML = paged.map((channel, index) => {
        const name = String(channel?.name || "Chaîne");
        const category = String(channel?.category || "Autres");
        const logo = typeof channel?.logo === "string" ? channel.logo : "";
        const route = getLiveChannelRoute(channel);
        const initials = name.split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase() || "TV";
        const localLogo = `/logos/${route}.png`;

        return `
            <article class="media-card live-card"
                data-channel="${escapeHTML(route)}"
                data-name="${escapeHTML(name)}"
                data-index="${index}">
                <div class="live-logo-container"
                    style="aspect-ratio:1;display:flex;align-items:center;justify-content:center;padding:15px;position:relative;overflow:hidden;">
                    <span class="live-logo-fallback">${escapeHTML(initials)}</span>
                    <img src="${escapeHTML(localLogo)}" data-fallback="${escapeHTML(logo)}" alt="${escapeHTML(name)}"
                        style="position:relative;z-index:1;max-width:100%;max-height:100%;object-fit:contain;" loading="lazy"
                        onload="this.previousElementSibling.style.display='none'"
                        onerror="var f=this.getAttribute('data-fallback');if(f&&this.dataset.t!=='1'){this.dataset.t='1';this.src=f;}else{this.remove();}">
                </div>
                <div class="media-card-info" style="text-align:center;">
                    <h3 style="font-size:13px;">${escapeHTML(name)}</h3>
                    <span style="font-size:10px;color:var(--purple-light);">${escapeHTML(category)}</span>
                </div>
            </article>`;
    }).join("");

    liveGrid.querySelectorAll(".live-card").forEach(card => {
        card.addEventListener("click", () => {
            history.pushState(null, "", `/direct/${encodeURIComponent(card.dataset.channel)}`);
            playLiveChannel(card.dataset.channel, card.dataset.name);
        });
    });

    renderLivePagination(total, STATE.liveTotalPages);
}

function renderLivePagination(total, totalPages) {
    let pag = document.getElementById("livePagination");
    if (!pag) {
        pag = document.createElement("div");
        pag.id = "livePagination";
        pag.className = "explorer-pagination";
        pag.innerHTML = `
            <button type="button" id="livePrevPage" class="filter-btn">← Précédent</button>
            <span id="livePageInfo" style="margin:0 12px;color:var(--text-soft);font-weight:700;">Page 1 / 1</span>
            <button type="button" id="liveNextPage" class="filter-btn">Suivant →</button>
        `;
        const liveGrid = document.getElementById("liveGrid");
        if (liveGrid && liveGrid.parentNode) {
            liveGrid.parentNode.appendChild(pag);
        } else {
            document.body.appendChild(pag);
        }
    }

    const pageInfo = document.getElementById("livePageInfo");
    const prevBtn = document.getElementById("livePrevPage");
    const nextBtn = document.getElementById("liveNextPage");

    if (!pageInfo || !prevBtn || !nextBtn) return;

    pageInfo.textContent = `Page ${STATE.livePage} / ${totalPages}`;
    pag.style.display = "flex";

    prevBtn.disabled = STATE.livePage <= 1;
    prevBtn.classList.toggle("disabled", STATE.livePage <= 1);
    prevBtn.onclick = () => {
        if (STATE.livePage > 1) loadLiveTV(STATE.livePage - 1);
    };

    nextBtn.disabled = STATE.livePage >= totalPages;
    nextBtn.classList.toggle("disabled", STATE.livePage >= totalPages);
    nextBtn.onclick = () => {
        if (STATE.livePage < totalPages) loadLiveTV(STATE.livePage + 1);
    };
}

/* =========================================================
   NORTHLIVE — LECTEUR TV INTÉGRÉ (AVEC HLS)
========================================================= */

let currentLiveServer = "";

async function playLiveChannel(channelRoute, channelName, server = currentLiveServer) {
    console.log("[Live] playLiveChannel called:", { channelRoute, channelName, server });
    showElement(DOM.playerSection);
    if (DOM.playerTitle) DOM.playerTitle.textContent = `EN DIRECT : ${channelName}`;
    if (DOM.playerMessage) DOM.playerMessage.textContent = "Chargement du flux...";
    if (DOM.playerSection) DOM.playerSection.scrollIntoView({ behavior: "smooth" });

    // Create server selector immediately
    createServerSelector();

    try {
        const serverParam = server ? `&server=${encodeURIComponent(server)}` : "";
        const res = await fetch(`/api/live?route=${encodeURIComponent(channelRoute)}${serverParam}`);
        const data = await res.json();

        if (!res.ok || !data.url) {
            throw new Error(data.error || "Flux indisponible.");
        }

        const player = initializePlayer();
        if (!player) return;
        player.setLiveMode(true);

        if (STATE.hls) {
            try { STATE.hls.destroy(); } catch(_) {}
            STATE.hls = null;
        }

        const streamUrl = data.url;

        if (window.Hls && Hls.isSupported()) {
            const hls = new Hls();
            STATE.hls = hls;
            hls.loadSource(streamUrl);
            hls.attachMedia(DOM.video);
            hls.on(Hls.Events.MANIFEST_PARSED, function() {
                player.play().catch(() => {
                    if (DOM.playerMessage) DOM.playerMessage.textContent = "Clique sur Lecture.";
                });
            });
        } else if (DOM.video.canPlayType('application/vnd.apple.mpegurl')) {
            DOM.video.src = streamUrl;
            player.play().catch(() => {});
        } else {
            throw new Error("HLS non supporté par ce navigateur.");
        }

        if (DOM.playerMessage) DOM.playerMessage.textContent = "";
        if (player.setTitle) player.setTitle(`EN DIRECT : ${channelName}`);

        // Store current channel info for server switching
        STATE.currentLiveChannel = { route: channelRoute, name: channelName };
        currentLiveServer = server || data.server || "";
        
        // Fetch available servers for this channel
        fetchLiveServers(channelRoute);

    } catch (err) {
        console.error("[Live] Play error:", err);
        if (DOM.playerMessage) DOM.playerMessage.textContent = "Impossible de lire cette chaîne (flux introuvable).";
    }
}

async function fetchLiveServers(channelRoute) {
    try {
        const res = await fetch(`/api/live/servers?route=${encodeURIComponent(channelRoute)}`);
        const data = await res.json();
        if (data.servers && data.servers.length > 0) {
            STATE.liveServers = data.servers;
            updateServerSelector();
        }
    } catch (err) {
        console.warn("[Live] Failed to fetch servers:", err);
    }
}

function updateServerSelector() {
    const selector = document.getElementById("liveServerSelector");
    if (!selector) return;
    
    const servers = STATE.liveServers || [];
    // Always show selector with at least "Auto" option
    const options = [{ id: "auto", name: "Auto" }, ...servers];
    selector.style.display = "inline-block";
    selector.innerHTML = options.map(s => 
        `<option value="${escapeHTML(s.id)}" ${s.id === currentLiveServer ? "selected" : ""}>${escapeHTML(s.name)}</option>`
    ).join("");
    selector.value = currentLiveServer || "auto";
}

function createServerSelector() {
    if (document.getElementById("liveServerSelector")) return;
    
    const selector = document.createElement("select");
    selector.id = "liveServerSelector";
    selector.className = "live-server-selector";
    selector.style.cssText = "margin-left:10px;padding:6px 10px;border:1px solid var(--border);border-radius:6px;background:var(--bg);color:#fff;font-size:12px;font-family:inherit;cursor:pointer;display:none;";
    
    selector.addEventListener("change", async () => {
        const server = selector.value;
        if (STATE.currentLiveChannel) {
            currentLiveServer = server;
            await playLiveChannel(STATE.currentLiveChannel.route, STATE.currentLiveChannel.name, server);
        }
    });
    
    const playerHeading = document.querySelector(".player-heading");
    if (playerHeading) {
        playerHeading.appendChild(selector);
    }
}

function closePlayer() { 
    if (STATE.hls) {
        try { STATE.hls.destroy(); } catch(_) {}
        STATE.hls = null;
    }
    if (STATE.player) {
        STATE.player.setLiveMode(false);
        STATE.player.pause();
        STATE.player.reset();
    } 
    stopResumeTick(); 
    hideElement(DOM.playerSection); 
}

/* =========================================================
   ROUTING
========================================================= */
function buildSearchUrl(q) { return `/search/${encodeURIComponent(q.trim())}`; }
function buildWatchUrl(title, season, episode) {
    const slug = slugify(title);
    if (season && episode) return `/watch/${slug}/s${season}/e${episode}`;
    if (season) return `/watch/${slug}/s${season}`;
    return `/watch/${slug}`;
}
function buildResumeUrl(title, season, episode) {
    return buildWatchUrl(title, season, episode);
}
function pushUrl(url) { if (location.pathname + location.search === url) return; history.pushState({ rayko: true }, "", url); }

function parseRoute() {
    const path = decodeURIComponent(location.pathname);
    const parts = path.split("/").filter(Boolean);
    if (parts[0] === "search" && parts[1]) return { type: "search", query: parts[1] };
    if (parts[0] === "watch" && parts[1]) {
        const route = { type: "watch", slug: parts[1] };
        const sm = parts[2]?.match(/^s(\d+)$/i); if (sm) route.season = Number(sm[1]);
        const em = parts[3]?.match(/^e(\d+)$/i); if (em) route.episode = Number(em[1]);
        return route;
    }
    return { type: "home" };
}

function findMediaBySlug(slug) { return STATE.currentSearch.find(m => slugify(getMediaTitle(m)) === slug) || null; }

async function applyRoute(route) {
    if (route.type === "search") { if (DOM.searchInput) DOM.searchInput.value = route.query; await searchMedia(route.query, { fromRoute: true }); return; }
    if (route.type === "watch") {
        let media = findMediaBySlug(route.slug);
        if (!media) { const guess = route.slug.replace(/-/g, " "); await searchMedia(guess, { fromRoute: true }); media = findMediaBySlug(route.slug); }
        if (!media) { setMessage("Contenu introuvable."); return; }
        await openMedia(media, { fromRoute: true });
        if (route.season) { await loadSeason(route.season); if (route.episode) await playEpisode(route.season, route.episode, { fromRoute: true }); }
    }
}

/* =========================================================
   API
========================================================= */
async function apiRequest(endpoint) {
    const res = await fetch(CONFIG.API_BASE + endpoint, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`Erreur HTTP ${res.status}`);
    const json = await res.json();
    if (json?.type === "error") throw new Error(json.message || "Erreur API");
    return json;
}

async function apiRequestAuth(endpoint, options = {}) {
    const res = await fetch(CONFIG.API_BASE + endpoint, {
        ...options,
        headers: { Accept: "application/json", ...authHeaders(), ...(options.headers || {}) }
    });
    if (!res.ok) throw new Error(`Erreur HTTP ${res.status}`);
    const json = await res.json();
    if (json?.type === "error") throw new Error(json.message || "Erreur API");
    return json;
}

function setApiStatus(online, message = "") {
    const msg = message || (online ? "API connectée" : "API indisponible");
    const el = document.getElementById("apiStatusText");
    if (el) el.textContent = msg;
    DOM.apiIndicator?.classList.toggle("online", online);
    DOM.apiIndicator?.classList.toggle("offline", !online);
}

/* =========================================================
   RECHERCHE
========================================================= */
function extractSearchResults(response) {
    const data = getData(response); const items = data?.items;
    if (Array.isArray(items)) return items;
    if (Array.isArray(items?.data)) return items.data;
    if (Array.isArray(items?.movies?.items)) return items.movies.items;
    if (Array.isArray(items?.series?.items)) return items.series.items;
    if (Array.isArray(items?.results)) return items.results;
    if (Array.isArray(data?.results)) return data.results;
    if (Array.isArray(data?.medias)) return data.medias;
    if (items && getMediaId(items)) return [items];
    return [];
}

async function searchMedia(query, options = {}) {
    if (!query.trim()) { setMessage("Entre un titre."); return; }
    const requestId = ++STATE.searchRequestId;
    STATE.explorerFilter = null;
    setExplorerFilter(null);
    renderExplorerPagination();
    DOM.mediaGrid?.removeAttribute("aria-busy");
    if (DOM.catalogMessage) DOM.catalogMessage.style.display = "none";
    setMessage("Recherche…");
    if (DOM.mediaGrid) DOM.mediaGrid.innerHTML = "";
    hideElement(DOM.detailSection); hideElement(DOM.playerSection);
    if (!options.fromRoute) pushUrl(buildSearchUrl(query));

    try {
        const response = await apiRequest(CONFIG.ENDPOINTS.SEARCH(query));
        if (requestId !== STATE.searchRequestId) return;
        const results = extractSearchResults(response);
        STATE.currentSearch = results;
        renderMediaGrid(results, openMedia);
        setApiStatus(true);
        setMessage(results.length ? "" : "Aucun résultat.");
    } catch (error) {
        if (requestId !== STATE.searchRequestId) return;
        setMessage("Impossible de charger les résultats.");
        setApiStatus(false);
    }
}

function renderMediaGrid(results, onSelect) {
    if (!DOM.mediaGrid) return;
    DOM.mediaGrid.innerHTML = "";
    if (DOM.resultCount) DOM.resultCount.textContent = results.length;

    results.forEach(media => {
        const id = getMediaId(media); if (!id) return;
        const title = getMediaTitle(media);
        const year = getMediaYear(media);
        const type = mediaKind(media);
        const card = document.createElement("article");
        card.className = "media-card";
        card.tabIndex = 0;
        card.innerHTML = `
            <div class="media-poster">
                <span class="media-type">${type}</span>
            </div>
            <div class="media-card-info">
                <h3>${escapeHTML(title)}</h3>
                <span><span class="list-kind">${type} · </span>${escapeHTML(year || "Date inconnue")}</span>
            </div>`;
        renderCardPoster(card.querySelector(".media-poster"), media, DOM.mediaGrid);
        card.dataset.mediaId = String(id);
        card.setAttribute("role", "button");
        card.addEventListener("click", () => onSelect(media));
        card.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                card.click();
            }
        });
        DOM.mediaGrid.appendChild(card);
    });
}

/* =========================================================
   SHEET + DETAILS
========================================================= */
function extractSheet(response) {
    let data = response?.data ?? response;
    for (let i = 0; i < 4; i++) {
        if (!data || typeof data !== "object") break;
        if (Array.isArray(data)) { data = data[0]; continue; }
        if (data.items && !Array.isArray(data.items) && typeof data.items === "object") { data = data.items; continue; }
        if (data.media && typeof data.media === "object") { data = data.media; continue; }
        break;
    }
    return data;
}

async function openMedia(media, options = {}) {
    const id = getMediaId(media); if (!id) return;
    STATE.detailOrigin = options.source ? { url: options.returnTo, section: options.source, focus: document.activeElement } : null;
    if (!options.fromRoute) pushUrl(buildWatchUrl(getMediaTitle(media)));
    const requestId = ++STATE.sheetRequestId;
    STATE.seasonLoadId++; STATE.episodeRequestId++;
    STATE.currentMedia = media; STATE.currentSheet = null; STATE.currentSeason = 1; STATE.currentEpisode = 1;
    STATE.currentEpisodes = []; STATE.seasonNumbers = []; STATE.seasonCache.clear(); STATE.isLoadingEpisode = false;
    hideElement(DOM.playerSection); showElement(DOM.detailSection);
    if (DOM.detailContent) DOM.detailContent.innerHTML = `<div class="detail-loading"><div class="loading-spinner"></div><p>Chargement...</p></div>`;
    DOM.detailSection?.scrollIntoView({ behavior: motionReduced() ? "instant" : "smooth", block: "start" });

    try {
        const response = await apiRequest(CONFIG.ENDPOINTS.SHEET(id));
        if (requestId !== STATE.sheetRequestId) return;
        const rawSheet = extractSheet(response);
        if (!rawSheet || typeof rawSheet !== "object") throw new Error("Réponse invalide.");
        const sheet = { ...media, ...rawSheet, id: rawSheet.id ?? id, type: rawSheet.type ?? media.type, title: rawSheet.title ?? media.title };
        STATE.currentSheet = sheet;
        renderDetail(sheet); showElement(DOM.detailSection);
        if (getMediaType(sheet) === "tv") await initializeSeries(sheet, requestId);
    } catch (error) {
        if (requestId !== STATE.sheetRequestId) return;
        DOM.detailContent.innerHTML = `<div class="error-message"><h3>Erreur.</h3><p>${escapeHTML(error.message)}</p></div>`;
        showElement(DOM.detailSection);
    }
}

function getSeasonNumbers(sheet) {
    const found = new Set();
    const seasonData = sheet?.seasons ?? sheet?.season_list ?? sheet?.seasonList ?? sheet?.available_seasons ?? sheet?.availableSeasons;
    if (typeof seasonData === "number" || (typeof seasonData === "string" && /^\d+$/.test(seasonData))) {
        const c = Number(seasonData); if (c > 0 && c < 100) for (let n = 1; n <= c; n++) found.add(n);
    }
    if (Array.isArray(seasonData)) {
        seasonData.forEach((season, index) => {
            let n = null;
            if (typeof season === "number") n = season;
            else if (typeof season === "string") { const m = season.match(/\d+/); if (m) n = Number(m[0]); }
            else if (season && typeof season === "object") { n = season.season_number ?? season.seasonNumber ?? season.number ?? season.season ?? null; }
            if (n !== null && Number(n) >= 0) found.add(Number(n));
            else if (seasonData.length) found.add(index + 1);
        });
    }
    const urls = Array.isArray(sheet?.urls) ? sheet.urls : [];
    urls.forEach(item => {
        const url = typeof item === "string" ? item : item?.url;
        if (url) for (const match of String(url).matchAll(/\/S(\d+)\/E\d+/gi)) found.add(Number(match[1]));
    });
    if (!found.size) {
        const c = Number(sheet?.season_count ?? sheet?.number_of_seasons ?? sheet?.numberOfSeasons ?? 0);
        if (c > 0 && c < 100) for (let n = 1; n <= c; n++) found.add(n);
    }
    return [...found].filter(n => Number.isInteger(n) && n >= 0).sort((a, b) => a - b);
}

function getSeasonCount(sheet) { return getSeasonNumbers(sheet).length; }

async function initializeSeries(sheet, requestId) {
    const seasons = getSeasonNumbers(sheet); STATE.seasonNumbers = seasons;
    if (!seasons.length) { showSeasonError("Aucune saison détectée."); return; }
    renderSeasonSelector(seasons);
    if (requestId !== STATE.sheetRequestId) return;
    await loadSeason(seasons[0]);
}

function renderSeasonSelector(seasons) {
    const container = document.getElementById("seasonSelector"); if (!container) return;
    container.innerHTML = `
        <div class="season-selector">
            <label for="seasonSelect">Choisir une saison</label>
            <select id="seasonSelect">${seasons.map(n => `<option value="${n}">Saison ${n}</option>`).join("")}</select>
        </div>
        <div id="seasonEpisodes"><p class="loading-text">Chargement des épisodes...</p></div>`;
    container.querySelector("#seasonSelect").addEventListener("change", ev => loadSeason(Number(ev.target.value)));
}

function extractEpisodeArray(response) {
    const data = getData(response);
    const c = [data?.episodes, data?.items?.episodes, data?.items?.items, data?.items, data?.results, data?.data?.episodes, data?.data?.items, data?.season?.episodes];
    for (const cand of c) if (Array.isArray(cand)) return cand;
    if (data && typeof data === "object") for (const v of Object.values(data)) { if (Array.isArray(v) && v.some(i => i && typeof i === "object" && (i.episode || i.episode_number || i.episodeNumber || i.url))) return v; }
    return [];
}

function getEpisodeNumber(ep, index) { return Number(ep?.episode ?? ep?.episode_number ?? ep?.episodeNumber ?? ep?.number ?? index + 1); }
function getEpisodeTitle(ep, index) { return ep?.title || ep?.name || ep?.episode_title || `Épisode ${getEpisodeNumber(ep, index)}`; }
function getEpisodeOverview(ep) { return ep?.overview || ep?.description || ep?.synopsis || ""; }
function getEpisodePoster(ep) { return normalizeImageUrl(ep?._stillUrl || ep?.still_path || ep?.image || ep?.thumbnail || ep?.poster_path || ""); }

function getEpisodesFromSheet(sheet, seasonNumber) {
    const urls = Array.isArray(sheet?.urls) ? sheet.urls : []; const found = [];
    urls.forEach(item => {
        const url = typeof item === "string" ? item : item?.url; if (!url) return;
        const m = String(url).match(/\/S(\d+)\/E(\d+)/i); if (!m) return;
        if (Number(m[1]) !== seasonNumber) return;
        found.push({ episode: Number(m[2]), title: `Épisode ${m[2]}`, url });
    });
    found.sort((a, b) => a.episode - b.episode); return found;
}

async function loadSeason(seasonNumber) {
    const id = getCurrentMediaId(); const sheet = STATE.currentSheet; if (!id || !sheet) return;
    const loadId = ++STATE.seasonLoadId; STATE.currentSeason = seasonNumber;
    const container = document.getElementById("seasonEpisodes");
    if (container) container.innerHTML = `<div class="season-loading"><div class="loading-spinner"></div><p>Chargement saison ${seasonNumber}...</p></div>`;
    try {
        let episodes = STATE.seasonCache.get(seasonNumber);
        if (!episodes) {
            const response = await apiRequest(CONFIG.ENDPOINTS.SEASON(id, seasonNumber));
            if (loadId !== STATE.seasonLoadId) return;
            episodes = extractEpisodeArray(response);
            episodes = episodes.map((ep, i) => ({ ...ep, episode: getEpisodeNumber(ep, i) }));
            episodes.sort((a, b) => a.episode - b.episode);
            if (!episodes.length) episodes = getEpisodesFromSheet(sheet, seasonNumber);
            if (episodes.some(ep => !getEpisodePoster(ep))) {
                const tmdbId = await resolveTmdbId(sheet);
                if (tmdbId) {
                    const stills = await fetchTmdbSeasonStills(tmdbId, seasonNumber);
                    episodes = episodes.map(ep => {
                        if (getEpisodePoster(ep)) return ep;
                        const still = stills.get(Number(ep.episode));
                        return still ? { ...ep, _stillUrl: still } : ep;
                    });
                }
            }
            STATE.seasonCache.set(seasonNumber, episodes);
        }
        if (loadId !== STATE.seasonLoadId) return;
        STATE.currentEpisodes = episodes; renderEpisodes(episodes, seasonNumber);
    } catch (error) {
        if (loadId !== STATE.seasonLoadId) return;
        const fallback = getEpisodesFromSheet(sheet, seasonNumber); STATE.currentEpisodes = fallback;
        if (fallback.length) renderEpisodes(fallback, seasonNumber);
        else if (container) container.innerHTML = `<p class="error-message">Impossible de charger la saison ${seasonNumber}.</p>`;
    }
}

function renderEpisodes(episodes, seasonNumber) {
    const container = document.getElementById("seasonEpisodes"); if (!container) return;
    if (!episodes.length) { container.innerHTML = `<p class="empty-message">Aucun épisode.</p>`; return; }
    const seriesPoster = getMediaPoster(STATE.currentSheet);
    container.innerHTML = `
        <div class="episodes-header"><h3>Saison ${seasonNumber}</h3><span>${episodes.length} épisodes</span></div>
        <div class="episodes-list">
            ${episodes.map((ep, i) => {
                const n = getEpisodeNumber(ep, i); const title = getEpisodeTitle(ep, i); const ov = getEpisodeOverview(ep); const poster = getEpisodePoster(ep);
                const thumb = poster ? `<img src="${escapeHTML(poster)}" alt="" loading="lazy">` : seriesPoster ? `<img src="${escapeHTML(seriesPoster)}" alt="" loading="lazy" style="object-fit:cover;filter:blur(6px) brightness(0.5);">` : `<div class="episode-placeholder">▶</div>`;
                return `
                    <article class="episode-card">
                        <div class="episode-thumbnail">${thumb}<span class="episode-number-badge">E${n}</span></div>
                        <div class="episode-info"><h4>${n}. ${escapeHTML(title)}</h4>${ov ? `<p>${escapeHTML(ov)}</p>` : ""}</div>
                        <button class="episode-play-button" data-episode="${n}" type="button">▶ Regarder</button>
                    </article>`;
            }).join("")}
        </div>`;
    container.querySelectorAll("[data-episode]").forEach(btn => btn.addEventListener("click", () => playEpisode(seasonNumber, Number(btn.dataset.episode))));
}

function showSeasonError(msg) { const c = document.getElementById("seasonEpisodes"); if (c) c.innerHTML = `<p class="error-message">${escapeHTML(msg)}</p>`; }

function renderDetail(sheet) {
    if (!DOM.detailContent) return;
    const title = getMediaTitle(sheet); const poster = getMediaPoster(sheet); const backdrop = getMediaBackdrop(sheet); const year = getMediaYear(sheet);
    const isSeries = getMediaType(sheet) === "tv"; const overview = sheet?.overview || sheet?.synopsis || sheet?.description || "Aucun synopsis.";
    const cats = Array.isArray(sheet?.categories) ? sheet.categories : []; const runtime = formatDuration(sheet?.runtime); const sc = getSeasonCount(sheet);
    DOM.detailContent.innerHTML = `
        <div class="detail-backdrop" ${backdrop ? `style="background-image:url('${escapeHTML(backdrop)}')"` : ""}></div>
        <div class="detail-layout">
            <div class="detail-poster">${poster ? `<img src="${escapeHTML(poster)}" alt="${escapeHTML(title)}">` : `<div class="poster-placeholder">R</div>`}</div>
            <div class="detail-information">
                <h1>${escapeHTML(title)}</h1>
                <div class="detail-meta">${year ? `<span>${escapeHTML(year)}</span>` : ""}<span>${isSeries ? "Série / Anime" : "Film"}</span>${runtime ? `<span>${escapeHTML(runtime)}</span>` : ""}${isSeries && sc ? `<span>${sc} saisons</span>` : ""}</div>
                ${cats.length ? `<div class="detail-categories">${cats.map(c => `<span>${escapeHTML(typeof c === "string" ? c : c?.name || c?.title || "")}</span>`).join("")}</div>` : ""}
                <h3>Synopsis</h3>
                <p class="detail-overview">${escapeHTML(overview)}</p>
                ${isSeries ? `<div id="seasonSelector"><p>Préparation...</p></div>` : `<button id="moviePlayButton" type="button">▶ Regarder le film</button>`}
            </div>
        </div>`;
    if (!isSeries) document.getElementById("moviePlayButton")?.addEventListener("click", () => playMovie(sheet));
}

/* =========================================================
   PLAYER (vidéo HTML natif)
========================================================= */
function initializePlayer() {
    if (STATE.player) return STATE.player;
    if (!DOM.video) return null;

    const v = DOM.video;
    const handlers = {};

    const ui = window.RaykoUI ? RaykoUI.attach(v) : null;

    STATE.player = {
        el() { return v; },
        play() { return v.play(); },
        pause() { v.pause(); },
        paused() { return v.paused; },
        playing() { return !v.paused; },
        currentTime(val) { if (val === undefined) return v.currentTime; v.currentTime = val; },
        duration() { return v.duration || 0; },
        readyState() { return v.readyState >= 1 ? 1 : 0; },
        volume(val) { if (val === undefined) return v.volume; v.volume = val; },
        muted(val) { if (val === undefined) return v.muted; v.muted = val; },
        setTitle(t) { if (ui && ui._ry) ui._ry.setTitle(t); },
        setLiveMode(enabled) { if (ui && ui._ry) ui._ry.setLiveMode(enabled); },
        src(obj) {
            const s = obj && obj.src ? obj.src : obj;
            const t = obj && obj.type ? obj.type : "";
            v.src = s;
            if (t) {
                const old = v.querySelector("source");
                if (old) old.remove();
                const se = document.createElement("source");
                se.src = s; se.type = t;
                v.appendChild(se);
            }
            v.load();
        },
        reset() {
            try { v.pause(); } catch (_) {}
            v.removeAttribute("src");
            v.querySelectorAll("source").forEach(x => x.remove());
            v.load();
        },
        on(type, fn) { (handlers[type] = handlers[type] || []).push(fn); v.addEventListener(type, fn); },
        once(type, fn) {
            const onceFn = (d) => { this.off(type, onceFn); fn(d); };
            this.on(type, onceFn);
        },
        off(type, fn) {
            if (!handlers[type]) return;
            handlers[type] = handlers[type].filter(f => f !== fn);
            v.removeEventListener(type, fn);
        },
        showNext() {},
        requestFullscreen() { return (ui || v).requestFullscreen?.(); },
        exitFullscreen() { return document.exitFullscreen?.(); },
        isFullscreen() { return !!document.fullscreenElement; },
        toggleFullscreen() {
            if (!document.fullscreenElement) (ui || v).requestFullscreen?.();
            else document.exitFullscreen?.();
        }
    };

    STATE.player.on("pause", () => {
        if (resumePauseTimer) clearTimeout(resumePauseTimer);
        resumePauseTimer = setTimeout(() => {
            STATE.activeResumeKey = null;
            const entries = getResumeEntries();
            const ent = entries.find(e => e.status === "active");
            if (ent) { ent.status = null; saveResumeEntries(entries); renderResumeGrid(); }
        }, 30000);
    });
    STATE.player.on("play", () => {
        if (resumePauseTimer) { clearTimeout(resumePauseTimer); resumePauseTimer = null; }
    });

    return STATE.player;
}

function getSubtitles(response) {
    const data = getData(response) || {};
    const lists = [data.subtitles, data.captions, data.tracks, data.items && data.items.subtitles, data.items && data.items.tracks];
    const out = [];
    lists.filter(Array.isArray).flat().forEach(x => {
        const u = typeof x === "string" ? x : x && (x.url || x.file || x.src);
        if (u && /^https:\/\//i.test(u)) out.push({ url: u, label: (x && (x.label || x.name || x.lang || x.language)) || "Sous-titres", lang: (x && (x.lang || x.language)) || "" });
    });
    return out;
}

function applySubtitles(response) {
    const ui = DOM.video && DOM.video._ryRoot;
    if (!ui || !ui._ry) return;
    ui._ry.resetSubs();
    const subs = getSubtitles(response);
    if (subs.length) ui._ry.setSubtitles(subs);
}

function sourceLabel(src, i) {
    const raw = typeof src === "string" ? "" : (src.name || src.label || src.lang || "");
    const label = String(raw).replace(/^\s*pulse\s*\|\s*/i, "").trim();
    return label || `Version ${i + 1}`;
}

function parseQuality(label) {
    const l = String(label || "").toLowerCase();
    if (l.includes("1080") || l.includes("fhd") || l.includes("full hd")) return "1080p";
    if (l.includes("720") || l.includes("hd")) return "720p";
    if (l.includes("480") || l.includes("sd")) return "480p";
    if (l.includes("360")) return "360p";
    return "auto";
}

function collectSources(list) {
    const arr = Array.isArray(list) ? list : [];
    const seen = new Set(), out = [];
    arr.forEach(i => {
        const u = typeof i === "string" ? i : i?.stream_url || i?.url;
        if (!u || !isAuthorizedMediaUrl(u) || seen.has(u)) return;
        seen.add(u); 
        const label = sourceLabel(i, out.length);
        out.push({ url: u, label, quality: parseQuality(label) });
    });
    // Sort by quality: 1080p > 720p > 480p > 360p > auto
    const qualityOrder = { "1080p": 4, "720p": 3, "480p": 2, "360p": 1, "auto": 0 };
    out.sort((a, b) => (qualityOrder[b.quality] || 0) - (qualityOrder[a.quality] || 0));
    return out;
}

function updateLanguageMenu(sources, currentUrl) {
    if (sources) STATE.sources = sources;
    if (currentUrl) STATE.currentSourceUrl = currentUrl;
    const ui = DOM.video && DOM.video._ryRoot;
    if (!ui || !ui._ry) return;
    const hls = STATE.hls;
    const langItems = [];
    const qualItems = [];
    const versions = STATE.sources || [];
    const audios = hls && Array.isArray(hls.audioTracks) ? hls.audioTracks : [];
    
    // Group by quality
    const qualityGroups = {};
    versions.forEach(s => {
        const q = s.quality || "auto";
        if (!qualityGroups[q]) qualityGroups[q] = [];
        qualityGroups[q].push(s);
    });
    
    // Quality selector (1080p VIP only)
    const qualityOrder = ["1080p", "720p", "480p", "360p", "auto"];
    const availableQualities = qualityOrder.filter(q => qualityGroups[q] && qualityGroups[q].length > 0);
    
    if (availableQualities.length > 1) {
        const currentQuality = STATE.currentQuality || "auto";
        availableQualities.forEach(q => {
            const isVip = authUser && (authUser.role === "vip" || authUser.role === "admin" || authUser.paid);
            const locked = q === "1080p" && !isVip;
            qualItems.push({
                label: `${q}${locked ? " 🔒 VIP" : ""}`,
                active: q === currentQuality,
                disabled: locked,
                onSelect: () => {
                    if (locked) {
                        ensureLiveAccess(); // Shows payment modal
                        return;
                    }
                    const source = qualityGroups[q]?.[0];
                    if (source) {
                        const v = DOM.video; const t = v.currentTime || 0; const wasPlaying = !v.paused;
                        STATE.currentQuality = q;
                        STATE.currentSourceUrl = source.url;
                        setPlayerSource(source.url, { resumeAt: t, keepSources: true, autoplay: wasPlaying });
                        updateLanguageMenu();
                    }
                }
            });
        });
    }
    
    // Version sources (individual streams)
    if (versions.length > 1) versions.forEach(s => langItems.push({
        label: audios.length > 1 ? `Version : ${s.label}` : s.label,
        active: s.url === STATE.currentSourceUrl,
        onSelect: () => {
            const v = DOM.video; const t = v.currentTime || 0; const wasPlaying = !v.paused;
            STATE.currentSourceUrl = s.url;
            setPlayerSource(s.url, { resumeAt: t, keepSources: true, autoplay: wasPlaying });
            updateLanguageMenu();
        }
    }));
    if (audios.length > 1) audios.forEach((a, i) => langItems.push({
        label: (versions.length > 1 ? "Audio : " : "") + (a.name || (a.lang || "").toUpperCase() || `Piste ${i + 1}`),
        active: hls.audioTrack === i,
        onSelect: () => { hls.audioTrack = i; updateLanguageMenu(); }
    }));
    
    ui._ry.setLanguages({ langs: langItems, quals: qualItems });
}

function setPlayerSource(url, opts = {}) {
    const player = initializePlayer();
    if (!player) return;
    const resumeAt = opts.resumeAt || 0;
    const autoplay = opts.autoplay !== false;
    if (!opts.keepSources) { STATE.sources = []; STATE.currentSourceUrl = url; try { DOM.video._ryRoot?._ry?.setLanguages([]); } catch (_) {} }
    try { DOM.video._ryRoot?._ry?.resetSubs(); if (!opts.keepSources) DOM.video._ryRoot?._ry?.setNext(null); } catch (_) {}
    if (!isAuthorizedMediaUrl(url)) { if (DOM.playerMessage) DOM.playerMessage.textContent = "Source non autorisée."; return; }

    if (STATE.hls) { try { STATE.hls.destroy(); } catch(_) {} STATE.hls = null; }

    const isHLS = /\.m3u8($|\?)/i.test(url);
    if (isHLS && window.Hls && Hls.isSupported()) {
        const hls = new Hls({ subtitleDisplay: false });
        STATE.hls = hls;
        DOM.video._ryRoot?._ry?.setSubtitleHook((tr, idx) => {
            if (STATE.hls !== hls) return;
            if (!tr) { hls.subtitleTrack = -1; return; }
            const list = hls.subtitleTracks || [];
            let i = list.findIndex(x => (x.name && x.name === tr.label) || (x.lang && x.lang === tr.language && x.name === tr.label));
            if (i < 0) i = idx;
            hls.subtitleTrack = i;
        });
        const refreshLangs = () => updateLanguageMenu();
        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, refreshLangs);
        hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, refreshLangs);
        hls.on(Hls.Events.MANIFEST_PARSED, refreshLangs);
        hls.loadSource(url);
        hls.attachMedia(DOM.video);
        hls.on(Hls.Events.MANIFEST_PARSED, function() {
            if (resumeAt) DOM.video.currentTime = resumeAt;
            if (autoplay) player.play().catch(() => {});
        });
    } else {
        player.src({ src: url, type: isHLS ? "application/x-mpegURL" : "video/mp4" });
        if (resumeAt) DOM.video.addEventListener("loadedmetadata", () => { DOM.video.currentTime = resumeAt; }, { once: true });
        if (autoplay) player.play().catch(() => { if (DOM.playerMessage) DOM.playerMessage.textContent = "Clique sur Lecture."; });
    }
    if (DOM.playerMessage) DOM.playerMessage.textContent = "";
}

function isAuthorizedMediaUrl(url) {
    try { const u = new URL(url); return u.protocol === "https:" && CONFIG.AUTHORIZED_MEDIA_HOSTS.includes(u.hostname); } catch { return false; }
}

function getStreamUrl(response) {
    const data = getData(response);
    const sources = [...(Array.isArray(data?.sources) ? data.sources : []), ...(Array.isArray(data?.items?.sources) ? data.items.sources : []), ...(Array.isArray(data?.items) ? data.items : [])];
    const src = sources.find(i => { const u = typeof i === "string" ? i : i?.stream_url || i?.url; return u && isAuthorizedMediaUrl(u); });
    if (src) return typeof src === "string" ? src : src.stream_url || src.url;
    const direct = data?.stream_url || data?.url || data?.items?.stream_url || data?.items?.url;
    return direct && isAuthorizedMediaUrl(direct) ? direct : "";
}

// Films et séries utilisent chacun leur propre route, sans requête de secours.
async function resolvePlaybackStream(endpoint, isCurrent = () => true) {
    if (!isCurrent()) return null;
    const response = await apiRequest(endpoint);
    if (!isCurrent()) return null;
    const url = getStreamUrl(response);
    return url ? { response, url } : null;
}

function applyPlaybackStream(response, url) {
    setPlayerSource(url);
    applySubtitles(response);
    const d = getData(response) || {};
    updateLanguageMenu(collectSources([
        ...(Array.isArray(d.sources) ? d.sources : []),
        ...(Array.isArray(d.items?.sources) ? d.items.sources : []),
        ...(Array.isArray(d.items) ? d.items : [])
    ]), url);
}

function openPlayer(title) {
    showElement(DOM.playerSection);
    if (DOM.playerTitle) DOM.playerTitle.textContent = title;
    if (DOM.playerMessage) DOM.playerMessage.textContent = "Préparation...";
    const player = initializePlayer();
    if (player && player.setTitle) player.setTitle(title);
    ensureDownloadPanel();
    DOM.playerSection?.scrollIntoView({ behavior: motionReduced() ? "instant" : "smooth", block: "start" });
    startResumeTick();
}

/* =========================================================
   TÉLÉCHARGEMENTS
========================================================= */
function ensureDownloadPanel() {
    if (document.getElementById("downloadPanel")) return;
    const panel = document.createElement("section");
    panel.id = "downloadPanel"; panel.className = "download-panel";
    panel.innerHTML = `
        <div class="download-actions">
            <button type="button" id="downloadCurrentButton" class="download-button">⬇ Télécharger cet épisode</button>
            <button type="button" id="downloadRangeToggle" class="download-button secondary">▤ Plusieurs épisodes</button>
        </div>
        <div id="downloadRangeBox" class="download-range-box" hidden>
            <div class="download-range-fields">
                <label>Début<input id="downloadStartEpisode" type="number" min="1" value="1"></label>
                <label>Fin<input id="downloadEndEpisode" type="number" min="1" value="12"></label>
            </div>
            <button type="button" id="downloadRangeStart" class="download-button">▶ Commencer</button>
        </div>
        <div id="downloadProgressBox" class="download-progress-box" hidden>
            <div class="download-progress-heading"><strong id="downloadProgressTitle">Préparation...</strong><span id="downloadProgressPercent">0 %</span></div>
            <div class="download-progress-track"><div id="downloadProgressFill" class="download-progress-fill"></div></div>
            <p id="downloadProgressMessage" aria-live="polite">En attente</p>
            <div class="download-progress-buttons"><button type="button" id="downloadCancelButton" class="download-cancel-button">Annuler</button></div>
        </div>`;
    const nav = document.getElementById("episodeNavigation");
    if (nav) nav.insertAdjacentElement("afterend", panel); else DOM.playerSection?.appendChild(panel);

    document.getElementById("downloadCurrentButton")?.addEventListener("click", () => downloadEpisodes([{ season: STATE.currentSeason, episode: STATE.currentEpisode }]));
    document.getElementById("downloadRangeToggle")?.addEventListener("click", () => {
        const box = document.getElementById("downloadRangeBox"); box.hidden = !box.hidden;
        const nums = STATE.currentEpisodes.map((i, idx) => getEpisodeNumber(i, idx)).sort((a, b) => a - b);
        if (nums.length) { document.getElementById("downloadStartEpisode").value = nums[0]; document.getElementById("downloadEndEpisode").value = nums[nums.length - 1]; }
    });
    document.getElementById("downloadRangeStart")?.addEventListener("click", () => {
        const s = Number(document.getElementById("downloadStartEpisode").value); const e = Number(document.getElementById("downloadEndEpisode").value);
        const avail = STATE.currentEpisodes.map((i, idx) => getEpisodeNumber(i, idx)).sort((a, b) => a - b);
        if (!Number.isInteger(s) || !Number.isInteger(e) || s < 0 || e < s) { alert("Numéros invalides."); return; }
        const sel = avail.filter(n => n >= s && n <= e); if (!sel.length) { alert("Aucun épisode."); return; }
        downloadEpisodes(sel.map(ep => ({ season: STATE.currentSeason, episode: ep })));
    });
    document.getElementById("downloadCancelButton")?.addEventListener("click", () => {
        STATE.downloadCancelled = true;
        STATE.downloadController?.abort();
        if (STATE.downloadJob) fetch(`/api/download/${encodeURIComponent(STATE.downloadJob)}`, { method: "DELETE", headers: authHeaders() }).catch(() => {});
        setDownloadProgress(0, "Annulation", "Annulation en cours…");
    });
}

function setDownloadProgress(p, title, msg, indeterminate = false) {
    const box = document.getElementById("downloadProgressBox"); if (!box) return;
    const v = Math.max(0, Math.min(100, Number(p) || 0));
    const fill = document.getElementById("downloadProgressFill");
    const percent = document.getElementById("downloadProgressPercent");
    const heading = document.getElementById("downloadProgressTitle");
    const message = document.getElementById("downloadProgressMessage");
    box.hidden = false;
    const nextPercent = indeterminate ? "—" : `${Math.round(v)} %`;
    if (fill && fill.style.width !== `${v}%`) fill.style.width = `${v}%`;
    if (percent && percent.textContent !== nextPercent) percent.textContent = nextPercent;
    if (heading && heading.textContent !== title) heading.textContent = title;
    if (message && message.textContent !== msg) message.textContent = msg;
}

async function fetchEpisodeStream(season, episode, signal) {
    const id = getCurrentMediaId();
    if (!id) throw new Error("Fiche introuvable.");
    const endpoint = getMediaType(STATE.currentSheet ?? STATE.currentMedia) === "movie"
        ? CONFIG.ENDPOINTS.MOVIE(id)
        : CONFIG.ENDPOINTS.EPISODE(id, season, episode);
    const response = await fetch(CONFIG.API_BASE + endpoint, {
        headers: { Accept: "application/json" }, signal
    });
    if (!response.ok) throw new Error("Impossible de récupérer la source (HTTP " + response.status + ").");
    const data = await response.json();
    const url = getStreamUrl(data);
    if (!url) throw new Error("Aucune source autorisée pour S" + season + "E" + episode + ".");
    return url;
}

function safeDownloadName(v) {
    return String(v || "rayko-stream").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 100) || "rayko-stream";
}

async function downloadOneEpisode(season, episode, index, total) {
    const signal = STATE.downloadController?.signal;
    const url = await fetchEpisodeStream(season, episode, signal);
    if (STATE.downloadCancelled) throw new Error("Annulé.");
    const mediaTitle = safeDownloadName(getMediaTitle(STATE.currentSheet));
    const filename = mediaTitle + "_S" + String(season).padStart(2, "0") + "E" + String(episode).padStart(2, "0") + ".mp4";
    const response = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ url, filename }),
        signal
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || "Impossible de démarrer le téléchargement (HTTP " + response.status + ").");
    if (!payload.id) throw new Error("Le serveur n'a pas renvoyé d'identifiant de téléchargement.");
    const id = payload.id;
    STATE.downloadJob = id;

    try {
        if (!payload.key) throw new Error("Le serveur n’a pas fourni le lien de téléchargement sécurisé.");
        const nativeUrl = "/api/download/" + encodeURIComponent(id) + "/file?key=" + encodeURIComponent(payload.key);
        const anchor = document.createElement("a");
        anchor.href = nativeUrl;
        anchor.download = filename;
        anchor.rel = "noopener";
        anchor.style.display = "none";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setDownloadProgress(index / total * 100, "Épisode " + (index + 1) + "/" + total, "Démarrage du téléchargement dans le navigateur…", true);

        // Le fichier est transmis pendant sa conversion ; /status ne sert plus qu'à afficher la progression.
        while (!STATE.downloadCancelled) {
            const statusResponse = await fetch("/api/download/" + encodeURIComponent(id) + "/status", {
                headers: authHeaders(), cache: "no-store", signal
            });
            const status = await statusResponse.json().catch(() => ({}));
            if (!statusResponse.ok) throw new Error(status.error || "Impossible de lire la progression.");
            const current = Math.max(0, Math.min(100, Number(status.percent) || 0));
            const global = ((index + current / 100) / total) * 100;
            setDownloadProgress(global, "Épisode " + (index + 1) + "/" + total + " — S" + season + "E" + episode, status.message || "Téléchargement en cours…", status.percent == null);
            if (status.state === "error") throw new Error(status.error || "Le serveur n'a pas pu télécharger cet épisode.");
            if (status.state === "done") break;
            if (status.state === "cancelled") throw new Error("Téléchargement annulé.");
            await new Promise(resolve => setTimeout(resolve, 800));
        }
        if (STATE.downloadCancelled) throw new Error("Annulé.");
        setDownloadProgress(((index + 1) / total) * 100, "Épisode " + (index + 1) + "/" + total, "Téléchargement terminé.");
    } finally {
        if (STATE.downloadJob === id) STATE.downloadJob = null;
        if (STATE.downloadCancelled) {
            fetch("/api/download/" + encodeURIComponent(id), { method: "DELETE", headers: authHeaders() }).catch(() => {});
        }
    }
}

async function downloadEpisodes(queue) {
    if (!authToken) {
        setDownloadProgress(0, "Connexion requise", "Connecte-toi pour télécharger tes épisodes.");
        return;
    }
    if (STATE.downloadJob || STATE.downloadController) {
        setDownloadProgress(0, "Téléchargement en cours", "Attends la fin ou annule le téléchargement actuel.");
        return;
    }
    const cleanQueue = (Array.isArray(queue) ? queue : [])
        .filter(item => Number.isInteger(Number(item?.season)) && Number.isInteger(Number(item?.episode)) && Number(item.season) >= 0 && Number(item.episode) >= 0)
        .map(item => ({ season: Number(item.season), episode: Number(item.episode) }));
    if (!cleanQueue.length) {
        setDownloadProgress(0, "Aucun épisode", "Sélectionne au moins un épisode valide.");
        return;
    }
    STATE.downloadCancelled = false;
    STATE.downloadController = new AbortController();
    ensureDownloadPanel();
    const total = cleanQueue.length;
    setDownloadProgress(0, "Préparation", total + " épisode(s) dans la file.");
    try {
        for (let index = 0; index < total; index++) {
            if (STATE.downloadCancelled) break;
            await downloadOneEpisode(cleanQueue[index].season, cleanQueue[index].episode, index, total);
        }
        if (STATE.downloadCancelled) {
            setDownloadProgress(0, "Annulé", "Le téléchargement a été arrêté.");
        } else {
            setDownloadProgress(100, "Terminé", total + " épisode(s) téléchargé(s).");
        }
    } catch (error) {
        const message = error?.name === "AbortError" ? "Téléchargement annulé." : (error?.message || "Erreur de téléchargement.");
        setDownloadProgress(0, STATE.downloadCancelled ? "Annulé" : "Échec", message);
    } finally {
        STATE.downloadJob = null;
        STATE.downloadController = null;
        STATE.downloadCancelled = false;
    }
}

async function playMovie(sheet, options = {}) {
    const requestId = ++STATE.episodeRequestId;
    const isCurrent = () => requestId === STATE.episodeRequestId;
    if (!options.resuming) {
        enterRaykoFullscreen();
        await playCinematicTransition(getMediaTitle(sheet));
    }
    if (!isCurrent()) return;
    // Films : désactiver explicitement le mode TV en direct.
    initializePlayer()?.setLiveMode(false);
    if (!options.fromRoute) pushUrl(buildWatchUrl(getMediaTitle(sheet)));
    STATE.currentQuality = "auto";
    openPlayer(getMediaTitle(sheet));
    try {
        const id = getMediaId(sheet) ?? getCurrentMediaId();
        if (id) {
            const stream = await resolvePlaybackStream(CONFIG.ENDPOINTS.MOVIE(id), isCurrent);
            if (!isCurrent()) return;
            if (stream) {
                applyPlaybackStream(stream.response, stream.url);
                return;
            }
        }
        if (DOM.playerMessage) DOM.playerMessage.textContent = "Aucune source disponible.";
    } catch { if (isCurrent() && DOM.playerMessage) DOM.playerMessage.textContent = "Erreur."; }
}

async function playEpisode(seasonNumber, episodeNumber, options = {}) {
    // Une ancienne URL S1E1 ne doit pas faire passer un film par la route épisode.
    if (STATE.currentSheet && getMediaType(STATE.currentSheet) === "movie") {
        return playMovie(STATE.currentSheet, options);
    }
    if (!options.resuming) {
        enterRaykoFullscreen();
        const chosen = STATE.currentEpisodes.find((item, index) => getEpisodeNumber(item, index) === episodeNumber);
        const title = chosen?.title || chosen?.name || chosen?.episode_title;
        await playCinematicTransition(`${getMediaTitle(STATE.currentSheet)} · S${seasonNumber} E${episodeNumber}${title ? " — " + title : ""}`);
    }
    const id = getCurrentMediaId(); if (!id || STATE.isLoadingEpisode) return;
    // Épisodes : conserver le lecteur classique, sans badge EN DIRECT.
    initializePlayer()?.setLiveMode(false);
    const requestId = ++STATE.episodeRequestId; STATE.isLoadingEpisode = true;
    STATE.currentSeason = seasonNumber; STATE.currentEpisode = episodeNumber;
    STATE.currentQuality = "auto";
    if (!options.fromRoute) pushUrl(buildWatchUrl(getMediaTitle(STATE.currentSheet), seasonNumber, episodeNumber));
    const ep = STATE.currentEpisodes.find((i, idx) => getEpisodeNumber(i, idx) === episodeNumber);
    const epName = ep ? (ep.title || ep.name || ep.episode_title || "") : "";
    openPlayer(`${getMediaTitle(STATE.currentSheet)} — Saison ${seasonNumber}, Épisode ${episodeNumber}${epName ? ` — ${epName}` : ""}`);
    try {
        const isCurrent = () => requestId === STATE.episodeRequestId;
        const stream = await resolvePlaybackStream(CONFIG.ENDPOINTS.EPISODE(id, seasonNumber, episodeNumber), isCurrent);
        if (!isCurrent()) return;
        if (!stream) {
            if (DOM.playerMessage) DOM.playerMessage.textContent = "Aucune source disponible.";
            return;
        }
        applyPlaybackStream(stream.response, stream.url);
        renderEpisodeNavigation();
    } catch {
        if (requestId !== STATE.episodeRequestId) return;
        if (DOM.playerMessage) DOM.playerMessage.textContent = "Impossible de récupérer cet épisode.";
    } finally { if (requestId === STATE.episodeRequestId) STATE.isLoadingEpisode = false; }
}

async function navigateEpisode(direction) {
    const seasons = STATE.seasonNumbers; const cs = STATE.currentSeason, ce = STATE.currentEpisode;
    const nums = STATE.currentEpisodes.map((e, i) => getEpisodeNumber(e, i)).sort((a, b) => a - b); const idx = nums.indexOf(ce);
    if (direction > 0) {
        if (idx !== -1 && idx < nums.length - 1) { await playEpisode(cs, nums[idx + 1]); return; }
        const nextS = seasons[seasons.indexOf(cs) + 1];
        if (nextS !== undefined) {
            await loadSeason(nextS); const nn = STATE.currentEpisodes.map((e, i) => getEpisodeNumber(e, i)).sort((a, b) => a - b);
            if (nn.length) await playEpisode(nextS, nn[0]);
        }
    } else {
        if (idx > 0) { await playEpisode(cs, nums[idx - 1]); return; }
        const prevS = seasons[seasons.indexOf(cs) - 1];
        if (prevS !== undefined) {
            await loadSeason(prevS); const pn = STATE.currentEpisodes.map((e, i) => getEpisodeNumber(e, i)).sort((a, b) => a - b);
            if (pn.length) await playEpisode(prevS, pn[pn.length - 1]);
        }
    }
}

function getNextEpisodeInfo() {
    const seasons = STATE.seasonNumbers || [], cs = STATE.currentSeason, ce = STATE.currentEpisode;
    const nums = (STATE.currentEpisodes || []).map((e, i) => getEpisodeNumber(e, i)).sort((a, b) => a - b);
    const idx = nums.indexOf(ce);
    if (idx !== -1 && idx < nums.length - 1) return { s: cs, e: nums[idx + 1] };
    const nextS = seasons[seasons.indexOf(cs) + 1];
    if (nextS !== undefined) return { s: nextS, e: 1 };
    return null;
}

function updatePlayerNextButton() {
    const ui = DOM.video && DOM.video._ryRoot;
    if (!ui || !ui._ry) return;
    const n = getNextEpisodeInfo();
    ui._ry.setNext(n ? `Épisode suivant · S${n.s} E${n.e}` : null, () => navigateEpisode(1));
}

function renderEpisodeNavigation() {
    let nav = document.getElementById("episodeNavigation");
    if (!nav) { nav = document.createElement("div"); nav.id = "episodeNavigation"; nav.className = "episode-navigation"; DOM.playerSection?.appendChild(nav); }
    nav.innerHTML = `
        <button id="previousEpisodeButton" type="button">◀ Précédent</button>
        <span>Saison ${STATE.currentSeason} · Épisode ${STATE.currentEpisode}</span>
        <button id="nextEpisodeButton" type="button">Suivant ▶</button>`;
    document.getElementById("previousEpisodeButton")?.addEventListener("click", () => navigateEpisode(-1));
    document.getElementById("nextEpisodeButton")?.addEventListener("click", () => navigateEpisode(1));
    updatePlayerNextButton();
    ensureDownloadPanel();
}

/* =========================================================
   AUTH UI — COMPTE UTILISATEUR
========================================================= */

const AUTH_TOKEN_KEY = "rayko-stream:auth-token";

function getStoredToken() {
    try { 
        const token = localStorage.getItem(AUTH_TOKEN_KEY);
        console.log("[Auth] getStoredToken:", token ? "found" : "none");
        return token; 
    } catch { return null; }
}

function setStoredToken(token) {
    try { 
        localStorage.setItem(AUTH_TOKEN_KEY, token);
        console.log("[Auth] setStoredToken: ok");
    } catch { }
}

function clearStoredToken() {
    try { 
        localStorage.removeItem(AUTH_TOKEN_KEY);
        console.log("[Auth] clearStoredToken: ok");
    } catch { }
}

let authToken = getStoredToken();
console.log("[Auth] Initial authToken:", authToken ? "loaded" : "none");
let authUser = null;

function authHeaders() {
    return authToken ? { "Authorization": `Bearer ${authToken}` } : {};
}

function injectAuthUI() {
    const headerRight = document.querySelector(".header-right");
    if (!headerRight) return;
    if (document.getElementById("accountButton")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "accountButton";
    btn.className = "account-button";
    btn.innerHTML = `<span class="account-avatar"><svg class="interface-icon" aria-hidden="true"><use href="/interface-icons.svg#user"></use></svg></span><span class="account-label">Connexion</span>`;
    const subscribeBtn = document.createElement("button");
    subscribeBtn.type = "button";
    subscribeBtn.id = "subscribeButton";
    subscribeBtn.textContent = "✦ S'abonner";
    subscribeBtn.style.display = "none";
    subscribeBtn.addEventListener("click", showPaymentModal);
    subscribeBtn.addEventListener("mouseenter", () => { subscribeBtn.style.filter = "brightness(1.12)"; });
    subscribeBtn.addEventListener("mouseleave", () => { subscribeBtn.style.filter = "none"; });
    headerRight.appendChild(subscribeBtn);
    headerRight.appendChild(btn);
    const discordButton = headerRight.querySelector(".discord-button");
    if (discordButton) headerRight.insertBefore(discordButton, btn);
}

function updateAccountButton() {
    const btn = document.getElementById("accountButton");
    if (!btn) return;

    const subscribeBtn = document.getElementById("subscribeButton");
    if (!authUser) {
        if (subscribeBtn) subscribeBtn.style.display = "none";
        btn.innerHTML = `<span class="account-avatar"><svg class="interface-icon" aria-hidden="true"><use href="/interface-icons.svg#user"></use></svg></span><span class="account-label">Connexion</span>`;
        btn.classList.remove("is-vip");
        return;
    }

    const isVip = authUser.role === "vip" || authUser.role === "admin" || authUser.paid;
    if (subscribeBtn) subscribeBtn.style.display = isVip ? "none" : "inline-flex";
    const isAdmin = authUser.role === "admin";

    let badge = "";
    if (isAdmin) badge = `<span class="account-badge admin">ADMIN</span>`;
    else if (isVip) badge = `<span class="account-badge vip">VIP</span>`;

    btn.innerHTML = `
        <span class="account-avatar">${escapeHTML(authUser.username[0].toUpperCase())}</span>
        <span class="account-label">${escapeHTML(authUser.username)}</span>
        ${badge}
    `;
    btn.classList.toggle("is-vip", Boolean(isVip));
}

let bannedCountdownInterval = null;
function showBannedScreen(info = {}) {
    document.getElementById("bannedAccountScreen")?.remove();
    if (bannedCountdownInterval) clearInterval(bannedCountdownInterval);
    const screen = document.createElement("section");
    screen.id = "bannedAccountScreen";
    screen.className = "banned-screen";
    screen.setAttribute("role", "dialog");
    screen.setAttribute("aria-modal", "true");
    const until = info.banUntil ? new Date(info.banUntil) : null;
    const validUntil = until && Number.isFinite(until.getTime());
    screen.innerHTML = `
        <div class="banned-card">
            <div class="banned-symbol">⛔</div>
            <span class="banned-eyebrow">RAYKO STREAM · MODÉRATION</span>
            <h1>Compte temporairement suspendu</h1>
            <p class="banned-intro">Tu es connecté, mais l'accès au site est suspendu pendant la durée de ton bannissement.</p>
            <div class="banned-reason"><span>Motif du bannissement</span><p>${escapeHTML(info.reason || "Aucune raison donnée.")}</p></div>
            <div class="banned-until"><span>${validUntil ? "Fin du bannissement" : "Durée du bannissement"}</span><strong>${validUntil ? until.toLocaleString("fr-FR") : "Bannissement permanent"}</strong></div>
            <div class="banned-countdown-wrap"><span>${validUntil ? "TEMPS RESTANT" : "STATUT"}</span><div class="banned-countdown" id="bannedCountdown">${validUntil ? "--:--:--" : "SANS EXPIRATION"}</div><p id="bannedCountdownHint">${validUntil ? "Le compteur se met à jour en temps réel." : "Contacte un administrateur pour demander un débannissement."}</p></div>
            <button type="button" class="banned-logout" id="bannedLogout">Se déconnecter</button>
        </div>`;
    document.body.appendChild(screen);
    const countdown = screen.querySelector("#bannedCountdown");
    const hint = screen.querySelector("#bannedCountdownHint");
    const update = () => {
        if (!validUntil) return;
        const remaining = until.getTime() - Date.now();
        if (remaining <= 0) {
            countdown.textContent = "00:00:00";
            hint.textContent = "La durée du bannissement est terminée. Vérification de ton accès…";
            clearInterval(bannedCountdownInterval);
            bannedCountdownInterval = null;
            setTimeout(async () => {
                await refreshAuth();
                if (!authUser || authUser.banned) return;
                screen.remove();
                location.reload();
            }, 1200);
            return;
        }
        const totalSeconds = Math.floor(remaining / 1000);
        const days = Math.floor(totalSeconds / 86400);
        const hours = Math.floor((totalSeconds % 86400) / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        countdown.textContent = (days ? days + "j " : "") + [hours, minutes, seconds].map(v => String(v).padStart(2, "0")).join(":");
    };
    update();
    if (validUntil) bannedCountdownInterval = setInterval(update, 1000);
    screen.querySelector("#bannedLogout").addEventListener("click", async buttonEvent => {
        const button = buttonEvent.currentTarget;
        button.disabled = true;
        button.textContent = "Déconnexion…";
        try { await fetch("/api/auth/logout", { method: "POST", headers: authHeaders() }); } catch {}
        if (bannedCountdownInterval) clearInterval(bannedCountdownInterval);
        bannedCountdownInterval = null;
        authUser = null; authToken = null; clearStoredToken();
        screen.remove();
        updateAccountButton();
    });
}

async function refreshAuth() {
    console.log("[Auth] refreshAuth called, token:", authToken ? "present" : "none");
    try {
        const res = await fetch("/api/auth/me", { headers: authHeaders() });
        if (!res.ok) throw new Error("Vérification de la session indisponible.");
        const data = await res.json();
        console.log("[Auth] /api/auth/me data:", data);
        if (data.authenticated) {
            authUser = { username: data.username, role: data.role, paid: data.paid, vipExpiresAt: data.vipExpiresAt || null, banned: !!data.banned };
            if (data.banned) showBannedScreen({ reason: data.banReason, banUntil: data.banUntil });
            else {
                document.getElementById("bannedAccountScreen")?.remove();
                if (bannedCountdownInterval) clearInterval(bannedCountdownInterval);
                bannedCountdownInterval = null;
            }
        } else {
            authUser = null;
            authToken = null;
            clearStoredToken();
        }
    } catch (err) {
        // A temporary deployment or network error does not invalidate the session.
        console.error("[Auth] refreshAuth error:", err);
    }
    updateAccountButton();
    return authUser;
}

function showAuthModal() {
    if (document.getElementById("authModal")) return;

    const modal = document.createElement("div");
    modal.id = "authModal";
    modal.className = "modal-overlay";
    modal.innerHTML = `
        <div class="modal auth-modal">
            <div class="auth-ambient auth-ambient-one"></div><div class="auth-ambient auth-ambient-two"></div>
            <div class="auth-brand"><div class="auth-brand-mark"><img src="/logo.png?v=rayko-r2" alt="" /></div><div><span class="auth-overline">RAYKO STREAM · ESPACE MEMBRE</span><h2>Content de te revoir<span>.</span></h2><p>Connecte-toi pour retrouver ton univers.</p></div></div>
            <div class="auth-mode-label" id="authModeLabel">CONNEXION</div>
            <div class="auth-panels">
                <div class="auth-panel active" id="panel-login">
                    <form id="loginForm">
                        <div class="form-group"><label>Nom d'utilisateur</label><div class="auth-input-wrap"><span aria-hidden="true">＠</span><input type="text" name="username" placeholder="Ton pseudo" autocomplete="username" required minlength="3" maxlength="20" pattern="[a-zA-Z0-9_]+"></div></div>
                        <div class="form-group"><label>Mot de passe</label><div class="auth-input-wrap"><span aria-hidden="true">⌑</span><input type="password" name="password" placeholder="Ton mot de passe" autocomplete="current-password" required minlength="4"></div></div>
                        <button type="submit" class="auth-submit"><span>Se connecter</span><b aria-hidden="true">→</b></button>
                    </form>
                    <p class="auth-error" id="loginError"></p>
                    <p class="auth-switch">Vous n'avez pas de compte ? <button type="button" data-auth-switch="register">Créez-en un ici</button></p>
                </div>
                <div class="auth-panel" id="panel-register">
                    <form id="registerForm">
                        <div class="form-group"><label>Nom d'utilisateur</label><div class="auth-input-wrap"><span aria-hidden="true">＠</span><input type="text" name="username" placeholder="Choisis ton pseudo" autocomplete="username" required minlength="3" maxlength="20" pattern="[a-zA-Z0-9_]+"></div></div>
                        <div class="form-group"><label>Mot de passe</label><div class="auth-input-wrap"><span aria-hidden="true">⌑</span><input type="password" name="password" placeholder="Choisis un mot de passe" autocomplete="new-password" required minlength="4"></div></div>
                        <button type="submit" class="auth-submit"><span>Créer mon compte</span><b aria-hidden="true">→</b></button>
                    </form>
                    <p class="auth-error" id="registerError"></p>
                    <p class="auth-switch">Vous avez déjà un compte ? <button type="button" data-auth-switch="login">Connectez-vous ici</button></p>
                </div>
            </div>
            <button type="button" class="modal-close" id="closeAuthModal">✕</button>
        </div>`;

    document.body.appendChild(modal);

    const switchAuthMode = mode => {
        modal.querySelectorAll(".auth-panel").forEach(panel => panel.classList.toggle("active", panel.id === `panel-${mode}`));
        const heading = modal.querySelector(".auth-brand h2");
        const subheading = modal.querySelector(".auth-brand p");
        const modeLabel = modal.querySelector("#authModeLabel");
        const isRegister = mode === "register";
        if (heading) heading.innerHTML = isRegister ? "Rejoins l'univers<span>.</span>" : "Content de te revoir<span>.</span>";
        if (subheading) subheading.textContent = isRegister ? "Crée ton compte et garde tes découvertes." : "Connecte-toi pour retrouver ton univers.";
        if (modeLabel) modeLabel.textContent = isRegister ? "INSCRIPTION" : "CONNEXION";
    };
    modal.querySelectorAll("[data-auth-switch]").forEach(button => {
        button.addEventListener("click", () => switchAuthMode(button.dataset.authSwitch));
    });

    modal.querySelector("#loginForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target;
        const data = new FormData(form);
        const errEl = modal.querySelector("#loginError");
        errEl.textContent = "";
        try {
            const res = await fetch("/api/auth/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: data.get("username"), password: data.get("password") })
            });
            const json = await res.json();
            console.log("[Auth] login response:", res.status, json);
            if (!res.ok) throw new Error(json.error || "Erreur");
            authToken = json.token;
            if (json.banned) {
                setStoredToken(authToken);
                authUser = { username: json.username, role: json.role, banned: true };
                closeAuthModal();
                updateAccountButton();
                showBannedScreen({ reason: json.reason, banUntil: json.banUntil });
                return;
            }
            console.log("[Auth] token received:", authToken ? "yes" : "no");
            setStoredToken(authToken);
            await refreshAuth();
            closeAuthModal();
            loadResumeFromServer();
        } catch (err) {
            errEl.textContent = err.message;
        }
    });

    modal.querySelector("#registerForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.target;
        const data = new FormData(form);
        const errEl = modal.querySelector("#registerError");
        errEl.textContent = "";
        try {
            const res = await fetch("/api/auth/register", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ username: data.get("username"), password: data.get("password") })
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Erreur");
            authToken = json.token;
            setStoredToken(authToken);
            await refreshAuth();
            closeAuthModal();
            loadResumeFromServer();
        } catch (err) {
            errEl.textContent = err.message;
        }
    });

    modal.querySelector("#closeAuthModal").addEventListener("click", closeAuthModal);
    modal.addEventListener("click", (e) => { if (e.target === modal) closeAuthModal(); });
}

function closeAuthModal() {
    const modal = document.getElementById("authModal");
    if (modal) modal.remove();
}


const RAYKO_GRAPHICS_KEY = "rayko-stream:graphics-preset";
const RAYKO_GRAPHICS_PRESETS = {
 potato:{label:"Potato PC",description:"Performances maximales : effets et animations réduits.",className:"graphics-potato"},
 low:{label:"Économique",description:"Animations légères et effets visuels limités.",className:"graphics-low"},
 balanced:{label:"Équilibré",description:"Le meilleur compromis entre fluidité et qualité.",className:"graphics-balanced"},
 high:{label:"Élevé",description:"Effets visuels et transitions plus riches.",className:"graphics-high"},
 ultra:{label:"Ultra",description:"Tous les effets visuels activés.",className:"graphics-ultra"}
};
function getRaykoGraphicsPreset(){try{const v=localStorage.getItem(RAYKO_GRAPHICS_KEY);return RAYKO_GRAPHICS_PRESETS[v]?v:"balanced";}catch{return "balanced";}}
function applyRaykoGraphicsPreset(value){
 const preset=RAYKO_GRAPHICS_PRESETS[value]?value:"balanced";
 try{localStorage.setItem(RAYKO_GRAPHICS_KEY,preset);}catch{}
 document.body.classList.remove(...Object.values(RAYKO_GRAPHICS_PRESETS).map(p=>p.className));
 document.body.classList.add(RAYKO_GRAPHICS_PRESETS[preset].className);return preset;
}

function applyRaykoTheme() {
  document.body.classList.remove("theme-light", "theme-christmas");
  try { localStorage.removeItem("rayko-stream:theme"); } catch {}
  return "default";
}
function getRaykoTheme() { return "default"; }
applyRaykoTheme();
function showRaykoThemes() { return; }

function showSoundSettings() {
    document.getElementById("soundSettingsModal")?.remove();
    const graphicsPreset = getRaykoGraphicsPreset();
    const settings = getRaykoSoundSettings();
    const modal = document.createElement("div");
    modal.id = "soundSettingsModal";
    modal.className = "rayko-settings-overlay";
    const choices = {
        hover: [["silent","Désactivé"],["soft","Reflet"],["bubble","Goutte"],["tick","Perle"]],
        click: [["silent","Désactivé"],["pop","Cristal"],["tap","Feutré"],["digital","Éclat"]],
        launch: [["silent","Désactivé"],["cinema","Cinématique"],["anime","Anime"],["soft","Doux"]]
    };
    const selectHTML = (kind, label) => `<label class="rayko-sound-field"><span>${label}</span><select data-sound-kind="${kind}">${choices[kind].map(([value,name])=>`<option value="${value}" ${settings[kind]===value?"selected":""}>${name}</option>`).join("")}</select><button type="button" class="rayko-preview-sound" data-preview="${kind}" aria-label="Tester ${label}">▶ Tester</button></label>`;
    modal.innerHTML = `
      <section class="rayko-settings-panel" role="dialog" aria-modal="true" aria-labelledby="raykoSettingsTitle">
        <header><div><span class="rayko-settings-eyebrow">PERSONNALISATION</span><h2 id="raykoSettingsTitle">Paramètres des sons</h2></div><button type="button" class="rayko-settings-close" aria-label="Fermer">×</button></header>
        <label class="rayko-sound-toggle"><input id="raykoSoundsEnabled" type="checkbox" ${settings.enabled?"checked":""}><span>Activer les sons d'interface</span></label>
        <div class="rayko-volume-row"><label for="raykoSoundVolume">Volume des effets</label><strong id="raykoVolumeValue">${settings.volume}%</strong></div>
        <input id="raykoSoundVolume" class="rayko-volume-slider" type="range" min="0" max="100" value="${settings.volume}">
        <p class="rayko-settings-hint">Choisis un son différent pour chaque interaction, puis utilise « Tester » pour l'écouter.</p>
        <div class="rayko-graphics-section"><div class="rayko-graphics-heading"><span class="rayko-settings-eyebrow">PERFORMANCES</span><h3>Graphismes</h3><p>Adapte RaykoStream à la puissance de ton PC.</p></div><label class="rayko-graphics-field"><span>Préréglage</span><select id="raykoGraphicsPreset">${Object.entries(RAYKO_GRAPHICS_PRESETS).map(([key,p])=>`<option value="${key}" ${graphicsPreset===key?"selected":""}>${p.label}</option>`).join("")}</select></label><p class="rayko-graphics-description" id="raykoGraphicsDescription">${RAYKO_GRAPHICS_PRESETS[graphicsPreset].description}</p></div>
        ${selectHTML("hover","Survol")}${selectHTML("click","Clic")}${selectHTML("launch","Lancement d'un film / épisode")}
        <footer><button type="button" class="rayko-settings-reset">Réinitialiser</button><button type="button" class="rayko-settings-save">Enregistrer</button></footer>
      </section>`;
    document.body.appendChild(modal);
    const close = () => modal.remove();
    const graphicsSelect = modal.querySelector('#raykoGraphicsPreset');
    graphicsSelect.addEventListener('change',()=>{applyRaykoGraphicsPreset(graphicsSelect.value);modal.querySelector('#raykoGraphicsDescription').textContent=RAYKO_GRAPHICS_PRESETS[graphicsSelect.value].description;});
    modal.querySelector(".rayko-settings-close").addEventListener("click",close);
    modal.addEventListener("click",event=>{
        const themesButton=event.target.closest("#raykoOpenThemes");
        if(!themesButton)return;
        event.preventDefault();
        event.stopPropagation();
        close();
        showRaykoThemes();
    });
    modal.addEventListener("click",e=>{if(e.target===modal)close();});
    const read = () => ({
        enabled: modal.querySelector("#raykoSoundsEnabled").checked,
        volume: Number(modal.querySelector("#raykoSoundVolume").value),
        hover: modal.querySelector('[data-sound-kind="hover"]').value,
        click: modal.querySelector('[data-sound-kind="click"]').value,
        launch: modal.querySelector('[data-sound-kind="launch"]').value
    });
    const volume=modal.querySelector("#raykoSoundVolume");
    volume.addEventListener("input",()=>{modal.querySelector("#raykoVolumeValue").textContent=volume.value+"%";});
    modal.querySelectorAll("[data-preview]").forEach(btn=>btn.addEventListener("click",()=>{
        playRaykoSound(btn.dataset.preview, null, read());
    }));
    modal.querySelector(".rayko-settings-reset").addEventListener("click",()=>{
        modal.querySelector("#raykoSoundsEnabled").checked=true; volume.value=35;
        modal.querySelector("#raykoVolumeValue").textContent="35%";
        Object.entries({hover:"soft",click:"pop",launch:"cinema"}).forEach(([k,v])=>modal.querySelector('[data-sound-kind="'+k+'"]').value=v);
    });
    modal.querySelector(".rayko-settings-save").addEventListener("click",()=>{saveRaykoSoundSettings(read());applyRaykoGraphicsPreset(graphicsSelect.value);close();});
    const onKey=e=>{if(e.key==="Escape"){close();document.removeEventListener("keydown",onKey);}};
    document.addEventListener("keydown",onKey);
}

function showAccountMenu() {
    if (!authUser && authToken) {
        // Token exists but user not loaded yet - try to refresh
        const btn = document.getElementById("accountButton");
        if (btn) btn.innerHTML = `<span class="account-avatar">⏳</span><span class="account-label">Chargement...</span>`;
        refreshAuth().then(user => {
            if (user) showAccountMenu();
            else if (btn) updateAccountButton();
        });
        return;
    }
    if (!authUser) { showAuthModal(); return; }

    if (document.getElementById("accountMenu")) return;

    const btn = document.getElementById("accountButton");
    const menu = document.createElement("div");
    menu.id = "accountMenu";
    menu.className = "account-menu";
    menu.innerHTML = `
        <div class="account-header">
            <span class="account-avatar-large">${escapeHTML(authUser.username[0].toUpperCase())}</span>
            <div>
                <strong>${escapeHTML(authUser.username)}</strong>
                <span class="account-role ${authUser.role === 'admin' ? 'admin' : (authUser.paid || authUser.role === 'vip' ? 'vip' : 'member')}">${authUser.role === 'admin' ? 'Administrateur' : (authUser.paid || authUser.role === 'vip' ? 'VIP' : 'Membre')}</span>
            </div>
        </div>
        <hr>
        ${authUser.role === "admin" ? `<button type="button" class="account-menu-btn" id="menuAdmin">🛡️ Panneau Admin</button>` : ""}
        <button type="button" class="account-menu-btn" id="menuSettings">⚙️ Paramètres</button>
        ${(authUser.role === "vip" || authUser.paid) && authUser.role !== "admin" ? `<div id="vipRemaining" style="padding:9px 10px 7px;color:#c4b5fd;font-size:12px;font-weight:700;">⏳ Temps VIP restant : calcul...</div>` : ""}
        <button type="button" class="account-menu-btn danger" id="menuLogout">🚪 Déconnexion</button>
    `;

    const rect = btn.getBoundingClientRect();
    document.body.appendChild(menu);
    const gap = 8;
    const left = Math.max(gap, Math.min(rect.left, window.innerWidth - menu.offsetWidth - gap));
    const below = rect.bottom + gap;
    const top = below + menu.offsetHeight <= window.innerHeight - gap
        ? below : Math.max(gap, rect.top - menu.offsetHeight - gap);
    menu.style.left = left + "px";
    menu.style.top = top + "px";

    const vipRemainingEl = menu.querySelector("#vipRemaining");
    let vipCountdownInterval = null;
    if (vipRemainingEl) {
        const updateVipCountdown = () => {
            if (!menu.isConnected) { clearInterval(vipCountdownInterval); return; }
            const expiresAt = authUser.vipExpiresAt ? new Date(authUser.vipExpiresAt).getTime() : NaN;
            if (!Number.isFinite(expiresAt)) { vipRemainingEl.textContent = "⏳ Temps VIP restant : non renseigné"; return; }
            const remaining = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
            const days = Math.floor(remaining / 86400);
            const hours = Math.floor((remaining % 86400) / 3600);
            const minutes = Math.floor((remaining % 3600) / 60);
            const seconds = remaining % 60;
            vipRemainingEl.textContent = remaining > 0
                ? `⏳ Temps VIP restant : ${days}j ${hours}h ${minutes}m ${seconds}s`
                : "⌛ Abonnement VIP expiré";
        };
        updateVipCountdown();
        vipCountdownInterval = setInterval(updateVipCountdown, 1000);
    }

    menu.querySelector("#menuLogout").addEventListener("click", async () => {
        await fetch("/api/auth/logout", { method: "POST", headers: authHeaders() });
        authUser = null; authToken = null; clearStoredToken();
        updateAccountButton();
        menu.remove();
    });

    menu.querySelector("#menuAdmin")?.addEventListener("click", () => {
        menu.remove();
        showAdminPanel();
    });

    menu.querySelector("#menuSettings")?.addEventListener("click", () => {
        menu.remove();
        showSoundSettings();
    });

    document.addEventListener("click", function onClickOutside(e) {
        if (!menu.contains(e.target) && e.target !== btn) {
            menu.remove();
            document.removeEventListener("click", onClickOutside);
        }
    });
}

function ensureLiveAccess() {
    if (!authUser) {
        showAuthModal();
        return false;
    }
    const isVip = authUser.role === "vip" || authUser.role === "admin" || authUser.paid;
    if (!isVip) {
        showPaymentModal();
        return false;
    }
    return true;
}

function showPaymentModal() {
    if (document.getElementById("paymentModal")) return;

    const modal = document.createElement("div");
    modal.id = "paymentModal";
    modal.className = "modal-overlay";
    modal.innerHTML = `
        <div class="modal payment-modal">
            <h3>🔒 Accès VIP Requis</h3>
            <p>Les chaînes en direct sont réservées aux membres VIP (2€ / mois).</p>
            <button type="button" class="payment-btn" id="paypalBtn">💳 S’abonner pour 2€ / mois via PayPal</button>
            <p class="payment-note">Après paiement, cliquez sur <strong>"J'ai payé"</strong> pour notifier l'admin.</p>
            <button type="button" class="payment-btn secondary" id="paidBtn">✅ J'ai payé</button>
            <p class="payment-status" id="paymentStatus"></p>
            <button type="button" class="modal-close" id="closePaymentModal">✕</button>
        </div>`;

    document.body.appendChild(modal);

    modal.querySelector("#paypalBtn").addEventListener("click", () => {
        window.open("https://paypal.me/itzrvyko/2EUR", "_blank");
    });

    modal.querySelector("#paidBtn").addEventListener("click", async () => {
        const statusEl = modal.querySelector("#paymentStatus");
        statusEl.textContent = "Notification envoyée à l'admin...";
        statusEl.style.color = "var(--purple-light)";
        try {
            const res = await fetch("/api/payment/notify", { method: "POST", headers: authHeaders() });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Erreur");
            statusEl.textContent = "✅ Paiement signalé ! Un admin va valider sous peu.";
            statusEl.style.color = "var(--success,#22c55e)";
        } catch (err) {
            statusEl.textContent = "❌ " + err.message;
            statusEl.style.color = "var(--destructive,#ef4444)";
        }
    });

    modal.querySelector("#closePaymentModal").addEventListener("click", () => modal.remove());
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });
}

async function loadResumeFromServer() {
    if (!authUser) return;
    try {
        const res = await fetch("/api/resume", { headers: authHeaders() });
        const data = await res.json();
        if (data.entries?.length) {
            const entries = data.entries.map(e => ({ ...e, key: e.key || `tv:${e.mediaId}` }));
            const current = getResumeEntries();
            const merged = [...entries, ...current].filter((e, i, a) => a.findIndex(x => x.key === e.key) === i);
            saveResumeEntries(merged);
            renderResumeGrid();
        }
    } catch (e) { console.warn("[Resume] Load failed:", e); }
}

function showAdminPanel() {
    if (document.getElementById("adminModal")) return;

    const modal = document.createElement("div");
    modal.id = "adminModal";
    modal.className = "modal-overlay";
    modal.innerHTML = `
        <div class="modal admin-modal" style="max-width:800px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                <h3 style="margin:0;">⚙️ Panneau Admin</h3>
                <button type="button" class="modal-close" id="closeAdminModal">✕</button>
            </div>
            <div class="admin-tabs" style="display:flex;gap:8px;margin-bottom:12px;border-bottom:1px solid var(--border);padding-bottom:8px;">
                <button class="admin-tab active" data-tab="users">Utilisateurs</button>
                <button class="admin-tab" data-tab="bans">Bans / IP</button>
                <button class="admin-tab" data-tab="creds">Identifiants</button>
            </div>
            <div id="adminPanelContent" style="min-height:300px;">
                <div id="adminTabUsers" class="admin-tab-panel active">Chargement…</div>
                <div id="adminTabBans" class="admin-tab-panel" style="display:none;"></div>
                <div id="adminTabCreds" class="admin-tab-panel" style="display:none;"></div>
            </div>
            <button type="button" class="modal-close" id="closeAdminPanelBtn" style="margin-top:12px;">Fermer</button>
        </div>`;

    document.body.appendChild(modal);

    function showTab(tabName) {
        modal.querySelectorAll(".admin-tab").forEach(b => b.classList.remove("active"));
        const activeBtn = modal.querySelector(".admin-tab[data-tab='" + tabName + "']");
        if (activeBtn) activeBtn.classList.add("active");
        modal.querySelectorAll(".admin-tab-panel").forEach(p => { p.style.display = "none"; });
        const panel = document.getElementById("adminTab" + tabName.charAt(0).toUpperCase() + tabName.slice(1));
        if (panel) { panel.style.display = "block"; }
        if (tabName === "users") loadAdminUsers();
        if (tabName === "bans") loadAdminBans();
        if (tabName === "creds") loadAdminCreds();
    }

    modal.querySelectorAll(".admin-tab").forEach(btn => {
        btn.addEventListener("click", () => showTab(btn.dataset.tab));
    });

    loadAdminUsers();

    modal.querySelector("#closeAdminModal").addEventListener("click", () => modal.remove());
    modal.querySelector("#closeAdminPanelBtn").addEventListener("click", () => modal.remove());
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });
}

function showAdminNotice(message, type = "info") {
    const host = document.querySelector("#adminModal .admin-modal");
    if (!host) return;
    host.querySelector(".admin-inline-notice")?.remove();
    const notice = document.createElement("div");
    notice.className = "admin-inline-notice " + type;
    notice.textContent = message;
    host.insertBefore(notice, host.querySelector("#adminPanelContent"));
    setTimeout(() => notice.remove(), 5000);
}

function showAdminBanDialog(username) {
    return new Promise(resolve => {
        document.querySelector("#adminBanDialog")?.remove();
        const overlay = document.createElement("div");
        overlay.id = "adminBanDialog";
        overlay.className = "admin-ban-overlay";
        overlay.innerHTML = `
            <form class="admin-ban-dialog" role="dialog" aria-modal="true" aria-labelledby="adminBanTitle">
                <div class="admin-ban-heading"><span class="admin-ban-icon">⛔</span><div><h3 id="adminBanTitle">Bannir ${escapeHTML(username)}</h3><p>Configure le bannissement avant de le confirmer.</p></div></div>
                <label class="admin-ban-label" for="adminBanReason">Motif du bannissement</label>
                <textarea id="adminBanReason" class="admin-ban-reason" maxlength="300" placeholder="Explique pourquoi cet utilisateur est banni…"></textarea>
                <label class="admin-ban-label" for="adminBanDuration">Durée</label>
                <select id="adminBanDuration" class="admin-ban-duration">
                    <option value="1">1 heure</option><option value="6">6 heures</option><option value="24" selected>24 heures</option>
                    <option value="168">7 jours</option><option value="720">30 jours</option><option value="custom">Personnalisé</option><option value="0">Permanent</option>
                </select>
                <input id="adminBanCustomDuration" class="admin-ban-duration admin-ban-custom-duration" type="text" inputmode="text" autocomplete="off" placeholder="Ex : 5m, 30s, 1h, 10d, 1sem, 1mo, 10y" aria-label="Durée personnalisée" hidden>
                <p class="admin-ban-duration-help" id="adminBanDurationHelp" hidden>Formats : s (secondes), m (minutes), h (heures), d (jours), sem (semaines), mo (mois de 30 jours), y (années de 365 jours). Exemple : 5m, 250d ou 100y.</p>
                <div class="admin-ban-preview" id="adminBanPreview">Le compte sera bloqué pendant 24 heures.</div>
                <div class="admin-ban-actions"><button type="button" class="admin-ban-cancel">Annuler</button><button type="submit" class="admin-ban-confirm">Confirmer le bannissement</button></div>
            </form>`;
        document.body.appendChild(overlay);
        const form = overlay.querySelector("form");
        const duration = overlay.querySelector("#adminBanDuration");
        const customDuration = overlay.querySelector("#adminBanCustomDuration");
        const preview = overlay.querySelector("#adminBanPreview");
        const durationHelp = overlay.querySelector("#adminBanDurationHelp");
        let settled = false;
        const finish = value => { if (settled) return; settled = true; document.removeEventListener("keydown", onKey); overlay.remove(); resolve(value); };
        const parseCustomDuration = value => {
            const match = String(value || "").trim().toLowerCase().match(/^(\d+(?:[.,]\d+)?)\s*(s|sec|seconde|secondes|m|min|minute|minutes|h|heure|heures|d|j|jour|jours|sem|semaine|semaines|mo|mois|y|a|an|ans|année|années)$/);
            if (!match) return null;
            const amount = Number(match[1].replace(",", "."));
            if (!Number.isFinite(amount) || amount <= 0) return null;
            const unit = match[2];
            const factors = { s: 1000, sec: 1000, seconde: 1000, secondes: 1000, m: 60000, min: 60000, minute: 60000, minutes: 60000, h: 3600000, heure: 3600000, heures: 3600000, d: 86400000, j: 86400000, jour: 86400000, jours: 86400000, sem: 604800000, semaine: 604800000, semaines: 604800000, mo: 2592000000, mois: 2592000000, y: 31536000000, a: 31536000000, an: 31536000000, ans: 31536000000, année: 31536000000, années: 31536000000 };
            const milliseconds = amount * factors[unit];
            return Number.isFinite(milliseconds) && milliseconds >= 1000 && milliseconds <= (8640000000000000 - Date.now()) ? milliseconds : null;
        };
        const updatePreview = () => {
            const isCustom = duration.value === "custom";
            customDuration.hidden = !isCustom;
            durationHelp.hidden = !isCustom;
            if (isCustom) {
                const milliseconds = parseCustomDuration(customDuration.value);
                preview.textContent = milliseconds ? "Le compte sera bloqué pendant " + customDuration.value.trim() + "." : "Saisis une durée valide, par exemple 5m, 30s, 1h, 10d, 1sem, 1mo ou 100y.";
                return;
            }
            const hours = Number(duration.value);
            preview.textContent = hours === 0 ? "Le compte sera banni sans date d’expiration." : "Le compte sera bloqué pendant " + (hours < 24 ? hours + " heure(s)." : hours / 24 + " jour(s).");
        };
        duration.addEventListener("change", updatePreview);
        customDuration.addEventListener("input", updatePreview);
        overlay.querySelector(".admin-ban-cancel").addEventListener("click", () => finish(null));
        overlay.addEventListener("click", e => { if (e.target === overlay) finish(null); });
        form.addEventListener("submit", e => {
            e.preventDefault();
            let hours = Number(duration.value);
            if (duration.value === "custom") {
                const milliseconds = parseCustomDuration(customDuration.value);
                if (!milliseconds) {
                    preview.textContent = "Durée invalide. Utilise par exemple 5m, 30s, 1h, 10d, 1sem, 1mo ou 100y.";
                    customDuration.focus();
                    return;
                }
                hours = milliseconds / 3600000;
            }
            finish({ reason: overlay.querySelector("#adminBanReason").value.trim() || "Aucune raison donnée.", hours });
        });
        const onKey = e => { if (e.key === "Escape") finish(null); };
        document.addEventListener("keydown", onKey);
        overlay.querySelector("#adminBanReason").focus();
    });
}

async function loadAdminUsers() {
    const container = document.getElementById("adminTabUsers");
    if (!container) return;
    try {
        const res = await fetch("/api/admin/users", { headers: authHeaders() });
        if (!res.ok) throw new Error(res.status === 403 ? "Accès refusé (403) — vous n'êtes pas admin." : (await res.json().catch(() => ({}))).error || "Erreur HTTP " + res.status);
        const data = await res.json();
        const users = data.users || [];
        container.innerHTML = `
            <table class="admin-table">
                <thead><tr><th>Utilisateur</th><th>Rôle</th><th>VIP restant</th><th>Dernière IP</th><th>Statut</th><th>Inscrit le</th><th>Action</th></tr></thead>
                <tbody>
                    ${users.map(u => {
                        const banned = !!u.banned;
                        const banHtml = banned ? `<span class="ban-badge">Banni${u.banReason ? " — " + escapeHTML(u.banReason) : ""}${u.banUntil ? " jusqu'au " + new Date(u.banUntil).toLocaleDateString("fr-FR") : ""}</span>` : `<span class="ok-badge">Actif</span>`;
                        return `
                        <tr>
                            <td>${escapeHTML(u.username)}</td>
                            <td><select class="role-select" data-user="${escapeHTML(u.username)}">
                                <option value="member" ${u.role === "member" ? "selected" : ""}>Membre</option>
                                <option value="vip" ${u.role === "vip" ? "selected" : ""}>VIP</option>
                                <option value="admin" ${u.role === "admin" ? "selected" : ""}>Admin</option>
                            </select></td>
                            <td>${u.vipExpiresAt && (u.role === "vip" || u.paid) ? `<span class="admin-vip-countdown" data-expires="${escapeHTML(u.vipExpiresAt)}">Calcul...</span>` : (u.role === "vip" || u.paid ? "Durée inconnue" : "—")}</td>
                            <td>${escapeHTML(u.lastIP || "-")}</td>
                            <td>${banHtml}</td>
                            <td>${new Date(u.createdAt).toLocaleDateString("fr-FR")}</td>
                            <td>
                                ${banned ?
                                    `<button class="btn-unban" data-user="${escapeHTML(u.username)}" title="Débannir">🔓 Débannir</button>` :
                                    `<button class="btn-ban" data-user="${escapeHTML(u.username)}" title="Bannir">🚫 Bannir</button>`
                                }
                            </td>
                        </tr>`;
                    }).join("") || "<tr><td colspan=6>Aucun utilisateur.</td></tr>"}
                </tbody>
            </table>
        `;
        if (container._vipCountdownInterval) clearInterval(container._vipCountdownInterval);
        const updateVipCountdowns = () => {
            container.querySelectorAll(".admin-vip-countdown").forEach(el => {
                const expiresAt = new Date(el.dataset.expires).getTime();
                if (!Number.isFinite(expiresAt)) { el.textContent = "Date inconnue"; return; }
                const remaining = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
                if (!remaining) { el.textContent = "Expiré"; return; }
                const days = Math.floor(remaining / 86400);
                const hours = Math.floor((remaining % 86400) / 3600);
                const minutes = Math.floor((remaining % 3600) / 60);
                const seconds = remaining % 60;
                el.textContent = `${days}j ${hours}h ${minutes}m ${seconds}s`;
            });
        };
        updateVipCountdowns();
        container._vipCountdownInterval = setInterval(updateVipCountdowns, 1000);
        container.querySelectorAll(".role-select").forEach(sel => {
            sel.addEventListener("change", async () => {
                const username = sel.dataset.user;
                const role = sel.value;
                try {
                    const res = await fetch("/api/admin/role", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", ...authHeaders() },
                        body: JSON.stringify({ username, role })
                    });
                    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur");
                    loadAdminUsers();
                } catch (err) {
                    sel.value = sel.value === "member" ? "vip" : "member";
                    alert("Erreur: " + err.message);
                }
            });
        });
        container.querySelectorAll(".btn-ban").forEach(btn => {
            btn.addEventListener("click", async () => {
                const details = await showAdminBanDialog(btn.dataset.user);
                if (!details) return;
                btn.disabled = true;
                try {
                    const res = await fetch("/api/admin/ban", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", ...authHeaders() },
                        body: JSON.stringify({ target: btn.dataset.user, type: "user", reason: details.reason, hours: details.hours })
                    });
                    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur");
                    await loadAdminUsers();
                } catch (err) {
                    showAdminNotice("Impossible de bannir cet utilisateur : " + err.message, "error");
                    btn.disabled = false;
                }
            });
        });
        container.querySelectorAll(".btn-unban").forEach(btn => {
            btn.addEventListener("click", async () => {
                const username = btn.dataset.user;
                try {
                    const res = await fetch("/api/admin/unban", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", ...authHeaders() },
                        body: JSON.stringify({ target: username, type: "user" })
                    });
                    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur");
                    loadAdminUsers();
                } catch (err) {
                    alert("Erreur: " + err.message);
                }
            });
        });
    } catch (err) {
        container.innerHTML = `<p class="error-message" style="padding:12px;">Erreur: ${err.message}</p>`;
    }
}

async function loadAdminBans() {
    const container = document.getElementById("adminTabBans");
    if (!container) return;
    try {
        const res = await fetch("/api/admin/users", { headers: authHeaders() });
        if (!res.ok) throw new Error(res.status === 403 ? "Accès refusé (403)" : "Erreur HTTP " + res.status);
        const data = await res.json();
        const bannedIPs = data.bannedIPs || [];
        container.innerHTML = `
            <div style="margin-bottom:16px;">
                <h4 style="margin:0 0 8px 0;font-size:14px;">Bannir une adresse IP</h4>
                <input type="text" id="adminBanIpInput" placeholder="Ex: 1.2.3.4" style="padding:6px 10px;border:1px solid var(--border);border-radius:6px;width:180px;"/>
                <input type="text" id="adminBanIpReason" placeholder="Raison" style="padding:6px 10px;border:1px solid var(--border);border-radius:6px;width:180px;margin-left:8px;"/>
                <button id="adminBanIpBtn" style="padding:6px 12px;background:var(--destructive);color:#fff;border:none;border-radius:6px;cursor:pointer;margin-left:8px;">Bannir IP</button>
            </div>
            <h4 style="margin:0 0 8px 0;font-size:14px;">IPs bannies (${bannedIPs.length})</h4>
            <div class="ban-ip-list" style="border:1px solid var(--border);border-radius:6px;background:var(--bg);max-height:250px;overflow-y:auto;">
                ${bannedIPs.length > 0 ? bannedIPs.map(ip => `
                    <div class="ban-ip-item" style="display:flex;justify-content:space-between;align-items:center;padding:6px 8px;border-bottom:1px solid var(--border);font-size:12px;">
                        <span>${escapeHTML(ip)}</span>
                        <button class="btn-unban-ip" data-ip="${escapeHTML(ip)}" style="background:var(--success);color:#fff;border:none;padding:4px 8px;border-radius:4px;cursor:pointer;">Débannir</button>
                    </div>
                `).join("") : '<div style="padding:12px;color:var(--text-soft);font-size:12px;">Aucune IP bannie.</div>'}
            </div>
        `;
        document.getElementById("adminBanIpBtn").addEventListener("click", async () => {
            const ipInput = document.getElementById("adminBanIpInput");
            const reasonInput = document.getElementById("adminBanIpReason");
            const ip = ipInput.value.trim();
            const reason = reasonInput.value.trim() || "Aucune raison";
            if (!ip) { alert("Adresse IP requise."); return; }
            try {
                const res = await fetch("/api/admin/ban", {
                    method: "POST",
                    headers: { "Content-Type": "application/json", ...authHeaders() },
                    body: JSON.stringify({ target: ip, type: "ip", reason })
                });
                if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur");
                ipInput.value = ""; reasonInput.value = "";
                loadAdminBans();
            } catch (err) {
                alert("Erreur: " + err.message);
            }
        });
        container.querySelectorAll(".btn-unban-ip").forEach(btn => {
            btn.addEventListener("click", async () => {
                const ip = btn.dataset.ip;
                try {
                    const res = await fetch("/api/admin/unban", {
                        method: "POST",
                        headers: { "Content-Type": "application/json", ...authHeaders() },
                        body: JSON.stringify({ target: ip, type: "ip" })
                    });
                    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "Erreur");
                    loadAdminBans();
                } catch (err) {
                    alert("Erreur: " + err.message);
                }
            });
        });
    } catch (err) {
        container.innerHTML = `<p class="error-message" style="padding:12px;">Erreur: ${err.message}</p>`;
    }
}

async function loadAdminCreds() {
    const container = document.getElementById("adminTabCreds");
    if (!container) return;
    try {
        const res = await fetch("/api/admin/credentials", { headers: authHeaders() });
        if (!res.ok) throw new Error(res.status === 403 ? "Accès refusé (403) — vous n'êtes pas admin." : "Erreur HTTP " + res.status);
        const data = await res.json();
        const users = data.users || [];
        const bannedIPs = data.bannedIPs || [];
        container.innerHTML = `
            <div style="margin-bottom:12px;">
                <h4 style="margin:0 0 8px 0;font-size:14px;">Comptes utilisateurs</h4>
                <p style="font-size:12px;color:var(--text-soft);margin:0;">${users.length} compte(s).</p>
            </div>
            <table class="admin-table">
                <thead><tr><th>Utilisateur</th><th>Création</th><th>Rôle</th><th>Dernière IP</th></tr></thead>
                <tbody>
                    ${users.map(u => `
                        <tr>
                            <td>${escapeHTML(u.username)}</td>
                            <td>${u.createdAt ? new Date(u.createdAt).toLocaleDateString("fr-FR") : "—"}</td>
                            <td>${escapeHTML(u.role)}</td>
                            <td>${escapeHTML(u.lastIP || "-")}</td>
                        </tr>
                    `).join("") || "<tr><td colspan=4>Aucun compte.</td></tr>"}
                </tbody>
            </table>
            <div style="margin-top:12px;">
                <h4 style="margin:0 0 8px 0;font-size:14px;">IPs bannies (${bannedIPs.length})</h4>
                <p style="font-size:12px;color:var(--text-soft);margin:0;">${bannedIPs.map(ip => escapeHTML(ip)).join(", ") || "Aucune"}</p>
            </div>
        `;
    } catch (err) {
        container.innerHTML = `<p class="error-message" style="padding:12px;">Erreur: ${err.message}</p>`;
    }
}

// Override account button click
document.addEventListener("click", (e) => {
    if (e.target.closest("#accountButton")) {
        showAccountMenu();
    }
});

// Override live channel click to check VIP
const originalPlayLiveChannel = window.playLiveChannel;
window.playLiveChannel = async function(channelRoute, channelName) {
    if (!ensureLiveAccess()) return;
    return originalPlayLiveChannel(channelRoute, channelName);
};
function setupKeyboardControls() {
    document.addEventListener("keydown", ev => {
        const t = ev.target; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
        const p = STATE.player; if (!p || !DOM.playerSection || DOM.playerSection.hidden) return;
        if (t && t.closest && t.closest(".ry-player")) return;
        if (ev.key.toLowerCase() === "f") { ev.preventDefault(); p.isFullscreen ? (p.isFullscreen() ? p.exitFullscreen() : p.requestFullscreen()) : null; return; }
        if (ev.key === "ArrowRight") { ev.preventDefault(); p.currentTime(Math.min(p.duration() || Infinity, p.currentTime() + CONFIG.SEEK_SECONDS)); return; }
        if (ev.key === "ArrowLeft") { ev.preventDefault(); p.currentTime(Math.max(0, p.currentTime() - CONFIG.SEEK_SECONDS)); return; }
        if (ev.code === "Space") { ev.preventDefault(); p.paused() ? p.play().catch(() => {}) : p.pause(); }
    });
}

function showCatalog() {
    STATE.sheetRequestId++; STATE.seasonLoadId++; STATE.episodeRequestId++; stopResumeTick();
    hideElement(DOM.detailSection); hideElement(DOM.playerSection);
    const origin = STATE.detailOrigin;
    STATE.detailOrigin = null;
    if (origin) {
        history.pushState({ rayko: true }, "", origin.url);
        origin.section.scrollIntoView({ block: "start" });
        origin.focus?.focus({ preventScroll: true });
        return;
    }
    const url = STATE.explorerFilter
        ? explorerURL(STATE.explorerFilter, STATE.explorerPage)
        : "/";
    history.pushState({ rayko: true }, "", url);
    document.getElementById("catalog")?.scrollIntoView({ block: "start" });
}

async function checkAPI() { try { await apiRequest(CONFIG.ENDPOINTS.SEARCH("test")); setApiStatus(true); } catch { setApiStatus(false); } }

async function initializeRaykoStream() {
    applyRaykoGraphicsPreset(getRaykoGraphicsPreset());
    initializeViewSwitch(document.getElementById("catalog"));
    initializeViewSwitch(document.getElementById("top10Section"));
    document.getElementById("jumpToTop10")?.addEventListener("click", () => {
        document.getElementById("top10Section").scrollIntoView({ block: "start" });
        document.querySelector("#top10Grid button")?.focus({ preventScroll: true });
    });
    if (document.getElementById("top10Grid")) loadTop10();

    // Auth
    injectAuthUI();
    await refreshAuth();
    if (authUser) loadResumeFromServer();

    // 1. Reprendre
    renderResumeGrid();
    document.getElementById("resumeClearAll")?.addEventListener("click", () => { 
        if(confirm("Effacer tout l'historique de lecture ?")) clearAllResume(); 
    });

    // 2. Explorateur
    initializeExplorer(); 

    // 3. Live TV
    if (document.getElementById("liveGrid")) {
        loadLiveTV();
        document.getElementById("liveSearchInput")?.addEventListener("input", renderLiveGrid);
    }

    // 4. Recherche
    if (DOM.searchForm) {
        DOM.searchForm.addEventListener("submit", ev => { 
            ev.preventDefault(); 
            searchMedia(DOM.searchInput?.value || ""); 
        });
    }

    initializeGlassNavigation();

    DOM.closePlayerButton?.addEventListener("click", closePlayer);
    document.getElementById("backToCatalog")?.addEventListener("click", showCatalog);

    // 6. Masquer les sections
    if (DOM.detailSection?.hasAttribute("hidden")) hideElement(DOM.detailSection);
    if (DOM.playerSection?.hasAttribute("hidden")) hideElement(DOM.playerSection);

    // 7. Clavier + API
    setupKeyboardControls(); 
    initializeBlurToggle();
    checkAPI();

    // 8. Routing
    window.addEventListener("popstate", async () => {
        stopResumeTick();
        const route = parseRoute();
        if (route.type === "home" && DOM.mediaGrid) {
            STATE.sheetRequestId++;
            hideElement(DOM.detailSection);
            hideElement(DOM.playerSection);
            await loadExplorerFromURL();
            return;
        }
        await applyRoute(route);
    });

    const initialRoute = parseRoute(); 
    if (initialRoute.type !== "home") {
        await applyRoute(initialRoute);
    }
}
if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", () => initializeRaykoStream()); } else { initializeRaykoStream(); }
