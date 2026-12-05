# Rentife marketing videos

Two vertical (9:16, 1080×1920, 30 fps, 27 s) ads for TikTok, Instagram Reels, YouTube Shorts, Facebook and WhatsApp Status.

| File | Audience | Hook |
|---|---|---|
| `rentife-stop-chasing-rent.mp4` | Landlords | “1st of the month. 61 tenants. 61 M-Pesa messages.” → “Who paid? Who didn’t?” |
| `rentife-diaspora.mp4` | Diaspora owners | “Your rent is in Nairobi. You’re not.” → “Still waiting for screenshots?” |

Everything is original: motion graphics built from the site's brand photos and product screens, and a soundtrack
synthesised from scratch (no licensed music or samples). Names, units and amounts are illustrative demo figures.

## Re-render after edits

```bash
cd source
python3 audio.py 1 a1.wav && python3 audio.py 2 a2.wav
node render.js 1 ../rentife-stop-chasing-rent.mp4
node render.js 2 ../rentife-diaspora.mp4
```

Needs Node with Playwright (Chromium), Python 3 with NumPy, and ffmpeg. `video.html` is a pure function of time
(`window.render(t)`), so every frame is exact; change text or timings there and in the matching event times in `audio.py`.
