#!/usr/bin/env python3
"""Play through the build view against a private Paper server with the Bayzyl plugin.

The server listens on this computer only, on a new flat world that is thrown away afterwards. The game window stays
hidden and the game ignores the real mouse and keyboard. Screenshots end up in build/run/clientGameTest/screenshots.
"""
import argparse
import hashlib
import json
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import uuid
from pathlib import Path

MOD = Path(__file__).resolve().parent.parent
PLAYER = "Player0"
SERVER_START_SECONDS = 600


def offline_id(name):
    """The id a server without account checks gives a player of this name."""
    digest = bytearray(hashlib.md5(("OfflinePlayer:" + name).encode()).digest())
    digest[6] = digest[6] & 0x0F | 0x30
    digest[8] = digest[8] & 0x3F | 0x80
    return str(uuid.UUID(bytes=bytes(digest)))


def prepare(server, plugin, port):
    (server / "plugins").mkdir()
    shutil.copyfile(plugin, server / "plugins" / "bayzyl.jar")
    (server / "eula.txt").write_text("eula=true\n")
    operator = {"uuid": offline_id(PLAYER), "name": PLAYER, "level": 4, "bypassesPlayerLimit": False}
    (server / "ops.json").write_text(json.dumps([operator]))
    properties = {
        "server-ip": "127.0.0.1", "server-port": port, "online-mode": "false", "enable-status": "false",
        "enable-query": "false", "enable-rcon": "false", "level-type": "minecraft\\:flat", "generate-structures": "false",
        "level-seed": "7312384", "gamemode": "creative", "difficulty": "peaceful", "spawn-protection": "0",
        "view-distance": "7", "simulation-distance": "3", "max-tick-time": "-1",
    }
    (server / "server.properties").write_text("".join(f"{key}={value}\n" for key, value in properties.items()))


def wait_until_started(process, log):
    deadline = time.monotonic() + SERVER_START_SECONDS
    while time.monotonic() < deadline:
        text = log.read_text(errors="replace")
        if "Done (" in text:
            if "Bayzyl enabled" not in text:
                sys.exit("The server started without the Bayzyl plugin:\n" + text[-3000:])
            return
        if process.poll() is not None:
            break
        time.sleep(0.5)
    sys.exit("The server did not start:\n" + log.read_text(errors="replace")[-3000:])


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--paper", type=Path, required=True, help="a Paper 26.3 server jar")
    parser.add_argument("--plugin", type=Path, required=True, help="the Bayzyl jar for Paper, from build/libs")
    parser.add_argument("--java", default="java", help="Java 25")
    parser.add_argument("--accept-eula", action="store_true", required=True,
                        help="accept the Minecraft EULA for the private test server")
    args = parser.parse_args()
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    # Paper unpacks and patches itself on its first start. Keeping that saves minutes on the next run.
    unpacked = MOD / "build" / "live-test" / "paper"
    unpacked.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="bzlblender-live-") as folder:
        server = Path(folder)
        prepare(server, args.plugin, port)
        log = server / "console.log"
        with log.open("w") as output:
            process = subprocess.Popen(
                [args.java, "-Xmx900m", f"-DbundlerRepoDir={unpacked}", "-jar", str(args.paper.resolve()), "--nogui"],
                cwd=server, text=True, stdin=subprocess.PIPE, stdout=output, stderr=subprocess.STDOUT)
        try:
            wait_until_started(process, log)
            print(f"The server runs on 127.0.0.1:{port}. Starting the game.", flush=True)
            result = subprocess.run(["./gradlew", "runClientGameTest", f"-Pbzlblender.server=127.0.0.1:{port}",
                                     "--console=plain"], cwd=MOD, check=False)
            if result.returncode:
                print("Last lines from the server:\n" + "\n".join(log.read_text(errors="replace").splitlines()[-25:]))
        finally:
            if process.poll() is None:
                try:
                    process.communicate("stop\n", timeout=60)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()
    sys.exit(result.returncode)


if __name__ == "__main__":
    main()
