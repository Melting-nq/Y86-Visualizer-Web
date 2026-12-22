"""Browser bridge. Same CPU + recorder as desktop; yield between instruction batches."""
import io
import json
import re
import sys
import time
from collector import Recorder, RecordingStop, LIMIT, listing
from cpu import Y86Simulator, AOK

def validate(program):
    if not isinstance(program, str) or len(program.encode("utf-8")) > 128 * 1024:
        raise ValueError("请选择 128 KiB 以内的 UTF-8 .yo 文件。")
    found = False
    for line_number, line in enumerate(program.splitlines(), 1):
        code = line.partition("|")[0].strip()
        if not code or code.startswith("#"):
            continue
        address, separator, data = code.partition(":")
        if not separator or not data.strip():
            continue
        if not re.fullmatch(r"(?:0[xX])?[0-9a-fA-F]{1,16}", address.strip()):
            raise ValueError(f"第 {line_number} 行的装载地址无效。")
        try:
            bytes.fromhex(data)
        except ValueError:
            raise ValueError(f"第 {line_number} 行的机器码不是完整的十六进制字节。") from None
        found = True
    if not found:
        raise ValueError("找不到机器码。请打开包含地址和机器码的 .yo 文件。")

class Session:
    def __init__(self, program, deadline_seconds=3):
        validate(program)
        self.program = program
        self.cpu = Y86Simulator()
        self.cpu.load_program(io.StringIO(program))
        self.rec = Recorder(self.cpu, LIMIT, None, time.monotonic() + deadline_seconds)
        self.initial = self.rec.snapshot()
        self.stop = None
        self.done = False

    def advance(self, batch=8, cancelled=False):
        if self.done:
            return True
        if cancelled:
            self.stop = "cancelled"
            self.done = True
            return True
        cpu = self.cpu
        previous = sys.gettrace()
        try:
            sys.settrace(self.rec.trace_calls)
            # Keep the exact stage order and halt boundaries of cpu.run().
            for _ in range(batch):
                if cpu.STAT != AOK:
                    self.done = True
                    break
                cpu.fetch()
                if cpu.STAT != AOK:
                    self.done = True
                    break
                cpu.decode()
                cpu.execute()
                cpu.memory_stage()
                cpu.write_back()
                if cpu.STAT != AOK:
                    self.done = True
                    break
                cpu.update_pc()
        except RecordingStop as exc:
            self.stop = str(exc)
            self.done = True
        finally:
            sys.settrace(previous)
        return self.done

    def result(self):
        return json.dumps({"initial": self.initial, "frames": self.rec.frames,
            "memory": self.rec.memory, "listing": listing(self.program),
            "limited": self.stop == "limit", "limit": LIMIT, "stop": self.stop},
            ensure_ascii=False, separators=(",", ":"))
