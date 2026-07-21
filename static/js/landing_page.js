const searchBar = document.getElementById("search_bar");
const mainBody = document.querySelector(".main_body");

searchBar.addEventListener("keydown", async (event) => {
  if (event.key === "Enter") {
    const query = searchBar.value.trim();
    try {
      //fetch data from backend
      const response = await fetch(
        `/api/search?search=${encodeURIComponent(query)}`,
      );
      const songs = await response.json();
      //clearing (rate us, privacy policy)
      mainBody.innerHTML = "";
      mainBody.classList.add("list-view");

      //Building dynamic song rows
      songs.forEach((song) => {
        const row = document.createElement("div");
        row.className = "song-row";
        // row.classList.add("card1");

        row.innerHTML = `
            <img class="song-thumb" src="${song.image}" alt="Cover">
            <div class="song-details>
                
                <h4 class="song-title">${song.name}</h4>
                <p class="sond-artist"> ${song.artist_name || "Unknown Artist"}</p>
            </div>
        `;

        //when the song is clicked, save data and transition

        row.addEventListener("click", () => {
          localStorage.setItem("selectedSong", JSON.stringify(song));
          window.location.href = "/static/player.html";
        });
        mainBody.appendChild(row);
      });
    } catch (err) {
      console.error("Failed search results:", err);
    }
  }
});
