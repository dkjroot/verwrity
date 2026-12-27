# Using FFmpeg with Verwrity

If you're dictating straight into Verwrity, you can skip this page. The desktop app can also import ordinary uncompressed PCM WAV recordings and photos of your pages in JPEG, PNG or WebP format. If you're exporting audio from another program, 16-bit PCM WAV is a good choice.

I tend to get M4A files when I record a voice note on my phone. If you've got one of those, an MP3, or a video of your manuscript pages, you'll need a separate program called **FFmpeg**. Verwrity uses it on your computer to turn the recording into audio for dictation or pick out stills for OCR. You don't have to convert each file yourself.

## Where do I get it?

Start with the [FFmpeg download page](https://ffmpeg.org/download.html). Look for the ready-made builds under **Get packages & executable files**. The big source code download is for people who want to build it themselves.

* **Windows**. Follow the Windows link to [gyan.dev](https://www.gyan.dev/ffmpeg/builds/) and download the release essentials ZIP. Extract the whole folder somewhere you're going to keep it. Open the folder and look inside `bin` for `ffmpeg.exe`. Windows might hide the `.exe` bit.
* **Mac**. If you already use [Homebrew](https://formulae.brew.sh/formula/ffmpeg), open Terminal and run `brew install ffmpeg`. Then run `command -v ffmpeg` to see where it is. On an Apple Silicon Mac it's usually `/opt/homebrew/bin/ffmpeg`. You can also use the macOS link on the FFmpeg download page.
* **Linux**. Look for `ffmpeg` in your distribution's package manager. On Ubuntu or Debian, run `sudo apt update` followed by `sudo apt install ffmpeg`. Run `command -v ffmpeg` to find the program, usually `/usr/bin/ffmpeg`.

Use a current version from a source you trust. Verwrity runs the program you choose. It needs an FFmpeg build with the [fd input protocol](https://ffmpeg.org/ffmpeg-protocols.html#fd) so it can read and seek through the file you've supplied. Some older distributions have an earlier version without it.

## Where do I tell Verwrity?

1. Open the little **Verwrity** window with **Open my library** and **Quit** in it. It's separate from the browser tab where you do your writing.
2. Click **Choose FFmpeg…**, select `ffmpeg.exe` or `ffmpeg` itself and confirm the choice. On a Mac you can press **Cmd+Shift+G** in the file chooser and paste in the full path from Terminal.
3. Check that the window shows the path you chose. Go straight back to **Scene tools → Dictate draft → Import audio file**, or **Scene tools → Import manuscript pages (OCR)** for a video. There's no need to restart.

Verwrity remembers the choice on this computer. If you move the program, choose it again. **Forget FFmpeg** clears the setting and leaves the program where it is.

## If you're running from source

Follow the [usual setup instructions](../README.md#run-locally) first. For importing WAV recordings, install the `audio-import` extra if you haven't already installed `local-stt`. Set `VERWRITY_FFMPEG` to the full path of the executable before starting Verwrity. Just having it on your search path won't do it.

In **Windows PowerShell**, change the path below to match the folder you extracted.

```powershell
$env:VERWRITY_FFMPEG = 'C:\FFmpeg\bin\ffmpeg.exe'
.\run.cmd
```

On **Mac, Linux or WSL**, run these in the project folder. For WSL, install FFmpeg inside your Linux distribution.

```sh
export VERWRITY_FFMPEG="$(command -v ffmpeg)"
venv/bin/python -m scripts.start
```

These commands apply to the current terminal session. If you're starting Verwrity from a different window later, set the variable there too.

## What if a file still won't open?

FFmpeg builds vary. For dictation you can try MP3, M4A/MP4, AAC, FLAC, Ogg/Opus, WebM, AIFF, WMA, AMR or 3GP. For video try MP4, MOV or WebM. Two files with the same extension can use different codecs. The browser also needs to be able to play the video if you want to move through nearby frames by hand.

If you're stuck, try exporting a mono or stereo PCM WAV, or take a photo of each page. You can use the same speech and OCR providers either way. Conversion happens locally. If you've chosen an online provider, the audio sections or selected page images still go to that provider when you ask it to transcribe them.
