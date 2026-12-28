# Installing Verwrity on your computer

**The desktop installers are still being tested.** If there isn't a download for your computer on the [Verwrity releases page](https://github.com/dkjroot/verwrity/releases), you can [run Verwrity from source](../README.md#run-locally) in the meantime.

You don't need to install Python or know anything about it. **You'll need an internet connection for setup.** On Windows this happens while you're installing Verwrity. On the Mac and Linux it happens the first time you open it. Verwrity gets its own copy of Python from Astral and the other bits and pieces from PyPI and PyTorch. It checks each download before using it.

Before anything downloads, you'll see a list of the libraries and their project pages. Tick the box to acknowledge that they have their own licence terms. If you'd prefer to stop there, click **Cancel**. You can find the notices afterwards under **Licences and source** in the Verwrity window.

Setup downloads Python from Astral on GitHub and the libraries from PyPI and PyTorch. If you choose to download AI models, they come from GitHub or Hugging Face. Those services and their download hosts can see your IP address and the files you request. Their own privacy policies apply. Verwrity doesn't send your writing with those requests.

If you'd like to read the notices before setup, click **Read licences** on Windows or open the **LICENCES** folder on the Mac disk image or in the extracted Linux folder. Later, go to **Help → About, licences and source** in your browser. You can also read the [SCOWL spelling list credits and terms](../verwrity/analysis/data/SCOWL_LICENSE.txt) and the [WordNet 2.1 copyright notice and disclaimer](../verwrity/analysis/data/WordNet_license.txt) here.

After that you can go offline and get on with writing. You can check your spelling, look up a word, use the wiki and manage your references without downloading a single AI model.

## How much am I downloading?

The first file is quite small. If you're using your phone as a hotspot you'll be more interested in the second figure! These are approximate sizes for a fresh installation.

| Computer | First file | Further downloads during setup | Space used afterwards |
| --- | ---: | ---: | ---: |
| Windows x64 | 8.5 MB | 289 MB | 945 MB |
| Mac with an Apple chip | 6.5 MB | 231 MB | 815 MB |
| Linux x86-64 | 6.4 MB | 389 MB | 1.16 GB |

I'd leave a few GB free while it's unpacking everything. Allow extra space for your writing and any models you choose to download. If setup gets interrupted, open the installer again on Windows or reopen Verwrity on the Mac or Linux. It'll need to download the files again.

## Which file do I want?

Look under **Assets** on the release you've chosen. GitHub adds a couple of source code downloads of its own, which can be a bit confusing the first time you see them.

* **For Windows x64**, open `Verwrity-Windows-x64-Setup.exe`, follow the instructions and start **Verwrity** from the Start menu.
* **On a Mac with an Apple chip**, open `Verwrity-Mac-arm64.dmg`, drag **Verwrity** into **Applications**, eject the disk image and open Verwrity from Applications. If you're wondering which Mac you've got, look in **About This Mac**. You'll need an Apple chip and macOS 14 or later.
* **On Linux x86-64**, extract `Verwrity-Linux-x86_64.tar.gz` somewhere you'll remember. Open the resulting folder and run **Verwrity**. Keep all the files together. If double-clicking opens a text editor or nothing seems to happen, open a terminal in that folder and run `./Verwrity`. You'll need a graphical desktop, `curl`, `tar` and `sha256sum`. If you haven't got Zenity or KDialog, read the list in the terminal and type `yes` to acknowledge the terms and start the download.

If your computer blocks a download or warns you about the publisher, stop and check the release notes. Please don't turn off your computer's security settings to get Verwrity running.

## Your first project

1. Open Verwrity and click **Start writing**. It'll make a library for you. You don't need to find a folder or create one yourself. If you're moving a whole library across from another copy of Verwrity, [see below](#bringing-your-books-with-you) first.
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

## Bringing your books with you

If you've already got a whole library you'd like to bring across, save your work and close the old copy of Verwrity first. On the welcome screen choose **Copy an existing library…**, then **Choose folder…**.

If you used to start Verwrity by double-clicking `run.cmd` on Windows or `run.command` on the Mac, choose the folder containing that file. It's wherever you unpacked or cloned Verwrity. For example, if you used to double-click `Downloads\verwrity-main\run.cmd`, choose `verwrity-main` in Downloads. Verwrity will look inside it for you. You can also choose the folder containing your saved project ZIPs.

Check the folder Verwrity found and click **Copy this library**. If you opened the picker by mistake, cancel it, click **Back** and choose **Start writing**. You'll need room for another copy. Verwrity checks the copies before opening the new library. Your original files stay where they are. The two libraries are independent, so changes you make in one won't turn up in the other.

