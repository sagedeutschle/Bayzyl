#!/bin/zsh
set -eu
cd -- "${0:A:h}"
packaged=false
if [[ -d Station/showcase/tools/station/friends ]]; then
  cd Station/showcase/tools/station/friends
  packaged=true
elif [[ ! -f ../build.cjs && ! -f room-server.mjs ]]; then
  print -u2 'Missing Station folder. Extract the full kit and keep Station beside this launcher.'
  exit 1
fi
pages=../../../prismet-site/pages
for file in room-server.mjs room-client.js rules.js "$pages/arcade.html" \
    "$pages/arcade/"{station.js,station.css,BarlowCondensed-ExtraBold.ttf,catalog.js}; do
  if [[ ! -f "$file" || ! -r "$file" || ! -s "$file" ]]; then
    print -u2 "The station file ${file:t} is missing or unreadable."
    if [[ "$packaged" == true ]]; then
      print -u2 'Extract the full kit again and keep Station beside this launcher.'
    else
      print -u2 'Restore the station sources and run node build.cjs from showcase/tools/station.'
    fi
    exit 1
  fi
done
node_bin="$(whence -p node || true)"
if [[ -z "$node_bin" ]]; then node_bin=/opt/homebrew/bin/node; fi
if [[ ! -x "$node_bin" ]]; then
  print -u2 'Install Node.js 24.2 or newer on this Mac and reopen the launcher.'
  exit 1
fi
version="$("$node_bin" --version 2>/dev/null || true)"
autoload -Uz is-at-least
if [[ "$version" != v<->.<->.<-> ]] || ! is-at-least 24.2.0 "${version#v}"; then
  print -u2 "Found Node.js ${version:-with an unreadable version}. Install Node.js 24.2 or newer and reopen the launcher."
  exit 1
fi
if [[ "${1:-}" == --loopback ]]; then
  host=127.0.0.1
else
  device="$(/sbin/route -n get default | /usr/bin/awk '/interface:/{print $2;exit}')"
  if [[ "$device" != en<-> ]]; then
    print -u2 'Connect to home Wi-Fi or Ethernet. The default route is not a local network adapter.'
    exit 1
  fi
  host="$(/usr/sbin/ipconfig getifaddr "$device" || true)"
  if [[ -z "$host" ]]; then
    print -u2 'No local IPv4 address. Reconnect to home Wi-Fi or Ethernet.'
    exit 1
  fi
fi
print 'Use only on a trusted home network. This preview uses unencrypted HTTP.'
print 'Open the printed address and choose Casino → Play with friends → Private room.'
print 'Copy the invite for the other players. Press Control-C here to close all rooms.'
exec "$node_bin" room-server.mjs --host "$host"
