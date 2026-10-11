# Music Player

## Saved downloads

The player stores saved track metadata and the source audio URL in the
PostgreSQL database configured by `DATABASE_URL`. Set the connection string in a
local `.env` file; the downloads table is initialized when the FastAPI app
starts. Use **Save to Downloads** on the player, then open
**Downloads** in the footer to view saved tracks.

This saves a track record to Downloads; it does not download or host the audio
file. Audio remains available from its Jamendo source URL. Downloads are shared
by everyone using this app instance because the project does not currently have
user accounts.

## Library and settings

Favorites, play counts, recently played tracks, playlists, theme, and default
volume are stored in the current browser's local storage. Playlists remain
available after navigation and page reloads until deleted in the app or browser
site data is cleared. This data is specific to that browser because the app does
not currently have user accounts.

The Library view provides recently played and most played lists, favorites, and
playlists, with a separate search for saved Downloads and Library tracks. Create
a playlist there, then add tracks from Home search results or the player.
Settings lets you choose the appearance and default playback volume. Library
search searches saved track records; it does not scan audio files on the device.

## Deploying on Railway

1. Push this project to a GitHub repository and create a Railway project from
   that repository.
2. In the app service's Variables settings, set `DATABASE_URL` to your
   PostgreSQL connection URL. If PostgreSQL is another Railway service, add a
   reference such as `${{Postgres.DATABASE_URL}}`, replacing `Postgres` with
   that service's name. Use a rotated database password and keep the URL out of
   source control.
3. Deploy the service. Railway uses the `Procfile` to start Uvicorn on the
   assigned `PORT`; the app listens on all interfaces and initializes the
   `downloads` table at startup.
4. Open the generated Railway domain to use the app.

The service requires a reachable PostgreSQL database during startup. If startup
fails, check Railway's deployment logs and confirm `DATABASE_URL` is set and
includes the database provider's required SSL options. The `Procfile` provides
the start command; the project's `pyproject.toml` and `uv.lock` provide the
Python dependencies.
