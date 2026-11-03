#!/usr/bin/env python3
#
#  stream-fps.py
#  MulleUIVideoGenerator
#
#  Copyright (c) 2026 Nat! - Mulle kybernetiK.
#
"""Measure the MulleUIVideoGenerator --serve pipeline.

Every number in the "Live streaming" table of README.md came out of this
script: one generator run per row, one MJPEG viewer attached, and the arrival
time of each complete JPEG part recorded. Nothing is taken from the
generator's own counters except its frame counts.

    render   frames drawn per wall second of the whole run
    viewer   frames that reached the viewer per second, between the first and
             the last one
    got      frames that reached the viewer against the frames the run emitted
    first    seconds from process start to the first frame at the viewer
    worst    the longest gap between two frames at the viewer

`first` is the number to look at when a row comes up short. A paced run does
not lose frames while it runs: a viewer that attaches late misses the frames
that were drawn before it was registered, and those are the only ones that go
missing (see "Known frame drops" in README.md).

usage:
    bench/stream-fps.py                  # the six README rows, 10 s each
    bench/stream-fps.py --seconds 2      # the same rows, faster and rougher
    bench/stream-fps.py --mode unpaced   # encoder throughput at 800x600
    bench/stream-fps.py --mode render    # render cost per canvas size
    bench/stream-fps.py --mode stall     # what a viewer that stops reading gets

The generator is taken from --binary, $MULLE_UIVIDEOGENERATOR, the PATH, or the
newest product in the mulle-sde cache, in that order.
"""

import argparse
import glob
import json
import os
import re
import select
import shlex
import shutil
import socket
import subprocess
import sys
import time

# the rows of the README table: canvas, rate
ROWS = [(320, 240, 60),
        (480, 360, 60),
        (640, 480, 60),
        (800, 600, 60),
        (800, 600, 30),
        (800, 600, 120)]

# canvases of the render measurement, which is what the readback costs
RENDER_SIZES = [(320, 240), (480, 360), (640, 480), (800, 600)]

# the scripts run relative to the project root, whatever the working directory
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

REQUEST = b"GET / HTTP/1.0\r\n\r\n"


def generatorCommand(binary):
    binary = binary or os.environ.get("MULLE_UIVIDEOGENERATOR")
    if binary:
        return shlex.split(binary)

    found = shutil.which("MulleUIVideoGenerator")
    if found:
        return [found]

    #
    # mulle-sde crafts into its cache directory and not into the project, so
    # that is where a product is, whatever the working directory is. Going
    # through `mulle-sde run` instead would add mulle-sde's start-up to every
    # row and its timeout to a preview that is meant to outlive it.
    #
    pattern = os.path.join(os.path.expanduser("~"), ".mulle", "var", "cache",
                           "sde", "MulleUIVideoGenerator-*", "kitchen",
                           "MulleUIVideoGenerator")
    cached = glob.glob(pattern)
    if cached:
        return [max(cached, key=os.path.getmtime)]

    sys.exit("stream-fps.py: no MulleUIVideoGenerator found. Craft one with "
             "'mulle-sde craft --build-style Release' or name it with --binary")


def generatorArguments(width, height, fps, frames, port, unpaced, serve):
    arguments = []
    if serve:
        arguments += ["--serve", "--serve-port", str(port)]
    if unpaced:
        arguments += ["--unpaced"]
    arguments += ["--width", str(width),
                  "--height", str(height),
                  "--fps", str(fps),
                  "--frames", str(frames),
                  "--setup", "demo/setup.js",
                  "demo/frame.js"]
    return arguments


#
# The parts of a multipart response: read a header, then exactly
# Content-Length bytes, and stamp the moment the last byte arrived. The HTTP
# response header in front of the first part has no Content-Length and is
# skipped the same way.
#
class Parts:
    def __init__(self):
        self.buffer = b""
        self.remaining = 0

    def feed(self, chunk):
        arrived = []
        self.buffer += chunk
        while True:
            if self.remaining:
                if len(self.buffer) < self.remaining:
                    break
                self.buffer = self.buffer[self.remaining:]
                self.remaining = 0
                arrived.append(time.monotonic())
                continue
            end = self.buffer.find(b"\r\n\r\n")
            if end < 0:
                break
            header = self.buffer[:end].decode("latin-1")
            self.buffer = self.buffer[end + 4:]
            length = re.search(r"Content-Length:\s*(\d+)", header)
            if not length:
                continue
            self.remaining = int(length.group(1))
        return arrived


