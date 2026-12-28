# Building the desktop version

If you just want to run Verwrity or try a change to it, the [source instructions](../README.md#run-locally) are much quicker. These instructions are for making the little installer and the matching source download.

## What's in the download?

The installer carries Verwrity and its browser files, the setup program, credits and a list of the files to get. You can open `setup.pyz` as a ZIP to see exactly what's there. The three lists in [locks](locks) give the addresses and SHA-256 checksums of Python and the packages for each computer.

The first setup gets Python from Astral's python-build-standalone releases, checks it, then uses that temporary copy to get the packages from PyPI and PyTorch. It verifies the downloads before running pip with the index switched off. The copy of Faster Whisper is adapted here on the user's computer. [Changes.txt](notices/Changes.txt) explains what else changes. There's no need to install a system copy of Python or to leave pip in the finished installation.

The setup window shows the list from the platform's download manifest before fetching anything. The acknowledgement starts unticked. For unattended checks the Windows installer requires `/ACKNOWLEDGEDOWNLOADS=1`. The Mac and Linux test launcher takes `--test-setup DIRECTORY --acknowledge-downloads` for a new installation. These switches are for automated tests. Interactive setup always asks the person installing Verwrity.

On Windows this happens in the installer's temporary folder. On the Mac and Linux each build has its own directory under `Verwrity/runtimes` in the [application data folder](../user-guides/DESKTOP.md). A second launch checks the build number and goes straight to that copy. Keep old builds and your writing separate when testing.

## Make a test installer

Use a clean Git checkout, Python 3.12 with pip and the computer you're building for. On an Apple Silicon Mac you'll need the Xcode command line tools. For Linux the tests use Ubuntu 22.04 x86-64 with Xvfb and xauth. The Windows build uses [Inno Setup 6](https://jrsoftware.org/isinfo.php) by Jordan Russell and Martijn Laan on a disposable x64 GitHub runner. The check installs and uninstalls Verwrity, which is why it won't do that on your usual Windows computer.

For a private test, leave the release tag blank. Setup and the licence page will tell you the exact source filename and where to find the private download. For an installer you plan to publish, enter the intended GitHub release tag in the manual workflow or set the environment variable `VERWRITY_RELEASE_TAG` before running `build.py`. Use the same tag on all three computers. For example, `v0.1.0-beta.1` gives each installer a direct link to the matching source archive on that release. This doesn't create a tag or publish anything.

From the top of the checkout, choose a new output folder for each build.

```sh
python desktop/build.py dist/test
python desktop/package.py dist/test
```

The second command needs internet access. It installs into a test directory, checks the editor, documents, image and speech libraries, starts the launcher and checks that it shuts down. The [desktop workflow](../.github/workflows/desktop.yml) also exercises downloaded models. The JSON reports describe the files and sizes. The workflow keeps the installers themselves off the public downloads page.

## Make the source download

Use the very same commit. With Node.js 22 and npm installed, check that rebuilding both browser files gives you the same result. Then make the source archive once for all three computers.

```sh
npm ci
npm run build:editor
npm run build:gym
git diff --exit-code
python desktop/sources.py dist/source
```

Before publishing, check the release tag in the build records. Put the resulting `Verwrity-…-source.tar.gz` and its checksum alongside the installers for that revision. Include the licence files and bills of materials too. Check the source link from the installed copy and keep the archive available for as long as you offer the installers. The archive contains the project in `verwrity`, including the build scripts, and the browser packages in `browser-source`. The manifest records the revision and checksums. There are extra source trees for packages where the npm download alone doesn't give you all the editable files. GitHub's automatic source ZIP leaves out those extras.

You can build the editor from the unpacked project with the npm commands above. To try a change to a library, unpack its sources, rebuild it if necessary and replace the copy in `node_modules` after running `npm ci`. Rebuild the browser files. For Python libraries you can install your own build in the virtual environment described in the source instructions. The installed desktop libraries are ordinary files in `Lib/site-packages` on Windows or `lib/python3.12/site-packages` on the Mac and Linux. You can work on a copy of the runtime and start it with its own Python using `-I -B -X utf8 -m verwrity.desktop`. Back up your library and quit Verwrity first.

## Changing a download

[resolve.py](resolve.py) uses uv to refresh the CPU requirements and allowed hashes in the text files. Refresh the exact JSON entries on the relevant platform too. Use the original package URLs and archive hashes reported by `python -m pip install --dry-run --ignore-installed --no-deps --require-hashes --report report.json -r desktop/locks/linux.txt`, changing the filename as appropriate. Check the interpreter and its component notices separately, and update the total download size in bytes including Python. [build.py](build.py) checks each package hash against the resolved set. Review the licence texts, the installation changes and the actual files again before publishing.

To get a separate working copy of selected upstream sources, run `python desktop/sources.py --runtime-sources dist/upstream`. This checks the archives against [runtime-sources.json](locks/runtime-sources.json). These include the speech engine and loader, Python build scripts, and several libraries under the GPL, LGPL and MPL. They don't cover every native file in every wheel. Please don't turn that cache or an installed runtime into a download without checking what would be distributed and what source or replacement rights go with it.

## Reviewing dependency changes

Run `python desktop/review.py` before building and `python desktop/review.py --reports dist/test/reports` after the setup checks. If something changes, use `python desktop/review.py --reports dist/test/reports --proposal dist/compare` and compare the proposed files with [reviewed](reviewed). Leave off the reports option if you only want to check inputs. Check any new publishers, versions, native files, licence texts, changes to model terms and source requirements before updating the reviewed files. Please don't just overwrite them to make a check pass.

Run `python desktop/advisories.py dist/advisories.json` to check the pinned Python and npm packages, including the browser build tools. This sends package names and versions to OSV. New and changed advisory records need reviewing. High and critical findings stop the release even if somebody adds a reason. Lower severity findings and aliases have a written assessment in [advisories.json](reviewed/advisories.json). The scan can't see every library compiled into a wheel, the operating system, optional external programs or an author's own model files.

Use `python desktop/review.py --source PATH_TO_SOURCE_ARCHIVE` to check the Git contents, revision and the hashes of the browser sources. The workflow runs these checks on the beta branch.

## What's in the bill of materials?

Run `python desktop/sbom.py dist/test/reports` after the package checks. You'll get a CycloneDX 1.6 JSON file tied to that installer and revision. Look at the `verwrity:delivery` property to see which components are in the installer, which come from the publishers during setup and which are optional. The Python package checksums refer to the original downloads. The native file checksums refer to the files after installation. The model entries include the hashes of the individual assets. An optional copy of FFmpeg belongs to the user, so Verwrity can't give you its version or licence in advance.

This inventory describes the desktop build. It's worth reading the original notices too. A package's principal licence doesn't describe every component linked into a binary.

## Keeping a private copy of a release

GitHub deletes our test reports after a week. Before you put anything up for download, keep a copy of exactly what was tested. Building the same revision again can give you a different installer.

After the package and bill of materials checks on each computer, run `python desktop/archive.py prepare dist/test dist/private-candidate` with a fresh output folder. This copies the installer, its reports and the actual licence documents from the test installation. It leaves the Python installation, models and wheels behind.

The desktop workflow does this check on each runner too. Public runs discard the installers. If you're running the workflow manually in a private copy of the repository, tick the option to retain the candidates. Wait for all four jobs to pass. Download and unpack the four `private-*` artifacts within seven days. Use the folders `mac`, `windows`, `linux` and `source` in the example below. Each platform folder should have an installer and a `reports` folder in it. Check the installer hashes against the build logs from that run.

From a clean checkout of the same commit, choose a backed-up private folder outside the checkout. The last check needs internet access for OSV.

```sh
python desktop/archive.py collect "$HOME/Verwrity-archive" \
  --source dist/source/Verwrity-*-source.tar.gz \
  --windows dist/windows --mac dist/mac --linux dist/linux
```

This checks the source against Git, the installers against their build records, and each bill of materials and set of notices against the installed file inventory. You'll get a folder under `candidates` named after the full Git revision. You can't overwrite an existing copy. For a practice run you can add `--rehearsal` and leave out one or two computers. Those copies go under `rehearsals`.

Keep the SHA-256 printed at the end separately, along with the review decision and the link to the successful run. Make a second copy on separate storage. To check either copy later, even offline, run the following command with the folder and that original checksum.

```sh
python desktop/archive.py verify PATH_TO_REVISION_FOLDER ORIGINAL_INDEX_SHA256
```

The `downloads` folder groups the installers, source, bills of materials, project notices and checksums for review before publication. Keep the whole archive private. The `evidence` folder also contains the installed notices, dependency lists, review decisions and advisory results. The build records in `provenance.json` are unsigned. The checksums let you detect changes if you keep the original checksum safe. You'll still need to check where the build came from and review the terms before releasing it. Nothing here publishes a release.
