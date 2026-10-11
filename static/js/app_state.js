(() => {
  const LIBRARY_KEY = "musicPlayerLibrary";
  const SETTINGS_KEY = "musicPlayerSettings";

  function readJson(key, fallback) {
    const value = localStorage.getItem(key);
    if (value === null) {
      return fallback;
    }

    try {
      return JSON.parse(value);
    } catch (error) {
      console.error(`Could not read saved ${key} data:`, error);
      return fallback;
    }
  }

  function readLibrary() {
    const stored = readJson(LIBRARY_KEY, {});
    const library =
      stored && typeof stored === "object" && !Array.isArray(stored)
        ? stored
        : {};
    const favorites =
      library.favorites &&
      typeof library.favorites === "object" &&
      !Array.isArray(library.favorites)
        ? library.favorites
        : {};
    const playCounts =
      library.playCounts &&
      typeof library.playCounts === "object" &&
      !Array.isArray(library.playCounts)
        ? library.playCounts
        : {};
    return {
      favorites: Object.fromEntries(
        Object.entries(favorites).filter(
          ([, item]) => item && typeof item.track === "object" && item.track.id,
        ),
      ),
      playCounts: Object.fromEntries(
        Object.entries(playCounts)
          .filter(([, item]) => item && typeof item.track === "object" && item.track.id)
          .map(([id, item]) => [
            id,
            {
              ...item,
              count: Number.isFinite(Number(item.count))
                ? Math.max(0, Number(item.count))
                : 0,
            },
          ]),
      ),
      recent: Array.isArray(library.recent)
        ? library.recent.filter(
            (item) => item && typeof item.track === "object" && item.track.id,
          )
        : [],
      playlists: Array.isArray(library.playlists)
        ? library.playlists.filter(
            (item) =>
              item &&
              typeof item.id === "string" &&
              typeof item.name === "string" &&
              Array.isArray(item.tracks),
          )
        : [],
    };
  }

  function saveLibrary(library) {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
  }

  function readSettings() {
    const stored = readJson(SETTINGS_KEY, {});
    const settings =
      stored && typeof stored === "object" && !Array.isArray(stored)
        ? stored
        : {};
    const volume = Number(settings.volume);
    return {
      theme: settings.theme === "light" ? "light" : "dark",
      volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 0.5,
    };
  }

  function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
  }

  window.MusicPlayerState = {
    applyTheme,
    readLibrary,
    readSettings,
    saveLibrary,
    saveSettings,
  };
  applyTheme(readSettings().theme);
})();
