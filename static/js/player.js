const audio = document.getElementById("audio");
const playBtn = document.getElementById("play");
const nextButton = document.getElementById("next");
const prevButton = document.getElementById("prev");
const volumeSlider = document.getElementById("volume1");
const currentTimeDisplay = document.getElementById("current-time");
const durationDisplay = document.getElementById("duration");
const progressBar = document.getElementById("progress");
const downloadButton = document.getElementById("download");
const downloadStatus = document.getElementById("download-status");
const favoriteButton = document.getElementById("favorite");
let songs = [];
let currentSong = 0;

async function fetchSongs() {
  const query = localStorage.getItem("lastSearch");
  if (!query) {
    return [];
  }
  const response = await fetch(
    `/api/search?search=${encodeURIComponent(query)}`,
  );
  if (!response.ok) {
    throw new Error(`Song search failed with status ${response.status}`);
  }
  return response.json();
}

function readLibrary() {
  return window.MusicPlayerState.readLibrary();
}

function saveLibrary(library) {
  try {
    window.MusicPlayerState.saveLibrary(library);
    return true;
  } catch (error) {
    console.error("Could not save library data:", error);
    downloadStatus.textContent = "Could not save library data on this device.";
    return false;
  }
}

function updateFavoriteButton() {
  const track = songs[currentSong];
  const favorite = Boolean(track && readLibrary().favorites[track.id]);
  favoriteButton.textContent = favorite ? "♥" : "♡";
  favoriteButton.setAttribute("aria-label", "Toggle favorite");
  favoriteButton.setAttribute("aria-pressed", String(favorite));
}

function updateCurrentTrack() {
  const track = songs[currentSong];
  const hasTrack = Boolean(track);
  playBtn.disabled = !hasTrack;
  nextButton.disabled = !hasTrack || songs.length < 2;
  prevButton.disabled = !hasTrack || songs.length < 2;
  downloadButton.disabled = !hasTrack;
  favoriteButton.disabled = !hasTrack;
  audio.pause();
  if (!hasTrack) {
    audio.removeAttribute("src");
    audio.load();
    document.getElementById("song_title").textContent = "No track selected";
    document.getElementById("artist_name").textContent = "";
    document.getElementById("music_img").src = "/static/shopping (1).webp";
    playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
    progressBar.value = 0;
    currentTimeDisplay.textContent = "0:00";
    durationDisplay.textContent = "0:00";
    updateFavoriteButton();
    return;
  }

  audio.src = track.audio;
  audio.load();
  document.getElementById("song_title").textContent = track.name;
  document.getElementById("artist_name").textContent =
    track.artist_name || "Unknown Artist";
  document.getElementById("music_img").src =
    track.image || "/static/shopping (1).webp";
  progressBar.value = 0;
  currentTimeDisplay.textContent = "0:00";
  durationDisplay.textContent = "0:00";
  playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
  updateFavoriteButton();
}

async function playCurrentTrack() {
  if (!songs[currentSong]) {
    return;
  }
  try {
    await audio.play();
    playBtn.innerHTML = '<i class="fa-solid fa-pause"></i>';
  } catch (error) {
    console.error("Audio playback failed:", error);
    downloadStatus.textContent = "Could not play this track. Try another song.";
  }
}

function recordTrackPlay(track) {
  const library = readLibrary();
  const now = Date.now();
  const play = library.playCounts[track.id] || { count: 0, track };
  library.playCounts[track.id] = {
    count: play.count + 1,
    track,
    lastPlayedAt: now,
  };
  library.recent = [
    { track, playedAt: now },
    ...library.recent.filter((item) => item.track?.id !== track.id),
  ].slice(0, 50);
  saveLibrary(library);
}

