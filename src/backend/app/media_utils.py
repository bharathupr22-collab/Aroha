"""Shared media tooling helpers (FFmpeg resolution on Windows/Linux)."""
from __future__ import annotations

import os
import shutil
from functools import lru_cache
from typing import Optional


@lru_cache(maxsize=1)
def get_ffmpeg_exe() -> Optional[str]:
    """Return a working ffmpeg executable path from PATH or imageio-ffmpeg."""
    exe = shutil.which("ffmpeg")
    if not exe:
        try:
            import imageio_ffmpeg

            exe = imageio_ffmpeg.get_ffmpeg_exe()
        except Exception:
            exe = None

    if exe and os.path.isfile(exe):
        bin_dir = os.path.dirname(exe)
        current_path = os.environ.get("PATH", "")
        if bin_dir and bin_dir not in current_path:
            os.environ["PATH"] = f"{bin_dir}{os.pathsep}{current_path}" if current_path else bin_dir
        return exe
    return None
