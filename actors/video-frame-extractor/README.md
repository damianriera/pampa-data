## Video Frame Extractor: Video to Images, Thumbnails, Keyframes and Scenes

**Turn video files into still images.** Get a frame every N seconds, at the exact times you choose, N evenly spaced
thumbnails, every keyframe, or the first frame of every new scene, as **JPEG, PNG or WebP links** with time codes.
Pay $1.50 per 1,000 frames, with no subscription and no start fee.

Works with direct links to **MP4, MOV, WebM, MKV, AVI and M4V** files and **HLS playlists (.m3u8)**, with links in your
Apify storage, and with the video links in another Actor's dataset. FFmpeg seeks straight to each moment, so a frame
from the middle of a two-hour film does not download or decode the whole file.

Use it to:

- **feed AI vision models** (GPT, Claude, Gemini, CLIP) with a few frames per video instead of the whole file,
- **make thumbnails and preview grids** for a video library, a CMS or a product catalogue,
- **find every cut** in ads, trailers or social videos to study editing pace and shots,
- **build training data** for computer vision: frames at fixed intervals with exact time codes,
- **check what is in a video** before you publish or moderate it, from a one-image **contact sheet**.

### What data you get

One row per frame:

| Field | Example | Meaning |
| --- | --- | --- |
| `imageUrl` | `https://api.apify.com/v2/key-value-stores/.../records/v1-trailer-0004-00-00-15.000.jpg?signature=...` | Link to the frame image |
| `timestamp`, `timecode` | `15`, `00:00:15.000` | When the frame appears in the video |
| `frameNumber` | `4` | Position of the frame among this video's frames |
| `videoUrl` | `https://media.w3.org/2010/05/sintel/trailer.mp4` | The video it comes from |
| `mode` | `interval` | How frames were chosen |
| `sceneScore` | `0.665` | Scene mode: how different the frame is from the one before (0 to 1) |
| `isKeyframe` | `true` | Keyframe mode |
| `requestedTimestamp` | `60.5` | HLS only, when the keyframe taken is later than the time you asked for |
| `key`, `format`, `width`, `height`, `bytes` | `v1-trailer-0004-00-00-15.000.jpg`, `jpeg`, `854`, `480`, `11035` | Saved file name, image format, size in pixels and bytes |
| `contactSheetUrl` | `https://api.apify.com/v2/key-value-stores/.../records/v1-trailer-contact-sheet.jpg?...` | The video's contact sheet, when you ask for one |
| `video` | `{ "durationSecs": 52.208, "width": 854, "height": 480, "fps": 24, "codec": "h264", "bitrateKbps": 670, "hasAudio": true, "sizeMb": 4.17, "isHls": false }` | Facts about the video |
| `datasetItemIndex`, `datasetField` | `12`, `videoUrl` | With dataset input: which row and field the link came from |

Videos that cannot be read (HTTP 403 or 404, a web page instead of a file, no video track) and times after the end of a
video are listed in the `FAILED` record of the run's key-value store with the reason. **They are not charged.**

### Which frames: the five modes

| Mode | You get | Good for | Speed |
| --- | --- | --- | --- |
| **Every N seconds** | A frame at 0, N, 2N ... seconds | Training data, timelines, monitoring | Fast: seeks to each time |
| **Evenly spaced** | N frames from the middle of N equal slices (never a black first or last frame) | Thumbnails, AI summaries, previews | Fast |
| **Exact times** | The times you list: `90`, `1:30`, `01:02:03.250` or `50%` | Known moments, one cover image at 10% | Fast |
| **Keyframes** | Every I-frame stored in the file (often one every 2 to 10 seconds) | Quick overview with no decoding cost | Fast: decodes keyframes only |
| **Scene changes** | The first frame, then the first frame of every new shot, with a score | Shot lists, ad analysis, smart thumbnails | Decodes the whole range, so it has a small per-minute fee |

**Start time** and **End time** limit any mode to part of the video. **Max frames per video** caps the frames saved
and charged; in scene mode, when there are more cuts than that, the strongest ones are kept.

Scene detection has two settings. **Fast** (default) looks at reference frames only, about half the work: a cut can be
found a few frames late or, rarely, missed. **Precise** looks at every frame and counts twice per minute. The
**threshold** (default 30%) sets how different a frame must be to count as a new shot: lower it to 15 to 20 to catch
fades and soft cuts, raise it to 40 to 50 for hard cuts only.

### How to use it

1. Paste direct video links, one per line, or pick a dataset from one of your runs and type the field that holds the
   links.
2. Choose **Which frames** and its setting (seconds, number of frames, times or threshold).
3. Optional: pick **JPEG, PNG or WebP**, a **max width** (512 to 1024 px is plenty for AI models), and turn on the
   **contact sheet**.
4. Run it. The **Frames** tab shows every frame as a picture with its time; **Frame images and contact sheets** lists
   the files.

Example input:

```json
{
  "urls": ["https://media.w3.org/2010/05/sintel/trailer.mp4"],
  "mode": "interval",
  "intervalSeconds": 5,
  "format": "jpeg",
  "width": 640,
  "contactSheet": true
}
```

More examples:

```json
{ "urls": ["https://cdn.example.com/ad.mp4"], "mode": "scenes", "sceneThreshold": 25, "maxFramesPerVideo": 40 }
```

