from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from pathlib import Path
from dotenv import load_dotenv
import os
import httpx 

load_dotenv()
app = FastAPI()
 
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
) 

class Trackout(BaseModel): #stripping the response to only the fields we need
    id: str
    name: str
    artist_name: str
    audio: str
    image: str

jamendo_client_ID = "a9ac9d54"
spotify_client_ID = "c1b9cea00c0a4942b50513ade43e9175"
SPOTIFY_CLIENT_SECRET = os.getenv("spotify_client_secret")  # Retrieve the Spotify client secret from environment variables

@app.get("/api/search", response_model=list[Trackout])
async def get_songs(search: str, limit: int = 10):
    url = f"https://api.jamendo.com/v3.0/tracks"
    
    params = {
        "client_id": jamendo_client_ID,
        "format": "json",
        "limit": limit,
        "namesearch": search,
        "order": "popularity_total"
    }
    
    async with httpx.AsyncClient() as client:
        response = await client.get(url, params = params)
        data = response.json()
        return data["results"]
    
BASE_DIR = Path(__file__).resolve().parent
  
app.mount("/static", StaticFiles(directory= BASE_DIR / "static"), name = "static")

@app.get("/{full_path:path}")
async def serve_spa(full_path: str):
    if full_path.startswith("api/"):
        return {"error": "Not found"}
    if full_path.startswith("static/"):
        return FileResponse(f"static/{full_path.split('/', 1)[1]}")
    return FileResponse(BASE_DIR / "static" / "landing_page.html")



if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("music_player:app", host="0.0.0.0", port=port)
    

    
# async def get_spotify_access_token():   #generatin token to access spotify api
#     async with httpx.AsyncClient() as client:
#         response = await client.post(
#             "https://accounts.spotify.com/api/token",
#             data={"grant_type": "client_credentials"},
#             auth=(spotify_client_ID, SPOTIFY_CLIENT_SECRET),
#         )
#         data = response.json()
#         return data["access_token"]    
#                                                         #httpxAsyncClient is used to make asynchronous HTTP requests, allowing the function to run in the background without blocking other operations. It automatically handles opening and closing the connection when done searching for the song and retrieving it from Spotify.
# @app.get("/search", response_model=list[Trackout])      #with means open and close automatically
# async def get_songs(search: str, limit: int = 10):      #async means asynchronous programming, no waiting it allows the function to run in the background without blocking other operations.
#     url = f"https://api.spotify.com/v1"                         
#     async with httpx.AsyncClient() as client:           #when am done searching the song and i get it spotify automatically closes the connection.
#         access_token = await get_spotify_access_token()
#         headers = {"Authorization": f"Bearer {access_token}"}  #Bearer means the holder.
#         response = await client.get(f"{url}/search?q={search}&type=track&limit={limit}", headers=headers)
        
#         #debugging
#         print("spotify debug info")
#         print("Status code:", response.status_code)
#         print("Raw Response Content:", response.text)
        
#         data = response.json()
#         tracks = data.get("tracks", {}).get("items", [])
#         return [
#             Trackout(
#                 id=track["id"],
#                 name=track["name"],
#                 artist_name=track["artists"][0]["name"] if track["artists"] else "",
#                 album_name=track["album"]["name"] if track.get("album") else "",
#                 audio=track["preview_url"] if track.get("preview_url") else "",
#                 image=track["album"]["images"][0]["url"] if track.get("album") and track["album"].get("images") else "",
#             )
#             for track in tracks
#         ]
    