#!/usr/bin/env bash
# HELIOS: publish everything. Double-click "Publish HELIOS.command" on your Desktop, or run ./publish.sh here.
#   All downloads are already built in release/. This script:
#   1. gets Node.js and the GitHub tool if needed (kept in ~/.helios-tools),
#   2. signs the two Mac apps on this Mac,
#   3. uploads all 8 files to ONE GitHub release,
#   4. points the website at them and deploys it to Vercel (helios-ui.vercel.app),
#   5. checks every download link and the live site, and tells you what works.
set -uo pipefail
cd "$(dirname "$0")"; ROOT="$PWD"
exec > >(tee "$ROOT/publish-log.txt") 2>&1
REPO="${1:-helios}"; VERSION="v2.4.0"; PROJECT="helios-ui"
FILES_WANTED=(HELIOS-mac-arm64.dmg HELIOS-mac-x64.dmg HELIOS-windows-x64-setup.exe HELIOS-windows-arm64-setup.exe HELIOS-linux-x64.AppImage HELIOS-linux-arm64.AppImage HELIOS-linux-x64.deb HELIOS-linux-arm64.deb HELIOS-film.mp4 HELIOS-source.zip)
# the Mac installers (.dmg) are made on this Mac from these signed app zips
SOURCES=(HELIOS-mac-arm64.zip HELIOS-mac-x64.zip HELIOS-windows-x64-setup.exe HELIOS-windows-arm64-setup.exe HELIOS-linux-x64.AppImage HELIOS-linux-arm64.AppImage HELIOS-linux-x64.deb HELIOS-linux-arm64.deb HELIOS-film.mp4 HELIOS-source.zip)
TOOLS="$HOME/.helios-tools"; mkdir -p "$TOOLS"
export PATH="$TOOLS/node/bin:$TOOLS/gh/bin:$PATH"
OS="$(uname -s)"; ARCH="$(uname -m)"; [ "$ARCH" = "x86_64" ] && ARCH=x64; [ "$ARCH" = "aarch64" ] && ARCH=arm64
G=$'\033[32m'; Rd=$'\033[31m'; B=$'\033[1m'; N=$'\033[0m'
say() { printf '\n%s%s%s\n' "$B" "$*" "$N"; }
die() { printf '\n%s%s%s\n' "$Rd" "$*" "$N"; exit 1; }

say "0/5  Checking the release folder"
for f in "${SOURCES[@]}"; do [ -s "release/$f" ] && echo "  ${G}✓${N} $f" || die "Missing release/$f. Re-download the HELIOS 2.0 folder."; done

say "1/5  Tools"
if ! command -v npx >/dev/null 2>&1; then
  echo "  Getting Node.js…"
  plat=$([ "$OS" = Darwin ] && echo darwin || echo linux)
  f=$(curl -fsSL https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt | awk '{print $2}' | grep "^node-v.*-$plat-$ARCH.tar.gz$" | head -1)
  [ -n "$f" ] || die "Couldn't find Node.js for this computer. Install it from https://nodejs.org and run this again."
  rm -rf "$TOOLS/node" && curl -fsSL "https://nodejs.org/dist/latest-v22.x/$f" | tar xz -C "$TOOLS" && mv "$TOOLS/${f%.tar.gz}" "$TOOLS/node" || die "Node.js download failed. Check your internet connection."
fi
ghok() { gh --version >/dev/null 2>&1; }
if ! ghok; then
  echo "  Getting the GitHub tool…"
  if command -v brew >/dev/null 2>&1; then HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1 brew install gh </dev/null >/dev/null 2>&1; hash -r; fi
