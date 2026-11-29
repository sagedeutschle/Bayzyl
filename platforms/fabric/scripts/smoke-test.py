#!/usr/bin/env python3
"""Exercise the released Fabric jar on a new loopback-only world using Java 25."""
import argparse
import queue
import shutil
import socket
import subprocess
import tempfile
import threading
import time
from pathlib import Path


def exercise(send, check):
    check('bzl fabric','Bayzyl Fabric 0.3.0-alpha.1')
    check('bayzyl help','/bayzyl corner1')
    check('bayzyl help find water','/leaktest')
    check('bayzyl help hollowcylinder','<radius>')
    check('bayzyl help roadplanner','width:')
    send('forceload add 0 0 47 47')
    time.sleep(2)
    send('fill 4 60 4 22 67 12 air')
    send('fill 1 70 1 12 80 12 air')
    check('bayzyl corner1 5 60 5','Corner 1')
    check('corner2 6 61 6','Corner 2')
    check('measure','(8 blocks)')
    check('set stone','Changed 8')
    check('execute if block 5 60 5 stone run say SET_OK','SET_OK')
    check('copy','Copied 8')
    check('replace stone andesite','Changed 8')
    check('paste 7 60 5','Pasted 8')
    check('execute if block 7 60 5 stone run say PASTE_OK','PASTE_OK')
    check('undo','Undid 8')
    check('execute if block 7 60 5 air run say UNDO_OK','UNDO_OK')
    check('redo','Redid 8')
    check('execute if block 7 60 5 stone run say REDO_OK','REDO_OK')
    check('cut','Cut 8')
    check('undo','Undid 8')
    send('setblock 5 60 5 chest')
    send('item replace block 5 60 5 container.0 with diamond 3')
    check('set glass','Changed 8')
    check('undo','Undid 8')
    check('execute if items block 5 60 5 container.0 diamond run say INVENTORY_RESTORED','INVENTORY_RESTORED')
    check('copy','Copied 8')
    check('paste 14 60 5','Pasted 8')
    check('execute if items block 14 60 5 container.0 diamond run say CONTAINER_PASTE','CONTAINER_PASTE')
    send('item replace block 14 60 5 container.0 with emerald')
    check('undo','A block has changed')
    check('execute if items block 14 60 5 container.0 emerald run say CONFLICT_SAFE','CONFLICT_SAFE')
    check('pos1 17 61 5','Corner 1')
    check('pos2 17 61 5','Corner 2')
    send('setblock 17 60 5 stone')
    for new_block in ['poplar_log[axis=x]', 'poplar_shelf', 'poplar_sign', 'straw_bed[part=foot,facing=east]']:
        check('set '+new_block,'Changed 1')
        check('execute if block 17 61 5 '+new_block+' run say NEW_BLOCK_OK','NEW_BLOCK_OK')
        check('undo','Undid 1')
        check('execute if block 17 61 5 air run say NEW_UNDO_OK','NEW_UNDO_OK')
    check('set poplar_sign','Changed 1')
    send('data merge block 17 61 5 {is_waxed:1b}')
    check('copy','Copied 1')
    check('paste 18 61 5','Pasted 1')
    check('execute if data block 18 61 5 {is_waxed:1b} run say SIGN_DATA_OK','SIGN_DATA_OK')
    check('undo','Undid 1')
    check('undo','A block has changed')
    check('set poplar_sign{is_waxed:0b}', 'Changed 1')
    check('undo', 'Undid 1')
    check('replace poplar_sign{is_waxed:0b} stone','Changed 0')
    check('replace poplar_sign{is_waxed:1b} stone','Changed 1')
    check('undo','Undid 1')
    check('execute if data block 17 61 5 {is_waxed:1b} run say NBT_AUTHORED','NBT_AUTHORED')
    check('pos1 4 63 4','Corner 1')
    check('pos2 6 65 6','Corner 2')
    check('walls cobblestone','Changed 24')
    check('outline smooth_stone','Changed 26')
    check('ellipsoid granite','Changed 19')
    check('pos1 1 70 1','Corner 1')
    check('pos2 12 80 12','Corner 2')
    check('set calcite','with confirm')
    check('set calcite confirm:true','Changed 1584')
    check('undo','Undid 1584')
    send('fill 6 60 8 14 62 10 air')
    send('fill 6 60 8 14 60 10 stone')
    send('setblock 8 61 9 redstone_block')
    send('setblock 10 61 9 redstone_lamp')
    send('setblock 9 61 9 repeater[facing=east,delay=3]')
    check('pos1 8 61 9','Corner 1')
    check('pos2 10 61 9','Corner 2')
    check('bzl audit','Redstone audit findings')
    check('redstoneaudit show 1','/redstoneaudit fix 1')
    send('setblock 8 61 9 air')
    check('redstoneaudit fix 1','circuit changed')
    send('setblock 8 61 9 redstone_block')
    check('redstoneaudit','Redstone audit findings')
    check('redstoneaudit fix 1','Rotated the repeater')
    time.sleep(1)
    check('execute if block 9 61 9 repeater[facing=west,delay=3] if block 10 61 9 redstone_lamp[lit=true] run say REPAIR_OK','REPAIR_OK')
    check('bzl undo','Undid 1')
    time.sleep(1)
    check('execute if block 9 61 9 repeater[facing=east,delay=3] if block 10 61 9 redstone_lamp[lit=false] run say REPAIR_UNDO_OK','REPAIR_UNDO_OK')
    check('redo','Redid 1')
    send('setblock 10 61 9 air')
    check('redstoneaudit suggest','Add an output indicator')
    check('redstoneaudit clear','Cleared')
    # Run the six builder tools on a separate, level plot.
    send('fill 3 179 18 15 185 31 air')
    send('fill 3 180 18 15 180 31 stone')
    check('bayzyl corner1 5 180 21', 'Corner 1')
    check('bayzyl corner2 11 180 21', 'Corner 2')
    check('bayzyl roadplanner preview width:1 surface:stone_bricks', 'Direct road')
    check('execute if block 8 180 21 stone run say ROAD_PREVIEW_OK', 'ROAD_PREVIEW_OK')
    check('roadplanner apply', 'Changed')
    check('execute if block 8 180 21 stone_bricks run say ROAD_OK', 'ROAD_OK')
    check('bayzyl undo', 'Undid')
    check('execute if block 8 180 21 stone run say ROAD_UNDO_OK', 'ROAD_UNDO_OK')
    send('setblock 7 181 24 oak_stairs[facing=west,half=top]')
    check('bayzyl corner1 7 181 24', 'Corner 1')
    check('bayzyl corner2 7 181 24', 'Corner 2')
    check('bayzyl refit preview oak poplar', 'Refit 1')
    check('refit apply', 'Changed 1')
    check('execute if block 7 181 24 poplar_stairs[facing=west,half=top] run say REFIT_OK', 'REFIT_OK')
    check('bayzyl undo', 'Undid')
    check('buildphases materials all', 'oak_stairs')
    check('bayzyl buildphases list', 'construction phases')
    check('bayzyl corner1 4 180 25', 'Corner 1')
    check('bayzyl corner2 13 184 30', 'Corner 2')
    check('bayzyl walktest villager 5 181 26 11 181 26', 'Ground route')
    send('setblock 10 181 28 sculk_sensor')
    check('bayzyl vibrationmap step 5 181 28 wool 7 181 28', 'occluded by wool')
    send('setblock 7 181 29 stone')
    send('setblock 6 181 29 water')
    check('bayzyl leaktest 7 181 29', 'can wet')
    check('execute if block 7 181 29 stone run say PLUG_INTACT', 'PLUG_INTACT')
    # Check the block count of each primitive and distinguish its solid center from its hollow shell.
    shape_counts = {'sphere':81,'hsphere':62,'dome':51,'hdome':37,'bowl':51,'hbowl':37,
                    'cyl':63,'hcyl':36,'pyramid':35,'hpyramid':25}
    for shape, count in shape_counts.items():
        send('fill 18 80 18 24 86 24 air')
        height = ' 3' if shape in ('cyl','hcyl') else ''
        check(f'bzl {shape} gold_block 2{height} at 21 83 21', f'Changed {count} blocks')
        center = 'air' if shape.startswith('h') else 'gold_block'
        check(f'execute if block 21 83 21 {center} run say {shape}_CENTER',f'{shape}_CENTER')
        check('undo',f'Undid {count}')