async function loadSongs() {
  const savedSongText = localStorage.getItem("selectedSong");
  let savedSong = null;
  try {
    savedSong = savedSongText ? JSON.parse(savedSongText) : null;
  } catch (error) {
    console.error("Could not read the selected track:", error);
    localStorage.removeItem("selectedSong");
  }

  try {
    const fetchedSongs = await fetchSongs();
    if (savedSong) {
      songs = [
        savedSong,
        ...fetchedSongs.filter((song) => song.id !== savedSong.id),
      ];
    } else {
      songs = fetchedSongs;
    }
  } catch (error) {
    console.error("Failed to load songs from backend:", error);
    songs = savedSong ? [savedSong] : [];
    if (!savedSong) {
      downloadStatus.textContent = "Could not load songs. Return home and try again.";
    }
  }

  currentSong = 0;
  updateCurrentTrack();
  if (savedSongText && songs[currentSong]) {
    await playCurrentTrack();
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds < 10 ? "0" : ""}${remainingSeconds}`;
}

audio.addEventListener("play", () => {
  if (songs[currentSong]) {
    recordTrackPlay(songs[currentSong]);
  }
});

audio.addEventListener("pause", () => {
  playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
});

audio.addEventListener("timeupdate", () => {
  const duration = audio.duration;
  progressBar.value =
    Number.isFinite(duration) && duration > 0
      ? (audio.currentTime / duration) * 100
      : 0;
  currentTimeDisplay.textContent = formatTime(audio.currentTime);
  durationDisplay.textContent = formatTime(duration);
});

audio.addEventListener("loadedmetadata", () => {
  durationDisplay.textContent = formatTime(audio.duration);
});

audio.addEventListener("error", () => {
  if (songs[currentSong]) {
    downloadStatus.textContent = "This track could not be loaded. Try another song.";
  }
});

audio.addEventListener("ended", () => {
  if (songs.length > 1) {
    currentSong = (currentSong + 1) % songs.length;
    updateCurrentTrack();
    playCurrentTrack();
  }
});

progressBar.addEventListener("input", () => {
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    audio.currentTime = (Number(progressBar.value) / 100) * audio.duration;
  }
});

playBtn.addEventListener("click", () => {
  if (audio.paused) {
    playCurrentTrack();
  } else {
    audio.pause();
  }
});

nextButton.addEventListener("click", () => {
  if (songs.length < 2) {
    return;
  }
  currentSong = (currentSong + 1) % songs.length;
  updateCurrentTrack();
  playCurrentTrack();
});

prevButton.addEventListener("click", () => {
  if (songs.length < 2) {
    return;
  }
  currentSong = (currentSong - 1 + songs.length) % songs.length;
  updateCurrentTrack();
  playCurrentTrack();
});

volumeSlider.addEventListener("input", () => {
  const volume = Number(volumeSlider.value);
  audio.volume = volume;
  const settings = window.MusicPlayerState.readSettings();
  settings.volume = volume;
  try {
    window.MusicPlayerState.saveSettings(settings);
  } catch (error) {
    console.error("Could not save volume preference:", error);
  }
});

favoriteButton.addEventListener("click", () => {
  const track = songs[currentSong];
  if (!track) {
    return;
  }
  const library = readLibrary();
  if (library.favorites[track.id]) {
    delete library.favorites[track.id];
  } else {
    library.favorites[track.id] = { track, addedAt: Date.now() };
  }
  if (saveLibrary(library)) {
    updateFavoriteButton();
  }
});

downloadButton.addEventListener("click", async () => {
  const track = songs[currentSong];
  if (!track) {
    return;
  }

  downloadButton.disabled = true;
  downloadStatus.textContent = "Saving track...";
  try {
    const response = await fetch("/api/downloads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(track),
    });
    if (!response.ok) {
      throw new Error(`Saving track failed with status ${response.status}`);
    }
    downloadStatus.textContent = "Saved to Downloads.";
  } catch (error) {
    console.error("Failed to save track:", error);
    downloadStatus.textContent = "Could not save track. Please try again.";
  } finally {
    downloadButton.disabled = false;
  }
});

const settings = window.MusicPlayerState.readSettings();
window.MusicPlayerState.applyTheme(settings.theme);
volumeSlider.value = String(settings.volume);
audio.volume = settings.volume;
loadSongs();
