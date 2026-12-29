#!/bin/bash
# Verify both Finder's mounted volume and a copy outside the disk image.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(node -p 'require("./package.json").version')
{ cat native/Activity.swift; echo; cat tests/mac-activity.swift; } | xcrun swift -
for arch in arm64 x64; do
  image="release/PawPal-$version-mac-$arch.dmg"
  hdiutil verify "$image"
  work=$(mktemp -d)
  vol="$work/mount"
  mkdir -p "$vol" "$work/Applications"
  hdiutil attach -readonly -nobrowse -mountpoint "$vol" "$image"
  trap 'hdiutil detach "$vol"' EXIT
  title=$(diskutil info -plist "$vol" | plutil -extract VolumeName raw -o - -)
  echo "$arch mounted as $title"
  test "$title" = PawPal
  test -x "$vol/PawPal.app/Contents/Resources/PawInput"
  test "$(readlink "$vol/Applications")" = /Applications
  test -s "$vol/.DS_Store"
  test -s "$vol/.background.tiff"
  installed="$work/Applications/PawPal.app"
  ditto "$vol/PawPal.app" "$installed"
  xcrun swift tests/mac-identity.swift "$installed" "$vol/.background.tiff"
  lipo "$installed/Contents/MacOS/PawPal" -verify_arch "${arch/x64/x86_64}"
  lipo "$installed/Contents/Resources/PawInput" -verify_arch arm64 x86_64
  codesign --verify --deep --strict "$vol/PawPal.app"
  codesign --verify --deep --strict "$installed"
  if [[ "$arch" = x64 ]]; then
    node tests/mac-garden.cjs "$installed/Contents/Resources/PawInput"
  fi
  hdiutil detach "$vol"
  trap - EXIT
  # Only remove the temporary copy and its two empty parent directories.
  /usr/bin/python3 -c 'import shutil,sys; shutil.rmtree(sys.argv[1])' "$installed"
  rmdir "$work/Applications"
  if [[ -d "$vol" ]]; then rmdir "$vol"; fi
  rmdir "$work"
done