def run(server, java):
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]

    (server / "eula.txt").write_text("eula=true\n")
    properties = {
        "server-ip": "127.0.0.1", "server-port": port, "online-mode": "true",
        "enforce-whitelist": "true", "white-list": "true", "enable-status": "false",
        "enable-query": "false", "enable-rcon": "false", "level-type": "minecraft:flat",
        "generate-structures": "false", "level-seed": "7312384", "pause-when-empty-seconds": "-1",
        "view-distance": "3", "simulation-distance": "3",
    }
    (server / "server.properties").write_text("".join(f"{key}={value}\n" for key, value in properties.items()))
    proc = subprocess.Popen([java, "-Xmx1200m", "-XX:ActiveProcessorCount=3", "-jar", "fabric-server.jar", "nogui"],
                            cwd=server, text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.STDOUT, bufsize=1)
    lines = queue.Queue()

    def collect():
        for line in proc.stdout:
            lines.put(line.rstrip())
        lines.put(None)

    threading.Thread(target=collect, daemon=True).start()

    def wait_for(expected, seconds=12):
        deadline = time.monotonic() + seconds
        recent = []
        while time.monotonic() < deadline:
            try:
                line = lines.get(timeout=max(deadline - time.monotonic(), 0.01))
            except queue.Empty:
                break
            if line is None:
                break
            recent.append(line)
            if expected in line:
                return
        raise RuntimeError(f"Missing {expected!r}. Recent server output:\n" + "\n".join(recent[-15:]))

    def send(command):
        proc.stdin.write(command + "\n")
        proc.stdin.flush()

    def check(command, expected):
        send(command)
        wait_for(expected)
        print(f"PASS {command}", flush=True)

    try:
        wait_for("Done (", 240)
        exercise(send, check)
    finally:
        if proc.poll() is None:
            send("stop")
            try:
                proc.wait(timeout=40)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("fabric-launcher", "minecraft-server", "fabric-api", "mod"):
        parser.add_argument("--" + name, type=Path, required=True)
    parser.add_argument("--java", default="java")
    parser.add_argument("--accept-eula", action="store_true", required=True, help="accept the Minecraft EULA for the disposable test server")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="bayzyl-fabric-qa-") as tmp:
        root = Path(tmp)
        (root / "mods").mkdir()
        for source, dest in [(args.fabric_launcher, "fabric-server.jar"), (args.minecraft_server, "server.jar"),
                             (args.fabric_api, "mods/fabric-api.jar"), (args.mod, "mods/bayzyl.jar")]:
            shutil.copyfile(source, root / dest)
        run(root, args.java)
    print("All Fabric smoke checks passed.")


if __name__ == "__main__":
    main()