def connect(port, timeout=10.0):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            return socket.create_connection(("127.0.0.1", port), timeout=0.5)
        except OSError:
            time.sleep(0.01)
    return None


#
# Read until the server closes, the process is gone or the deadline passes,
# whichever comes first. A run bounded by --frames closes its sockets when it
# finishes, so the normal end is the end of file.
#
def readUntilClosed(sock, parts, stamps, process, deadline):
    while time.monotonic() < deadline:
        readable, _, _ = select.select([sock], [], [], 0.5)
        if not readable:
            if process.poll() is not None:
                break
            continue
        try:
            chunk = sock.recv(1 << 16)
        except OSError:
            break
        if not chunk:
            break
        stamps.extend(parts.feed(chunk))


def spawn(width, height, fps, frames, port, unpaced, serve, binary):
    command = generatorCommand(binary)
    return subprocess.Popen(command + generatorArguments(width, height, fps,
                                                         frames, port, unpaced,
                                                         serve),
                            cwd=ROOT,
                            stdout=subprocess.PIPE,
                            stderr=subprocess.PIPE,
                            text=True)


def summaryOf(text):
    summary = {}
    for match in re.finditer(r"(\w+)=(\d+)", text):
        summary[match.group(1)] = int(match.group(2))
    return summary


#
# One served run with one viewer. The frames a viewer misses are counted, not
# explained: `first` says how many of them were drawn before it was attached,
# `worst` whether anything was skipped while it was.
#
def servedRun(width, height, fps, frames, port, unpaced, binary):
    started = time.monotonic()
    process = spawn(width, height, fps, frames, port, unpaced, True, binary)

    sock = connect(port)
    if sock is None:
        process.kill()
        raise RuntimeError("could not connect to http://127.0.0.1:%d/" % port)

    sock.sendall(REQUEST)
    parts = Parts()
    stamps = []
    readUntilClosed(sock, parts, stamps, process, started + 30.0 + frames / fps)
    sock.close()

    stderr = process.communicate(timeout=60)[1]
    wall = time.monotonic() - started

    summary = summaryOf(stderr)
    drawn = summary.get("frames", 0)
    emitted = summary.get("emitted", 0)

    gaps = [b - a for a, b in zip(stamps, stamps[1:])]
    return {"canvas": "%dx%d" % (width, height),
            "rate": fps,
            "paced": not unpaced,
            "seconds": round(wall, 3),
            "drawn": drawn,
            "emitted": emitted,
            "errors": summary.get("errors", 0),
            "render_fps": round(drawn / wall, 1) if wall else 0.0,
            "delivered": len(stamps),
            "viewer_fps": round((len(stamps) - 1) / (stamps[-1] - stamps[0]), 1)
                          if len(stamps) > 1 else 0.0,
            "lost": emitted - len(stamps),
            "first_frame_s": round(stamps[0] - started, 3) if stamps else None,
            "worst_gap_ms": round(max(gaps) * 1000.0, 1) if gaps else None,
            "exit": process.returncode,
            "stderr": stderr.strip().splitlines()[-2:]}


def renderRun(width, height, frames, binary):
    started = time.monotonic()
    process = subprocess.run(generatorCommand(binary) +
                             generatorArguments(width, height, 60, frames, 0,
                                                True, False),
                             cwd=ROOT, capture_output=True, text=True)
    wall = time.monotonic() - started
    drawn = summaryOf(process.stderr).get("frames", 0)
    return {"canvas": "%dx%d" % (width, height),
            "frames": drawn,
            "seconds": round(wall, 3),
            "ms_per_frame": round(1000.0 * wall / drawn, 2) if drawn else None,
            "exit": process.returncode}


