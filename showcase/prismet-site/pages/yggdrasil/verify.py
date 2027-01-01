#!/usr/bin/env python3
"""Check the Yggdrasil Visits v5 route records offline.

Run python3 verify.py with trips.json beside this script, or supply a JSON path.
This checks the recorded map transitions, health and contact flags. The gate
index marks an observation. The data cannot prove prompt visibility or gameplay.
"""

import argparse
import json
import sys
from pathlib import Path


HOLD = "m11_10_00_00"
MAX_HP = 2100
NAMES = {
    21: "High Wall of Lothric", 22: "Undead Settlement",
    23: "Road of Sacrifices", 24: "Cathedral of the Deep",
    25: "Catacombs of Carthus", 26: "Irithyll",
    27: "Irithyll Dungeon", 28: "Lothric Castle", 29: "Grand Archives",
    32: "Archdragon Peak", 33: "Firelink Shrine", 34: "Kiln of the First Flame",
    35: "Painted World of Ariandel", 36: "Grand Roof", 37: "Kiln of Flame",
    38: "The Dreg Heap", 39: "The Ringed City", 40: "Filianore’s Rest",
    41: "Dragon Ruins", 42: "Round Plaza",
}
DESTINATIONS = {f"m39_{slot}_00_00": name for slot, name in NAMES.items()}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def unique_keys(pairs):
    obj = dict(pairs)
    require(len(obj) == len(pairs), "duplicate JSON key")
    return obj


def check_route(route, target, used):
    samples = route.get("samples")
    require(isinstance(samples, list), "expected a sample list")
    indices = [route.get(k) for k in ("landing", "gate", "home")]
    require(all(type(i) is int for i in indices), "expected integer checkpoints")
    landing, gate, home = indices
    require(0 < landing < gate < home == len(samples) - 1,
            "expected departure, landing, gate and final return in that order")

    previous = None
    returning = False
    mixed = False
    for i, sample in enumerate(samples):
        where = f"sample {i}"
        require(isinstance(sample, dict), f"{where} must be an object")
        seq = sample.get("seq")
        require(type(seq) is int and seq >= 0, f"{where} has invalid sequence number")
        require(seq not in used, f"{where} reuses sequence number {seq}")
        require(previous is None or seq == previous + 1, f"{where} is out of sequence")
        used.add(seq)
        previous = seq

        hp = sample.get("hp")
        standing = sample.get("standing")
        falling = sample.get("falling")
        require(type(hp) is int and 0 < hp <= MAX_HP, f"{where} has invalid HP")
        require(type(standing) is bool and type(falling) is bool,
                f"{where} needs boolean standing and falling flags")
        require("map" in sample, f"{where} lacks a map field")
        area = sample["map"]
        if i == 0 or i == home:
            require(area == HOLD, f"{where} must be at Roundtable Hold")
        elif i <= gate:
            require(area == target, f"{where} leaves the destination before the gate")
            if i <= landing and standing and falling:
                mixed = True
        elif area == HOLD:
            returning = True
        elif area is None:
            # One loading sample occurs on the way home from Grand Archives.
            require(target == "m39_29_00_00" and i == gate + 1 and not standing and not falling,
                    f"{where} has an unexpected loading state")
            returning = True
        else:
            require(area == target and not returning, f"{where} interrupts the return")

        if i in (0, landing, gate, home):
            require(hp == MAX_HP, f"{where} expected {MAX_HP} HP")
            require(standing and (not falling or i == landing),
                    f"{where} lacks stable ground at a checkpoint")
    return mixed


def verify(data):
    require(isinstance(data, dict) and data.get("build") == "Visits v5",
            "expected Visits v5")
    routes = data.get("routes")
    require(isinstance(routes, list) and len(routes) == len(DESTINATIONS),
            f"expected {len(DESTINATIONS)} routes")
    remaining = DESTINATIONS.copy()
    used = set()
    warnings = []
    for number, route in enumerate(routes, 1):
        require(isinstance(route, dict), f"route {number} must be an object")
        target = route.get("map")
        require(isinstance(target, str) and target in remaining,
                f"route {number} has an unknown or repeated destination")
        name = remaining.pop(target)
        require(route.get("name") == name, f"route {number} expected {name}")
        try:
            if check_route(route, target, used):
                warnings.append(name)
        except ValueError as error:
            raise ValueError(f"{name} — {error}") from error
    return warnings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path, nargs="?",
                        default=Path(__file__).with_name("trips.json"))
    args = parser.parse_args()
    try:
        with args.file.open(encoding="utf-8") as stream:
            data = json.load(stream, object_pairs_hook=unique_keys)
        warnings = verify(data)
    except (OSError, ValueError, RecursionError) as error:
        print(f"FAIL — {error}", file=sys.stderr)
        return 1
    for name in warnings:
        print(f"WARNING — {name} recorded both standing and falling on arrival.")
    landing = "landing" if len(warnings) == 1 else "landings"
    print(f"PASS — {len(DESTINATIONS)} distinct round trips. "
          f"{len(warnings)} mixed {landing}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
