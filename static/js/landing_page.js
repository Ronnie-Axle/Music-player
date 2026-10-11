const searchBar = document.getElementById("search_bar");
const homeSearch = document.getElementById("home-search");
const mainBody = document.querySelector(".main_body");
const pageTitle = document.querySelector(".header_top h2");
const navigationLinks = document.querySelectorAll(".footer_bottom [data-page]");
const libraryTabs = ["recent", "popular", "favorites", "playlists"];
let librarySection = "recent";
let selectedPlaylistId = null;
let librarySearchQuery = "";
let libraryDownloads = [];
let libraryDownloadsLoaded = false;
let libraryDownloadsLoading = false;
let libraryDownloadsError = false;
let librarySearchInput = null;
let librarySearchResults = null;
let libraryResults = null;
let librarySearchStatus = null;

function readLibrary() {
  return window.MusicPlayerState.readLibrary();
}

function saveLibrary(library) {
  try {
    window.MusicPlayerState.saveLibrary(library);
    return true;
  } catch (error) {
    console.error("Could not save library changes:", error);
    showMessage("Could not save changes in this browser.");
    return false;
  }
}

function showMessage(text) {
  mainBody.replaceChildren();
  const message = document.createElement("p");
  message.className = "no-results";
  message.textContent = text;
  mainBody.appendChild(message);
}

function setPageTitle(title) {
  pageTitle.textContent = title;
}

function setSearchVisibility(showHomeSearch) {
  homeSearch.hidden = !showHomeSearch;
}

