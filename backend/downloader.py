import yt_dlp
import os
import json
from pathlib import Path

DOWNLOAD_DIR = Path(__file__).parent / "downloads"
DOWNLOAD_DIR.mkdir(exist_ok=True)


def get_video_info(url: str) -> dict:
    ydl_opts = {
        "quiet": True,
        "no_warnings": True,
        "skip_download": True,
    }

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=False)

    formats = []
    seen = set()

    for f in info.get("formats", []):
        format_id = f.get("format_id", "")
        ext = f.get("ext", "")
        resolution = f.get("resolution", "audio only")
        acodec = f.get("acodec", "none")
        vcodec = f.get("vcodec", "none")
        filesize = f.get("filesize") or f.get("filesize_approx") or 0

        if vcodec != "none" and acodec != "none":
            label = f"{resolution} ({ext})"
            key = f"video-{resolution}-{ext}"
        elif vcodec == "none" and acodec != "none":
            abr = f.get("abr", 0)
            label = f"Audio {abr}kbps ({ext})"
            key = f"audio-{abr}-{ext}"
        else:
            continue

        if key not in seen:
            seen.add(key)
            formats.append({
                "format_id": format_id,
                "label": label,
                "ext": ext,
                "has_video": vcodec != "none",
                "has_audio": acodec != "none",
                "filesize": filesize,
            })

    formats.sort(key=lambda x: (not x["has_video"], x["label"]))

    return {
        "title": info.get("title", "Unknown"),
        "thumbnail": info.get("thumbnail", ""),
        "duration": info.get("duration", 0),
        "uploader": info.get("uploader", "Unknown"),
        "formats": formats,
    }


def download_video(url: str, format_id: str, output_format: str) -> dict:
    output_template = str(DOWNLOAD_DIR / "%(title)s.%(ext)s")

    if output_format == "mp3":
        ydl_opts = {
            "format": f"{format_id}+bestaudio/best",
            "outtmpl": output_template,
            "postprocessors": [{
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "192",
            }],
            "quiet": True,
            "no_warnings": True,
        }
    elif output_format == "webm":
        ydl_opts = {
            "format": f"{format_id}/best",
            "outtmpl": output_template,
            "merge_output_format": "webm",
            "quiet": True,
            "no_warnings": True,
        }
    else:
        ydl_opts = {
            "format": f"{format_id}/best",
            "outtmpl": output_template,
            "merge_output_format": "mp4",
            "quiet": True,
            "no_warnings": True,
        }

    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        info = ydl.extract_info(url, download=True)

    title = info.get("title", "video")
    safe_title = "".join(c for c in title if c.isalnum() or c in " -_.").strip()
    filepath = DOWNLOAD_DIR / f"{safe_title}.{output_format}"

    if not filepath.exists():
        for f in DOWNLOAD_DIR.iterdir():
            if f.is_file() and f.suffix in (f".{output_format}", ".mp4", ".webm", ".mkv") and safe_title[:20] in f.stem:
                filepath = f
                break

    if not filepath.exists():
        for f in DOWNLOAD_DIR.iterdir():
            if f.is_file() and f.suffix != ".gitkeep" and not f.name.startswith("."):
                filepath = f

    return {
        "filename": filepath.name,
        "title": title,
    }
