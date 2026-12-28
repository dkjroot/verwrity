#!/bin/sh
# Python's URL, digest and the source revision are filled in by package.py.
set -eu
umask 077
revision='@REVISION@'
url='@URL@'
sha='@SHA256@'
here=$(CDPATH='' cd -P -- "$(dirname -- "$0")" && pwd)
os=$(uname -s)
if [ "$os" = Darwin ]; then
    base="$HOME/Library/Application Support/Verwrity"
else
    base="${XDG_DATA_HOME:-$HOME/.local/share}/Verwrity"
fi
target="$base/runtimes/$revision"
check=no
if [ "${1:-}" = --test-setup ] && [ "$#" -ge 2 ]; then
    check=yes
    target=$2
fi
error() {
    echo "$1" >&2
    if [ "$check" = no ]; then
        if [ "$os" = Darwin ]; then
            /usr/bin/osascript -e 'on run argv' -e 'display alert "Verwrity" message (item 1 of argv)' -e 'end run' "$1"
        elif command -v zenity >/dev/null; then
            zenity --error --text="$1"
        elif command -v kdialog >/dev/null; then
            kdialog --error "$1"
        fi
    fi
    exit 1
}
if [ ! -f "$target/REVISION" ]; then
    notice="$here/Downloads.txt"
    [ -s "$notice" ] || error "The download list is missing. Please extract Verwrity again."
    acknowledgement='@ACKNOWLEDGEMENT@'
    title="What will Verwrity download?"
    if [ "$check" = yes ]; then
        [ "${3:-}" = --acknowledge-downloads ] || exit 2
    elif [ "$os" = Darwin ]; then
        "$here/../MacOS/Verwrity" --review "$acknowledgement" || {
            [ "$?" = 2 ] && exit 0
            error "Couldn't show the download list. Please reinstall Verwrity."
        }
    elif command -v zenity >/dev/null; then
        zenity --text-info --title="$title" --filename="$notice" --width=680 --height=480 \
            --checkbox="$acknowledgement" --ok-label="Download and install" || exit 0
    elif command -v kdialog >/dev/null; then
        kdialog --title "$title" --textbox "$notice" 680 480 || exit 0
        answer=$(kdialog --title "Verwrity" --separate-output --checklist \
            "Tick the box to download and install the listed software." confirm "$acknowledgement" off) || exit 0
        [ "$answer" = confirm ] || exit 0
    else
        cat "$notice"
        printf "\n%s\nDownload and install? [y/N] " "$acknowledgement"
        read -r answer || exit 1
        case "$answer" in y|Y|yes|Yes) ;; *) exit 0 ;; esac
    fi
    work=$(mktemp -d "${TMPDIR:-/tmp}/verwrity.XXXXXXXX")
    trap 'rm -rf -- "$work"' EXIT
    curl --proto '=https' --proto-redir '=https' --fail -sSL --retry 2 --connect-timeout 30 "$url" -o "$work/python.tar.gz" ||
        error "Couldn't download Python. Check your internet connection and that curl is installed."
    if [ "$os" = Darwin ]; then
        actual=$(shasum -a 256 < "$work/python.tar.gz")
    else
        actual=$(sha256sum < "$work/python.tar.gz")
    fi
    [ "${actual%% *}" = "$sha" ] || error "The Python download failed its checksum. Please try again."
    tar -xzf "$work/python.tar.gz" -C "$work" || error "Could not extract Python. Check disk space."
    set -- "$target"
    if [ "$check" = yes ]; then set -- "$@" --unattended; fi
    "$work/python/bin/python3.12" -I -B -X utf8 "$here/setup.pyz" "$@" ||
        error "Setup didn't finish. Check your internet connection and disk space and reopen Verwrity."
    rm -rf -- "$work"
    trap - EXIT
fi
[ "$(cat "$target/REVISION")" = "$revision" ] || error "The installed runtime has changed."
if [ "$check" = yes ]; then exit 0; fi
exec "$target/bin/python3.12" -I -B -X utf8 -m verwrity.desktop
