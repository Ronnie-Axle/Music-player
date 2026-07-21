const audio = document.getElementById("audio");
const pauseBtn = document.getElementById("pause");
const playBtn = document.getElementById("play");
const nextButton = document.getElementById("next");
const prevButton = document.getElementById("prev");
const volumeSlider = document.getElementById("volume1");
const currentTimeE1 = document.getElementById("current-time");
const durationDisplay = document.getElementById("duration");
const progressBar = document.getElementById("progress");
let songs = [];
let currentSong = 0;

// API call to fetch songs from the backend
async function fetchSongs() {
  const response = await fetch(`/api/search?search=${query}`);
  return await response.json();
}

async function loadsongs() {
  //check if a song was clicked on the landing page
  const savedSong = localStorage.getItem("selectedSong");

  //changes
  try {
    const fetchedSongs = await fetchSongs();

    if (savedSong) {
      const selectedSong = JSON.parse(savedSong);
      //filter out selected song from the fetched queue
      const otherSongs = fetchedSongs.filter(
        (song) => song.id !== selectedSong.id,
      );
      // put selected song first in queue
      songs = [selectedSong, ...otherSongs];
      currentSong = 0;
    } else {
      songs = fetchedSongs;
      currentSong = 0;
    }
  } catch (err) {
    console.error("Failed to load songs from backend:", err);
    if (savedSong) {
      songs = [JSON.parse(savedSong)];
      currentSong = 0;
    }
  }

  //set up player with the firstsong in thhe queue
  if (songs && songs.length > 0) {
    audio.src = songs[currentSong].audio;
    song_title.textContent = songs[currentSong].name;
    artist_name.textContent = songs[currentSong].artist_name; // Replace with actual artist name if available
    music_img.textContent =
      songs[currentSong].image || "/static/shopping(1).webp";

    if (savedSong) {
      audio
        .play()
        .then(() => {
          playBtn.innerHTML = '<i class="fa-solid fa- pause"></i>';
        })
        .catch((err) => {
          console.log("Autoplay was blocked. Click Play to start", err);
        });
    }
  }
}

//song duration
function formatTime(seconds) {
  if (isNaN(seconds)) {
    return "0:00";
  }
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${minutes}:${secs < 10 ? "0" : ""}${secs}`;
}

audio.addEventListener("timeupdate", () => {
  const percent = (audio.currentTime / audio.duration) * 100;
  progressBar.value = percent;
  currentTimeE1.textContent = formatTime(audio.currentTime);
  durationDisplay.textContent = formatTime(audio.duration);
});

audio.addEventListener("loadedmetadata", () => {
  durationDisplay.textContent = formatTime(audio.duration);
});

progressBar.addEventListener("input", (event) => {
  const rect = progressBar.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const percent = clickX / rect.width;
  audio.currentTime = percent * audio.duration;
});

playBtn.addEventListener("click", () => {
  if (audio.paused) {
    audio.play();
    playBtn.innerHTML = '<i class="fa-solid fa-pause"></i>';
    song_title.textContent = songs[currentSong].name;
    artist_name.textContent = songs[currentSong].artist_name;
  } else {
    audio.pause();
    playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
  }
});

nextButton.addEventListener("click", () => {
  currentSong = (currentSong + 1) % songs.length;
  audio.src = songs[currentSong].audio;
  audio.load();
  audio.play();
  playBtn.innerHTML = '<i class="fa-solid fa-pause"></i>';
  song_title.textContent = songs[currentSong].name;
  artist_name.textContent = songs[currentSong].artist_name; // Replace with actual artist name if available
});

prevButton.addEventListener("click", () => {
  currentSong = (currentSong - 1 + songs.length) % songs.length;
  audio.src = songs[currentSong].audio;
  audio.load();
  audio.play();
  playBtn.innerHTML = '<i class="fa-solid fa-pause"></i>';
  song_title.textContent = songs[currentSong].name;
  artist_name.textContent = songs[currentSong].artist_name; // Replace with actual artist name if available
});

volumeSlider.addEventListener("input", () => {
  audio.volume = volumeSlider.value;
});

loadsongs();