```json
{ "urls": ["https://cdn.example.com/talk.mp4"], "mode": "timestamps", "timestamps": ["0:30", "10%", "50%", "1:15:00"], "format": "webp" }
```

### Contact sheet

Turn on **Make a contact sheet** to also get one grid image per video, with each frame's time code printed on it (up
to 100 tiles; with more frames, an even selection). Set the columns and the tile width. It is free, and its link is on
every row of that video (`contactSheetUrl`).

### Video links from another Actor

Pick the dataset of any run in **Read video links from a dataset** and type the field name in **URL field**, as it
appears in the dataset's JSON view: `videoUrl`, a nested field like `media.url`, or several fields separated by commas.
A field can hold one link, a list of links, or objects with a `url`. The Actor gets read access to that one dataset only.

### Supported links (and what is not supported)

- **Direct links to files**: the link must return the video itself, usually ending in `.mp4`, `.mov`, `.webm`, `.mkv`,
  `.avi`, `.m4v`, or `.m3u8` for HLS. Public links, signed links from S3, Google Cloud Storage, Azure, Cloudflare R2,
  Bunny and other CDNs, and links to records in your own Apify key-value stores all work.
- **HLS (.m3u8)**: the Actor picks the best variant, or the smallest one at least as wide as your **max width** (less to
  download). An HLS stream can only be entered at a segment start, so each frame is taken at the **first keyframe at or
  after** the time you asked for (usually within 2 seconds); `timestamp` is the real time of the frame and
  `requestedTimestamp` the time you asked for. Live streams with no end work in **Exact times** mode only.
- **Not supported: YouTube, TikTok, Instagram, Facebook, Vimeo, X, Twitch and other platform pages.** Their terms
  forbid downloading videos, and their links are web pages, not files. Use your own copy of the video, or the file
  links your own tools or storage give you.
- No logins, cookies or captchas. A site that answers 403 to automated requests is reported in `FAILED`.

### Pricing

Pay per event, no start fee:

| Event | Price | When |
| --- | --- | --- |
| Frame | **$0.0015** ($1.50 per 1,000 frames) | Each frame saved with its link and row |
| Scene detection minute | **$0.003** | Scene mode only: each started minute of video analysed (2 per minute in Precise mode) |

Examples: 10 thumbnails from each of 100 videos cost **$1.50**. A frame every 10 seconds from a 1-hour video is 360
frames, **$0.54**. Scene changes in a 30-second ad with 12 cuts: 13 frames + 1 minute = **$0.0225**. Contact sheets are
free.

Never charged: videos that fail, times after the end, and frames that could not be saved. Set a maximum cost per run
in the run options and the Actor stops cleanly when it is reached, keeping the frames saved so far; scene detection
of a video that would go over the limit is skipped before it starts.

### Limits and good to know

- Up to 1,000 videos and 5,000 frames per video per run. Default memory 1 GB; for big batches or 4K video give the run
  more memory and raise **Videos in parallel**.
- Frames are seeked, so long videos are cheap in interval, count and timestamp modes. Keyframe and scene modes read
  the whole chosen range: use **Start time** and **End time** for long videos.
- Phone videos recorded upright come out upright (rotation is applied), and `video.width` and `video.height` are the
  displayed size.
- Network errors and HTTP 429 and 5xx answers are retried; a step that takes longer than **Timeout per FFmpeg step**
  (default 15 minutes) is stopped and reported.
- Frames stay in the run's storage for the data retention of your plan. To keep them, set **Save to a named key-value
  store**, or download them with the [Bulk File Downloader](https://apify.com/pampa-data/bulk-file-downloader).

### Related pampa-data Actors

- [Image OCR Text Extractor](https://apify.com/pampa-data/image-ocr-text-extractor): read the text in your frames
  (subtitles, slides, signs): paste the `imageUrl` links.
- [Image Converter and Resizer](https://apify.com/pampa-data/image-converter): crop, resize or convert frames to AVIF.
- [Bulk File Downloader](https://apify.com/pampa-data/bulk-file-downloader): download all frames and contact sheets
  as one ZIP (dataset field `imageUrl, contactSheetUrl`).
- [Website Screenshot Generator](https://apify.com/pampa-data/website-screenshot-generator): the same idea for web
  pages.

### FAQ

**Can I extract frames from a YouTube or TikTok video?** No. Those platforms forbid downloading in their terms. If the
video is yours, download it from your own account (YouTube Studio, TikTok's download option) or upload the file to
cloud storage, then use that link.

**Which format should I pick for AI models?** JPEG at quality 85 with a max width of 768 to 1024 px: small files,
fast uploads, and the detail vision models need.

**How many frames does scene mode find?** It depends on the editing: a fast-cut ad can have a cut every second, a
lecture none at all. Every result has at least the first frame. Use **Max frames per video** to cap it.

**Is the frame at exactly the time I asked for?** For files, yes: FFmpeg decodes up to the exact frame. For HLS
playlists, it is the first keyframe at or after that time (see above).

**What does it cost to run on Apify?** You pay only the prices above; platform usage is included.

Video in the examples: *Sintel* trailer, (c) Blender Foundation, CC BY 3.0, durian.blender.org.
