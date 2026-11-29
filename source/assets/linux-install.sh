#!/bin/sh
# Installs HELIOS for the current user: copies the app to ~/.local/opt/helios and adds a menu entry.
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$HOME/.local/opt" "$HOME/.local/share/applications" "$HOME/.local/bin"
rm -rf "$HOME/.local/opt/helios" && cp -r "$DIR" "$HOME/.local/opt/helios"
ln -sf "$HOME/.local/opt/helios/helios" "$HOME/.local/bin/helios"
cat > "$HOME/.local/share/applications/helios.desktop" <<EOF
[Desktop Entry]
Name=HELIOS
Comment=Every control on your computer, on one sheet of glass
Exec=$HOME/.local/opt/helios/helios
Icon=$HOME/.local/opt/helios/helios.png
Type=Application
Categories=Utility;Settings;
EOF
echo "HELIOS is installed. Open it from your app menu, or run: helios"