fi
if ! ghok; then
  GA=$([ "$ARCH" = x64 ] && echo amd64 || echo arm64)
  REL=$(curl -fsSL https://api.github.com/repos/cli/cli/releases/latest)
  if [ "$OS" = Darwin ]; then u=$(echo "$REL" | grep -oE "https://[^\"]*_macOS_$GA\.zip" | head -1)
  else u=$(echo "$REL" | grep -oE "https://[^\"]*_linux_$GA\.tar\.gz" | head -1); fi
  [ -n "$u" ] || die "Couldn't find the GitHub tool. Install it from https://cli.github.com and run this again."
  W="$(mktemp -d)"
  if [[ "$u" == *.zip ]]; then curl -fsSL -o "$W/gh.zip" "$u" && unzip -q -o "$W/gh.zip" -d "$W/x"; else mkdir -p "$W/x" && curl -fsSL "$u" | tar xz -C "$W/x"; fi
  d=$(ls -d "$W"/x/gh_* 2>/dev/null | head -1)
  [ -n "$d" ] && rm -rf "$TOOLS/gh" && mv "$d" "$TOOLS/gh" || die "GitHub tool download failed."
  rm -rf "$W"
  if [ "$OS" = Darwin ]; then xattr -cr "$TOOLS/gh" 2>/dev/null; codesign --force --sign - "$TOOLS/gh/bin/gh" 2>/dev/null; fi
  hash -r
  ghok || die "The GitHub tool won't start on this computer. Install it with: brew install gh"
fi
echo "  ${G}✓${N} Node $(node -v)   ${G}✓${N} $(gh --version | head -1)"

say "2/5  Sign in"
gh auth status >/dev/null 2>&1 || { echo "  Sign in to GitHub: open https://github.com/login/device and enter the code below."; gh auth login --hostname github.com --web --git-protocol https --skip-ssh-key </dev/null || die "GitHub sign-in didn't finish."; }
OWNER="$(gh api user --jq .login)" || die "Couldn't read your GitHub account."
VERCEL="npx --yes vercel@latest"
$VERCEL whoami >/dev/null 2>&1 || { echo "  Your browser will open to sign in to Vercel."; $VERCEL login || die "Vercel sign-in didn't finish."; }
echo "  ${G}✓${N} GitHub: $OWNER   ${G}✓${N} Vercel: $($VERCEL whoami 2>/dev/null | tail -1)"

say "3/5  Uploading the downloads to GitHub (about 1 GB, so this takes a while)"
UP="$ROOT/.upload"; rm -rf "$UP"; mkdir -p "$UP"
for f in "${FILES_WANTED[@]}"; do [ -e "$ROOT/release/$f" ] && ln -s "$ROOT/release/$f" "$UP/$f"; done
if [ "$OS" = Darwin ]; then
  for a in arm64 x64; do
    t="$(mktemp -d)"; mkdir -p "$t/dmg"
    if ditto -x -k "release/HELIOS-mac-$a.zip" "$t/dmg" && xattr -cr "$t/dmg/HELIOS.app" && codesign --force --deep --sign - "$t/dmg/HELIOS.app" 2>/dev/null; then
      ln -s /Applications "$t/dmg/Applications"
      rm -f "$UP/HELIOS-mac-$a.dmg"
      hdiutil create -quiet -volname "HELIOS" -srcfolder "$t/dmg" -ov -fs HFS+ -format UDZO -imagekey zlib-level=9 "$UP/HELIOS-mac-$a.dmg" \
        && cp "$UP/HELIOS-mac-$a.dmg" "$ROOT/release/" && echo "  ${G}✓${N} Made the Mac $a installer (HELIOS-mac-$a.dmg)" || echo "  ${Rd}✗${N} Couldn't make the Mac $a .dmg"
    fi
    rm -rf "$t"
  done
fi
if ! gh repo view "$OWNER/$REPO" >/dev/null 2>&1; then
  gh repo create "$REPO" --public --add-readme --description "HELIOS: every control on your computer, on one sheet of glass. Mac, Windows and Linux." >/dev/null || die "Couldn't create the repository $OWNER/$REPO."
  echo "  ${G}✓${N} Created github.com/$OWNER/$REPO"
fi
if ! gh api "repos/$OWNER/$REPO/commits?per_page=1" >/dev/null 2>&1; then   # empty repository: a release needs one commit
  gh api -X PUT "repos/$OWNER/$REPO/contents/README.md" -f message="HELIOS" -f content="$(printf '# HELIOS\n\nEvery control on your computer, on one sheet of glass.\n\nhttps://helios-ui-app.vercel.app\n' | base64 | tr -d '\n')" >/dev/null
fi
NOTES="HELIOS 2.4: the new Face Unlock section, for Mac (Apple Silicon and Intel), Windows (x64 and ARM) and Linux (x64 and ARM). Pick the download for your computer. Website: https://helios-ui-app.vercel.app"
gh release view "$VERSION" --repo "$OWNER/$REPO" >/dev/null 2>&1 || gh release create "$VERSION" --repo "$OWNER/$REPO" --title "HELIOS 2.4" --notes "$NOTES" --latest >/dev/null || die "Couldn't create the release."
for f in "${FILES_WANTED[@]}"; do
  printf '  %-28s %4s MB … ' "$f" "$(( $(wc -c < "$UP/$f") / 1048576 ))"
  ok=0; for try in 1 2 3; do gh release upload "$VERSION" "$UP/$f" --repo "$OWNER/$REPO" --clobber >/dev/null 2>&1 && { ok=1; break; }; sleep 4; done
  [ $ok = 1 ] && echo "${G}uploaded${N}" || echo "${Rd}failed (run this again to retry)${N}"
done
FILES=$(gh release view "$VERSION" --repo "$OWNER/$REPO" --json assets --jq '[.assets[].name] | @json')
BASE="https://github.com/$OWNER/$REPO/releases/download/$VERSION/"

say "4/5  Website → Vercel"
cd "$ROOT/$PROJECT" || die "Missing the $PROJECT folder."
printf '/* Set by publish.sh: downloads come from the GitHub release, and only these files are offered. */\nwindow.HELIOS_DOWNLOADS = "%s";\nwindow.HELIOS_FILES = %s;\n' "$BASE" "$FILES" > js/config.js
mkdir -p media && cp "$ROOT/release/HELIOS-film.mp4" media/helios-ad.mp4
printf '.env*\n.vercel\n' > .vercelignore
if [ -f .vercel/project.json ] && ! grep -q "\"projectName\":\"$PROJECT\"" .vercel/project.json; then mv .vercel "../.vercel-previous-$(date +%s)"; echo "  Moved an old Vercel link aside."; fi
[ -f .vercel/project.json ] || $VERCEL link --yes --project "$PROJECT" >/dev/null 2>&1 || { $VERCEL project add "$PROJECT" >/dev/null 2>&1; $VERCEL link --yes --project "$PROJECT" >/dev/null; } || die "Couldn't connect to the Vercel project $PROJECT."
$VERCEL deploy --prod --yes || die "The Vercel deploy didn't finish. Scroll up for its message."
cd "$ROOT"; rm -rf "$UP"

say "5/5  Checking everything works"
FAIL=0
for f in "${FILES_WANTED[@]}"; do
  code=$(curl -s -o /dev/null -I -L -w "%{http_code}" "$BASE$f")
  [ "$code" = 200 ] && echo "  ${G}✓${N} download  $f" || { echo "  ${Rd}✗${N} download  $f (HTTP $code)"; FAIL=1; }
done
SITE="https://helios-ui-app.vercel.app"
for i in 1 2 3 4 5 6; do curl -fsS "$SITE/js/config.js" 2>/dev/null | grep -q "$OWNER/$REPO" && break; sleep 5; done
curl -fsS "$SITE/js/config.js" 2>/dev/null | grep -q "$OWNER/$REPO" && echo "  ${G}✓${N} website   $SITE (download buttons point at your release)" || { echo "  ${Rd}✗${N} website   $SITE isn't serving the new version yet. Vercel printed the address it used above."; FAIL=1; }
code=$(curl -s -o /dev/null -I -w "%{http_code}" "$SITE/media/helios-ad.mp4"); [ "$code" = 200 ] && echo "  ${G}✓${N} film      $SITE/media/helios-ad.mp4" || { echo "  ${Rd}✗${N} film (HTTP $code)"; FAIL=1; }

if [ $FAIL = 0 ]; then
  printf '\n%s' "$G"
  cat <<'EOF'
        .   *        .        *      .
     *    \ | /   HELIOS IS LIVE   \ | /   *
       --  ( )  --              --  ( )  --
     .    / | \      *      .     / | \    .
EOF
  printf '%s\n' "$N"
else
  echo; echo "${B}Almost there.${N} Something above didn't check out. Run this again; it picks up where it left off."
fi
echo "  Website:   $SITE"
echo "  Downloads: https://github.com/$OWNER/$REPO/releases/tag/$VERSION"
[ "$OS" = Darwin ] && open "$SITE"
exit $FAIL