#
# A viewer that stops reading, the way a stalled network or a throttled
# browser tab does: read for a while, then do not touch the socket for a few
# seconds, then read again and see whether the stream still carries frames.
#
def stallRun(port, binary, pause, frames):
    started = time.monotonic()
    process = spawn(800, 600, 60, frames, port, False, True, binary)

    sock = connect(port)
    if sock is None:
        process.kill()
        raise RuntimeError("could not connect to http://127.0.0.1:%d/" % port)
    sock.sendall(REQUEST)

    parts = Parts()
    before = []
    readUntilClosed(sock, parts, before, process, time.monotonic() + 1.5)
    time.sleep(pause)

    after = []
    readUntilClosed(sock, parts, after, process, time.monotonic() + 3.0)
    quietAt = time.monotonic()
    resumed = []
    readUntilClosed(sock, parts, resumed, process, quietAt + 2.0)

    sock.close()
    stderr = process.communicate(timeout=60)[1]
    return {"paused_s": pause,
            "frames_before": len(before),
            "buffered_after": len(after),
            "after_quiet": len(resumed),
            "resumed": bool(resumed),
            "exit": process.returncode,
            "stderr": stderr.strip().splitlines()[-1:]}


def printServedTable(rows):
    print("%-9s %5s %7s %7s %12s %8s %8s" %
          ("canvas", "rate", "render", "viewer", "delivered", "first", "worst"))
    for row in rows:
        print("%-9s %5d %7.1f %7.1f %12s %8s %8s" %
              (row["canvas"],
               row["rate"],
               row["render_fps"],
               row["viewer_fps"],
               "%d/%d" % (row["delivered"], row["emitted"]),
               "%.3fs" % row["first_frame_s"] if row["first_frame_s"] else "-",
               "%.1fms" % row["worst_gap_ms"] if row["worst_gap_ms"] else "-"))


def main():
    parser = argparse.ArgumentParser(description="Measure the --serve pipeline.")
    parser.add_argument("--mode",
                        choices=["stream", "unpaced", "render", "stall"],
                        default="stream")
    parser.add_argument("--binary", default=None,
                        help="generator to measure, default "
                             "$MULLE_UIVIDEOGENERATOR, the PATH or the newest "
                             "product in the mulle-sde cache")
    parser.add_argument("--seconds", type=float, default=10.0,
                        help="length of a stream row, default 10")
    parser.add_argument("--frames", type=int, default=0,
                        help="frame limit for unpaced and stall, default "
                             "1200 and 900 (15 s at 60 fps, so a stalled "
                             "viewer has time to show up as one)")
    parser.add_argument("--port", type=int, default=18088,
                        help="first port to serve on, default 18088")
    parser.add_argument("--pause", type=float, default=3.0,
                        help="seconds the stall viewer stops reading, default 3")
    parser.add_argument("--json", default=None,
                        help="write the measurements to this file")
    arguments = parser.parse_args()

    if arguments.mode == "stream":
        rows = []
        for width, height, fps in ROWS:
            frames = max(1, round(arguments.seconds * fps))
            row = servedRun(width, height, fps, frames, arguments.port, False,
                            arguments.binary)
            arguments.port += 1
            rows.append(row)
            print(json.dumps(row), flush=True)
        print()
        printServedTable(rows)
    elif arguments.mode == "unpaced":
        frames = arguments.frames or 1200
        row = servedRun(800, 600, 60, frames, arguments.port, True,
                        arguments.binary)
        rows = [row]
        print(json.dumps(row, indent=2))
        print()
        print("viewer %.1f fps (%.2f ms per 800x600 JPEG), %d of %d frames "
              "reached it" % (row["viewer_fps"],
                              1000.0 / row["viewer_fps"] if row["viewer_fps"] else 0.0,
                              row["delivered"],
                              row["emitted"]))
    elif arguments.mode == "render":
        rows = [renderRun(width, height, arguments.frames or 600, arguments.binary)
                for width, height in RENDER_SIZES]
        print(json.dumps(rows, indent=2))
        print()
        print("%-9s %7s %8s %14s" % ("canvas", "frames", "seconds", "ms/frame"))
        for row in rows:
            print("%-9s %7d %8.3f %14s" %
                  (row["canvas"], row["frames"], row["seconds"],
                   row["ms_per_frame"]))
    else:
        row = stallRun(arguments.port, arguments.binary, arguments.pause,
                       arguments.frames or 900)
        rows = [row]
        print(json.dumps(row, indent=2))
        print()
        if row["resumed"]:
            print("the stream resumed after a %.1f s pause" % row["paused_s"])
        else:
            print("the stream did not resume: %d frames were buffered, then "
                  "nothing for the rest of the run" % row["buffered_after"])

    if arguments.json:
        with open(arguments.json, "w") as handle:
            json.dump(rows, handle, indent=2)

    return 0 if all(row.get("exit") == 0 for row in rows) else 1


if __name__ == "__main__":
    sys.exit(main())