You can also bring across one book at a time. Use **Open a project ZIP from elsewhere** and click **Import**. If you're offered a separate copy because that project already exists, check which copy you want to work on before you start editing.

Your AI settings, API keys and permission to use online services stay behind. Set them up again if you want to. You can point Verwrity at model files you already have. The desktop app keeps its own AI settings and managed model folders under `private/local-user` alongside the library. Don't send anyone the whole Verwrity data folder.

## Dictation, reading aloud and OCR

Open **Settings → AI Models**. Before you download a model you'll see who published it, how much to download and links to the model and its licence. Kokoro includes a separate list of voices. Tick the box for that download, or cancel and use files you already have. For local reading aloud, choose Kokoro and download its model and voices. If you prefer an online voice, Google Cloud TTS needs your own API key. Edge TTS is experimental and available only when running from source. For dictation, choose Faster Whisper and download a suitable model. I'd try `base.en` first if you're dictating in English. You'll need an internet connection for the downloads. After that you can use them offline.

You can use the microphone, import uncompressed PCM WAV files and bring in JPEG, PNG or WebP photos without installing anything else. If you want to import a phone recording such as an M4A, an MP3 or a video of your manuscript, [get FFmpeg separately](FFMPEG.md) and click **Choose FFmpeg…** in the little Verwrity window.

These tools use your CPU. I often do that myself because my graphics card is already full of the language model! You can still point Verwrity at an LLM server using your GPU. If you'd like to use CUDA for speech or OCR too, see the [Windows, Mac, Linux and WSL source instructions](../README.md#run-locally) and the [detailed AI setup](REFERENCE.md#ai-and-speech-capabilities).

For **OCR**, I'd try one clear page with **PaddleOCR** first. It's experimental and the model download is about 2 GB. On a Mac with 16 GB of memory the little three-line test took about 25 seconds the first time and 11 seconds the next. A whole page can take much longer. Check the result against your original before giving it a chapter, particularly if it's handwritten.

The other local option is **olmOCR**. It's about a 17 GB download and can take roughly 34 GB of memory just to hold the model on the CPU. You'll need more for the rest of the job.

For manuscript import you can also choose **Mistral OCR**, **Azure Document Intelligence Read** or **Google Cloud Vision** without downloading local OCR models. You'll need your own account and API key and the provider may charge you. **The selected page images will leave your computer.** You'll be asked to allow the provider's address in Settings and confirm the upload when importing. Cancelling can't recall a request that's already arrived. Sending text for online correction is a separate choice. Selecting part of a PDF in Study stays local.

See [Dictation, OCR and speed reading](IMPORT-AND-READING.md) for a walkthrough.

## Recovery, updates and going back

If the server stops while you're typing, **keep the tab open**. Restart Verwrity and let the tab reconnect, then try saving again. Stay in the same browser and profile. Unfinished dictation and OCR sessions can depend on information in that browser. Don't clear the site's data or rely on a private browsing window to keep it for tomorrow.

If you're offered a recovered draft, choose **Continue recovered draft** to see the newer writing. **Open named project instead** discards those changes. Verwrity keeps a current recovery copy and two earlier ones. [Here's how recovery works](REFERENCE.md#working-heads-named-saves-and-recovery).

Before updating, save your project and take a private backup and a plain text copy. Quit Verwrity and copy the whole library somewhere safe as well. Run the new Windows installer, replace the app in Applications on the Mac or extract the new Linux folder. Each new build downloads its own set of files, so wait until you're back online before updating.

If Verwrity offers to upgrade older files, it'll show you how many there are and where it'll put the originals. **Yes** backs them up and upgrades them. **No** leaves them for another day. **Cancel** quits.

If you need to go back, save any new work separately first. Quit, keep a copy of the newer library and reinstall the earlier program. Use the library you copied before updating with that version. The automatic upgrade backup contains only the files that needed converting. It isn't a copy of everything. An older version may be unable to read a newer ZIP, which is one reason I like to keep a plain text copy too.

You can remove the app in Windows Settings, move the Mac app to the Bin or delete the extracted Linux folder. On the Mac and Linux this leaves the downloaded programs in the `runtimes` folder alongside `library`. If you've quit and removed all copies of Verwrity you can delete just `runtimes` to get that space back. **Don't delete the whole Verwrity folder. That's where your books live.**

If you'd like to see who made the software or look up a citation style, click **Licences and source** in the little Verwrity window. You can read the credits offline.