function createButton(label, className, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function addTrackToPlaylist(playlistId, track) {
  const library = readLibrary();
  const playlist = library.playlists.find((item) => item.id === playlistId);
  if (!playlist) {
    return false;
  }
  if (!playlist.tracks.some((item) => item.id === track.id)) {
    playlist.tracks.push(track);
  }
  return saveLibrary(library);
}

function renderSongRows(tracks, options = {}) {
  const target = options.target || mainBody;
  target.replaceChildren();
  target.classList.add("list-view");

  if (tracks.length === 0) {
    const message = document.createElement("p");
    message.className = "no-results";
    message.textContent = options.emptyMessage || "No tracks to show yet.";
    target.appendChild(message);
    return;
  }

  const playlists = readLibrary().playlists;
  tracks.forEach((track) => {
    const row = document.createElement("article");
    row.className = "song-row";

    const image = document.createElement("img");
    image.className = "song-thumb";
    image.src = track.image || "/static/shopping (1).webp";
    image.alt = "";

    const details = document.createElement("div");
    details.className = "song-details";
    const title = document.createElement("button");
    title.type = "button";
    title.className = "song-title song-open";
    title.textContent = track.name;
    const artist = document.createElement("p");
    artist.className = "song-artist";
    artist.textContent = track.artist_name || "Unknown Artist";
    details.append(title, artist);

    const actions = document.createElement("div");
    actions.className = "song-actions";
    const library = readLibrary();
    const isFavorite = Boolean(library.favorites[track.id]);
    const favoriteButton = createButton(
      isFavorite ? "♥" : "♡",
      "song-action favorite-action",
      () => {
        const updated = readLibrary();
        if (updated.favorites[track.id]) {
          delete updated.favorites[track.id];
        } else {
          updated.favorites[track.id] = { track, addedAt: Date.now() };
        }
        if (saveLibrary(updated)) {
          if (options.view === "favorites") {
            renderLibrary();
          } else {
            favoriteButton.textContent = updated.favorites[track.id] ? "♥" : "♡";
            favoriteButton.setAttribute(
              "aria-pressed",
              String(Boolean(updated.favorites[track.id])),
            );
          }
        }
      },
    );
    favoriteButton.setAttribute("aria-label", "Toggle favorite");
    favoriteButton.setAttribute("aria-pressed", String(isFavorite));
    actions.appendChild(favoriteButton);

    if (playlists.length > 0 && options.playlistId === undefined) {
      const playlistSelect = document.createElement("select");
      playlistSelect.className = "playlist-select";
      playlistSelect.setAttribute("aria-label", `Add ${track.name} to playlist`);
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Playlist…";
      playlistSelect.appendChild(placeholder);
      playlists.forEach((playlist) => {
        const option = document.createElement("option");
        option.value = playlist.id;
        option.textContent = playlist.name;
        playlistSelect.appendChild(option);
      });
      const addButton = createButton("Add", "song-action", () => {
        if (!playlistSelect.value) {
          playlistSelect.focus();
          return;
        }
        if (addTrackToPlaylist(playlistSelect.value, track)) {
          addButton.textContent = "Added";
          window.setTimeout(() => {
            addButton.textContent = "Add";
          }, 1200);
        }
      });
      actions.append(playlistSelect, addButton);
    }

    if (options.playlistId !== undefined) {
      const removeButton = createButton("Remove", "song-action", () => {
        const updated = readLibrary();
        const playlist = updated.playlists.find(
          (item) => item.id === options.playlistId,
        );
        if (!playlist) {
          return;
        }
        playlist.tracks = playlist.tracks.filter((item) => item.id !== track.id);
        if (saveLibrary(updated)) {
          renderLibrary();
        }
      });
      actions.appendChild(removeButton);
    }

    const openPlayer = () => {
      localStorage.setItem("selectedSong", JSON.stringify(track));
      window.location.href = "/static/player.html";
    };
    title.addEventListener("click", openPlayer);
    row.append(image, details, actions);
    target.appendChild(row);
  });
}

function renderHome() {
  setSearchVisibility(true);
  setPageTitle("Home");
  mainBody.classList.remove("list-view");
  mainBody.innerHTML = `
    <button class="card1" type="button" data-search="sleep"><h4>Sleep & Relax</h4></button>
    <button class="card1" type="button" data-search="chill"><h4>Chill</h4></button>
    <button class="card1" type="button" data-search="jazz"><h4>Jazz</h4></button>
    <button class="card1" type="button" data-search="electronic"><h4>Electronic</h4></button>
  `;
  mainBody.querySelectorAll("[data-search]").forEach((button) => {
    button.addEventListener("click", () => {
      searchBar.value = button.dataset.search;
      searchForSongs(button.dataset.search);
    });
  });
}

async function searchForSongs(query) {
  if (!query) {
    showMessage("Enter a song or artist to search.");
    return;
  }
  setPageTitle("Search Results");
  mainBody.classList.add("list-view");
  showMessage("Searching…");
  localStorage.setItem("lastSearch", query);
  try {
    const response = await fetch(`/api/search?search=${encodeURIComponent(query)}`);
    if (!response.ok) {
      throw new Error(`Song search failed with status ${response.status}`);
    }
    const tracks = await response.json();
    renderSongRows(tracks, { emptyMessage: "No songs found." });
  } catch (error) {
    console.error("Failed to search tracks:", error);
    showMessage(
      error instanceof TypeError
        ? "Can't connect to the Music Player server. Make sure it is running, then try again."
        : "The music search service is unavailable. Try again in a moment.",
    );
  }
}

async function renderDownloads() {
  setSearchVisibility(false);
  setPageTitle("Downloads");
  mainBody.classList.add("list-view");
  showMessage("Loading downloads…");
  try {
    const response = await fetch("/api/downloads");
    if (!response.ok) {
      throw new Error(`Loading downloads failed with status ${response.status}`);
    }
    const downloads = await response.json();
    renderSongRows(downloads, { emptyMessage: "No saved downloads yet." });
  } catch (error) {
    console.error("Failed to load downloads:", error);
    showMessage("Could not load downloads. Check your connection and try again.");
  }
}

function collectLibraryTracks() {
  const library = readLibrary();
  const tracks = new Map();
  const addTrack = (track) => {
    if (track && track.id && !tracks.has(String(track.id))) {
      tracks.set(String(track.id), track);
    }
  };

  libraryDownloads.forEach(addTrack);
  Object.values(library.favorites).forEach((item) => addTrack(item.track));
  Object.values(library.playCounts).forEach((item) => addTrack(item.track));
  library.recent.forEach((item) => addTrack(item.track));
  library.playlists.forEach((playlist) => playlist.tracks.forEach(addTrack));
  return [...tracks.values()];
}

function updateLibrarySearch() {
  if (!librarySearchInput || !librarySearchResults || !libraryResults) {
    return;
  }

  const query = librarySearchInput.value.trim().toLocaleLowerCase();
  librarySearchQuery = librarySearchInput.value;
  const searching = query.length > 0;
  libraryResults.hidden = searching;
  librarySearchResults.hidden = !searching;

  if (!searching) {
    librarySearchStatus.textContent = libraryDownloadsError
      ? "Saved downloads could not be checked. Browser library tracks are still available."
      : libraryDownloadsLoading
        ? "Loading saved downloads for Library search…"
        : "";
    librarySearchResults.replaceChildren();
    return;
  }

  const matchingTracks = collectLibraryTracks().filter((track) =>
    `${track.name || ""} ${track.artist_name || ""}`
      .toLocaleLowerCase()
      .includes(query),
  );
  renderSongRows(matchingTracks, {
    emptyMessage: libraryDownloadsLoaded
      ? "No matching tracks in your saved library."
      : libraryDownloadsLoading
        ? "No matching browser-library tracks yet. Checking saved downloads…"
        : "No matching browser-library tracks. Saved downloads may be unavailable.",
    target: librarySearchResults,
  });
  librarySearchStatus.textContent = libraryDownloadsError
    ? "Saved downloads could not be checked. Browser library tracks are still searchable."
    : libraryDownloadsLoading
      ? "Checking saved downloads…"
      : "Searches saved downloads, favorites, listening history, and playlists.";
}

async function loadLibraryDownloads() {
  if (libraryDownloadsLoading) {
    return;
  }
  libraryDownloadsLoading = true;
  updateLibrarySearch();
  try {
    const response = await fetch("/api/downloads");
    if (!response.ok) {
      throw new Error(`Loading downloads failed with status ${response.status}`);
    }
    const downloads = await response.json();
    if (!Array.isArray(downloads)) {
      throw new Error("Saved downloads response was not a list.");
    }
    libraryDownloads = downloads;
    libraryDownloadsLoaded = true;
    libraryDownloadsError = false;
  } catch (error) {
    console.error("Could not load downloads for library search:", error);
    libraryDownloadsError = true;
  } finally {
    libraryDownloadsLoading = false;
    updateLibrarySearch();
  }
}

function renderLibrary() {
  setSearchVisibility(false);
  const library = readLibrary();
  setPageTitle("Library");
  mainBody.classList.add("list-view");
  mainBody.replaceChildren();

  const form = document.createElement("form");
  form.className = "playlist-form";
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.maxLength = 60;
  nameInput.placeholder = "New playlist name";
  nameInput.setAttribute("aria-label", "New playlist name");
  nameInput.required = true;
  const createPlaylistButton = document.createElement("button");
  createPlaylistButton.type = "submit";
  createPlaylistButton.textContent = "Create playlist";
  form.append(nameInput, createPlaylistButton);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      return;
    }
    const updated = readLibrary();
    const playlist = {
      id:
        globalThis.crypto?.randomUUID?.() ||
        `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      name,
      tracks: [],
    };
    updated.playlists.push(playlist);
    if (saveLibrary(updated)) {
      librarySection = "playlists";
      selectedPlaylistId = playlist.id;
      renderLibrary();
    }
  });

  const searchLabel = document.createElement("label");
  searchLabel.className = "library-search-label";
  searchLabel.htmlFor = "library-search";
  searchLabel.textContent = "Search saved music";
  librarySearchInput = document.createElement("input");
  librarySearchInput.id = "library-search";
  librarySearchInput.type = "search";
  librarySearchInput.className = "search_bar library-search";
  librarySearchInput.placeholder = "Search downloads, favorites, playlists…";
  librarySearchInput.value = librarySearchQuery;
  librarySearchInput.addEventListener("input", updateLibrarySearch);
  const searchDescription = document.createElement("p");
  searchDescription.className = "library-search-description";
  searchDescription.textContent =
    "Searches saved track entries on this device and in Downloads. Audio plays from its source.";
  librarySearchStatus = document.createElement("p");
  librarySearchStatus.className = "library-search-status";
  librarySearchStatus.setAttribute("role", "status");

  const tabs = document.createElement("div");
  tabs.className = "library-tabs";
  const tabLabels = {
    recent: "Recently played",
    popular: "Most played",
    favorites: "Favorites",
    playlists: "Playlists",
  };
  libraryTabs.forEach((tab) => {
    const button = createButton(tabLabels[tab], "library-tab", () => {
      librarySection = tab;
      selectedPlaylistId = null;
      renderLibrary();
    });
    button.setAttribute("aria-pressed", String(librarySection === tab));
    if (librarySection === tab) {
      button.classList.add("active");
    }
    tabs.appendChild(button);
  });

  const searchPanel = document.createElement("section");
  searchPanel.className = "library-search-panel";
  searchPanel.append(
    searchLabel,
    librarySearchInput,
    searchDescription,
    librarySearchStatus,
  );
  mainBody.append(form, searchPanel, tabs);
  librarySearchResults = document.createElement("div");
  librarySearchResults.className = "library-results";
  librarySearchResults.hidden = true;
  mainBody.appendChild(librarySearchResults);
  const results = document.createElement("div");
  results.className = "library-results";
  libraryResults = results;
  mainBody.appendChild(results);

  if (librarySearchQuery.trim()) {
    updateLibrarySearch();
  }
  if (!libraryDownloadsLoaded) {
    void loadLibraryDownloads();
  }

  if (librarySection === "playlists") {
    const playlistBar = document.createElement("div");
    playlistBar.className = "playlist-list";
    library.playlists.forEach((playlist) => {
      const button = createButton(playlist.name, "playlist-chip", () => {
        selectedPlaylistId = playlist.id;
        renderLibrary();
      });
      if (selectedPlaylistId === playlist.id) {
        button.classList.add("active");
      }
      playlistBar.appendChild(button);
    });
    if (library.playlists.length > 0) {
      const deleteButton = createButton("Delete playlist", "song-action", () => {
        if (
          !selectedPlaylistId ||
          !window.confirm("Delete this playlist and its saved track list?")
        ) {
          return;
        }
        const updated = readLibrary();
        updated.playlists = updated.playlists.filter(
          (playlist) => playlist.id !== selectedPlaylistId,
        );
        if (saveLibrary(updated)) {
          selectedPlaylistId = null;
          renderLibrary();
        }
      });
      deleteButton.disabled = !selectedPlaylistId;
      playlistBar.appendChild(deleteButton);
    }
    mainBody.insertBefore(playlistBar, results);
    if (!selectedPlaylistId) {
      showLibraryMessage("Choose a playlist or create one above.", results);
      return;
    }
    const playlist = library.playlists.find(
      (item) => item.id === selectedPlaylistId,
    );
    if (!playlist) {
      selectedPlaylistId = null;
      renderLibrary();
      return;
    }
    const heading = document.createElement("h3");
    heading.className = "library-heading";
    heading.textContent = playlist.name;
    results.appendChild(heading);
    renderSongRows(playlist.tracks, {
      emptyMessage: "This playlist is empty. Search for tracks and add them here.",
      playlistId: playlist.id,
      target: results,
    });
    return;
  }

  if (librarySection === "favorites") {
    const favorites = Object.values(library.favorites)
      .sort((a, b) => b.addedAt - a.addedAt)
      .map((item) => item.track);
    renderSongRows(favorites, {
      emptyMessage: "Favorite tracks will appear here.",
      view: "favorites",
      target: results,
    });
    return;
  }

  if (librarySection === "recent") {
    renderSongRows(
      library.recent.map((item) => item.track),
      { emptyMessage: "Tracks you play will appear here.", target: results },
    );
    return;
  }

  const mostPlayed = Object.values(library.playCounts)
    .filter((item) => item && item.track && item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item) => item.track);
  renderSongRows(mostPlayed, {
    emptyMessage: "Your most played tracks will appear here.",
    target: results,
  });
}

function showLibraryMessage(text, target) {
  const message = document.createElement("p");
  message.className = "no-results";
  message.textContent = text;
  target.appendChild(message);
}

function renderSettings() {
  setSearchVisibility(false);
  const settings = window.MusicPlayerState.readSettings();
  setPageTitle("Settings");
  mainBody.classList.add("list-view");
  mainBody.replaceChildren();

  const form = document.createElement("div");
  form.className = "settings-panel";
  const themeLabel = document.createElement("label");
  themeLabel.htmlFor = "theme-setting";
  themeLabel.textContent = "Appearance";
  const themeSelect = document.createElement("select");
  themeSelect.id = "theme-setting";
  [
    ["dark", "Dark"],
    ["light", "Light"],
  ].forEach(([value, label]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    themeSelect.appendChild(option);
  });
  themeSelect.value = settings.theme;

  const volumeLabel = document.createElement("label");
  volumeLabel.htmlFor = "volume-setting";
  volumeLabel.textContent = "Default volume";
  const volumeControl = document.createElement("input");
  volumeControl.id = "volume-setting";
  volumeControl.type = "range";
  volumeControl.min = "0";
  volumeControl.max = "1";
  volumeControl.step = "0.01";
  volumeControl.value = String(settings.volume);
  const volumeValue = document.createElement("output");
  volumeValue.htmlFor = "volume-setting";
  volumeValue.textContent = `${Math.round(settings.volume * 100)}%`;
  form.append(themeLabel, themeSelect, volumeLabel, volumeControl, volumeValue);

  const status = document.createElement("p");
  status.className = "settings-status";
  status.setAttribute("role", "status");
  const updateSettings = () => {
    const updated = {
      theme: themeSelect.value,
      volume: Number(volumeControl.value),
    };
    try {
      window.MusicPlayerState.saveSettings(updated);
      window.MusicPlayerState.applyTheme(updated.theme);
      volumeValue.textContent = `${Math.round(updated.volume * 100)}%`;
      status.textContent = "Settings saved on this device.";
    } catch (error) {
      console.error("Could not save settings:", error);
      status.textContent = "Could not save settings in this browser.";
    }
  };
  themeSelect.addEventListener("change", updateSettings);
  volumeControl.addEventListener("input", updateSettings);
  mainBody.append(form, status);
}

async function navigate(page) {
  navigationLinks.forEach((link) => {
    if (link.dataset.page === page) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });
  if (page === "downloads") {
    await renderDownloads();
  } else if (page === "library") {
    renderLibrary();
  } else if (page === "settings") {
    renderSettings();
  } else {
    librarySearchQuery = "";
    renderHome();
  }
}

searchBar.addEventListener("keydown", async (event) => {
  if (event.key === "Enter") {
    await searchForSongs(searchBar.value.trim());
  }
});

navigationLinks.forEach((link) => {
  link.addEventListener("click", async (event) => {
    event.preventDefault();
    await navigate(link.dataset.page);
  });
});

navigate("home");
