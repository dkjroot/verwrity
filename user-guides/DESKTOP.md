# Installing Verwrity on your computer

**The desktop installers are still being tested.** If there isn't a download for your computer on the [Verwrity releases page](https://github.com/dkjroot/verwrity/releases), you can [run Verwrity from source](../README.md#run-locally) in the meantime.

The idea is that you can install Verwrity, open it and get on with writing. The desktop app comes with its own copy of Python. You can write a book, check your spelling, look up a word, use the wiki and manage your references without downloading a single AI model.

## Which file do I want?

Look under **Assets** on the release you've chosen. GitHub adds a couple of source code downloads of its own, which can be a bit confusing the first time you see them.

* **For Windows x64**, open `Verwrity-Windows-x64-Setup.exe`, follow the instructions and start **Verwrity** from the Start menu.
* **On a Mac with an Apple chip**, open `Verwrity-Mac-arm64.dmg`, drag **Verwrity** into **Applications**, eject the disk image and open Verwrity from Applications. If you're wondering which Mac you've got, look in **About This Mac**. You'll need an Apple chip and macOS 14 or later.
* **On Linux x86-64**, save `Verwrity-Linux-x86_64.AppImage` somewhere you'll remember, allow it to run as a program in the file's properties and double-click it. If your file manager doesn't offer that option, open a terminal in the same folder and run `chmod +x Verwrity-Linux-x86_64.AppImage` followed by `./Verwrity-Linux-x86_64.AppImage`. If your distribution doesn't have FUSE set up, try `./Verwrity-Linux-x86_64.AppImage --appimage-extract-and-run`.

If your computer blocks a download or warns you about the publisher, stop and check the release notes. Please don't turn off your computer's security settings to get Verwrity running.

## Your first project

1. Open Verwrity. The first time, it'll ask if you want to copy an existing library. If you're just starting out, choose **No**.
2. Verwrity opens [your writing space](http://127.0.0.1:8000) in your usual browser. That rather odd looking address is on your own computer. There's no need to sign up for anything.
3. Choose **New project**, give it a name and click **Create and save**. Write a line or two and use **File → Save project**. You can also press Ctrl+S or Cmd+S.
4. Try **File → Export project** and check your Downloads folder for your project ZIP. If you've turned on Writing history and want to keep that too, use **File → Private backup**. It can include things you've deleted, so think twice before sending that one to somebody!

Closing the tab leaves Verwrity running. Click **Open Verwrity** in its little window to get back to your work. When you're finished, save, close the tab and click **Quit** in that window.

If you've already got Verwrity running from source, save your work and stop that copy first. The two copies use the same address. If you see a message about port 8000 being in use and you don't know what's using it, please don't go killing random programs!

## Where's my writing?

Click **Open my library** in the Verwrity window. Your named projects, recovery drafts, Study attachments and any recorded Writing history live here. The folder is separate from the installed program.

| Computer | Usual library location |
| --- | --- |
| Windows | `%LOCALAPPDATA%\Verwrity\library\local-user` |
| Mac | `~/Library/Application Support/Verwrity/library/local-user` |
| Linux | `~/.local/share/Verwrity/library/local-user`, or under `$XDG_DATA_HOME` if you've set it |

If you're moving across from the source version, stop it first. Choose **Yes** when the desktop app offers to copy your library and point it at the `local-user` folder inside `user_files`. You'll need room for another copy. Verwrity checks the copies before opening the new library. Your original files stay where they are. The two libraries are independent, so changes you make in one won't turn up in the other.

You can also bring across one book at a time. Use **Open a project ZIP from elsewhere** and click **Import**. If you're offered a separate copy because that project already exists, check which copy you want to work on before you start editing.

Your AI settings, API keys and permission to use online services stay behind. Set them up again if you want to. You can point Verwrity at model files you already have. The desktop app keeps its own AI settings and managed model folders under `private/local-user` alongside the library. Don't send anyone the whole Verwrity data folder.

## Dictation, reading aloud and OCR

Open **Settings → AI Models**. For local reading aloud, choose Kokoro and download its model and voices. For dictation, choose Faster Whisper and download a suitable model. I'd try `base.en` first if you're dictating in English. You'll need an internet connection for the downloads. After that you can use them offline.

You can use the microphone, import uncompressed PCM WAV files and bring in JPEG, PNG or WebP photos without installing anything else. If you want to import a phone recording such as an M4A, an MP3 or a video of your manuscript, [get FFmpeg separately](FFMPEG.md) and click **Choose FFmpeg…** in the little Verwrity window.

These tools use your CPU. I often do that myself because my graphics card is already full of the language model! You can still point Verwrity at an LLM server using your GPU. If you'd like to use CUDA for speech or OCR too, see the [Windows, Mac, Linux and WSL source instructions](../README.md#run-locally) and the [detailed AI setup](REFERENCE.md#ai-and-speech-capabilities).

For **OCR**, I'd try one clear page with **PaddleOCR** first. It's experimental and the model download is about 2 GB. On a Mac with 16 GB of memory the little three-line test took about 25 seconds the first time and 11 seconds the next. A whole page can take much longer. Check the result against your original before giving it a chapter, particularly if it's handwritten.

The other local option is **olmOCR**. It's about a 17 GB download and can take roughly 34 GB of memory just to hold the model on the CPU. You'll need more for the rest of the job.

For manuscript import you can also choose **Mistral OCR**, **Azure Document Intelligence Read** or **Google Cloud Vision** without downloading local OCR models. You'll need your own account and API key and the provider may charge you. **The selected page images will leave your computer.** You'll be asked to allow the provider's address in Settings and confirm the upload when importing. Cancelling can't recall a request that's already arrived. Sending text for online correction is a separate choice. Selecting part of a PDF in Study stays local.

See [Dictation, OCR and speed reading](IMPORT-AND-READING.md) for a walkthrough.

## Recovery, updates and going back

If the server stops while you're typing, **keep the tab open**. Restart Verwrity and let the tab reconnect, then try saving again. Stay in the same browser and profile. Unfinished dictation and OCR sessions can depend on information in that browser. Don't clear the site's data or rely on a private browsing window to keep it for tomorrow.

If you're offered a recovered draft, choose **Continue recovered draft** to see the newer writing. **Open named project instead** discards those changes. Verwrity keeps a current recovery copy and two earlier ones. [Here's how recovery works](REFERENCE.md#working-heads-named-saves-and-recovery).

Before updating, save your project and take a private backup and a plain text copy. Quit Verwrity and copy the whole library somewhere safe as well. Run the new Windows installer, replace the app in Applications on the Mac or open the newer AppImage on Linux.

If Verwrity offers to upgrade older files, it'll show you how many there are and where it'll put the originals. **Yes** backs them up and upgrades them. **No** leaves them for another day. **Cancel** quits.

If you need to go back, save any new work separately first. Quit, keep a copy of the newer library and reinstall the earlier program. Use the library you copied before updating with that version. The automatic upgrade backup contains only the files that needed converting. It isn't a copy of everything. An older version may be unable to read a newer ZIP, which is one reason I like to keep a plain text copy too.

You can remove the app in Windows Settings, move the Mac app to the Bin or delete the AppImage. Leave your library and the data folder alone if you're planning to reinstall.
