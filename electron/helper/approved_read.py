"""Tongyu one-shot approved text reader. No directory scans, writes, or shell execution."""
import json
import os
import stat
import sys
from pathlib import Path

MAX_BYTES = 65536
ALLOWED_SUFFIXES = {'.txt', '.md', '.csv', '.json', '.log', '.py', '.yaml', '.yml', '.xml', '.ini', '.toml'}

def fail(message):
    print(json.dumps({'ok': False, 'error': message}, ensure_ascii=False), flush=True)

def plain_path(value):
    path = Path(os.path.abspath(value))
    if os.name == 'nt' and (path.anchor.startswith('\\\\') or not path.drive or ':' in str(path)[2:]):
        raise ValueError('仅支持本地磁盘普通文件。')
    for part in (path, *path.parents):
        info = part.lstat()
        if stat.S_ISLNK(info.st_mode) or getattr(info, 'st_file_attributes', 0) & 0x400:
            raise ValueError('拒绝符号链接、目录联接和重解析点。')
    return path

def read(value):
    path = plain_path(value)
    info = path.stat()
    if not stat.S_ISREG(info.st_mode) or path.suffix.lower() not in ALLOWED_SUFFIXES:
        raise ValueError('只允许普通 UTF-8 文本文件。')
    if info.st_size > MAX_BYTES or len(path.name) > 512 or path.name.endswith((' ', '.')) or ':' in path.name or '\\' in path.name:
        raise ValueError('文件名或文件大小不符合安全限制。')
    flags = os.O_RDONLY | getattr(os, 'O_BINARY', 0) | getattr(os, 'O_NOFOLLOW', 0)
    fd = os.open(path, flags)
    try:
        with os.fdopen(fd, 'rb') as stream:
            current = os.fstat(stream.fileno())
            if not stat.S_ISREG(current.st_mode) or current.st_size > MAX_BYTES:
                raise ValueError('拒绝非普通文件或超限文件。')
            data = stream.read(MAX_BYTES + 1)
    except UnicodeError as exc:
        raise ValueError('文件不是 UTF-8 文本。') from exc
    if len(data) > MAX_BYTES:
        raise ValueError('文件超过 64 KiB 联调上限。')
    return data.decode('utf-8-sig')

def main():
    try:
        request = json.loads(sys.stdin.readline())
        if set(request) != {'path'} or not isinstance(request['path'], str):
            raise ValueError('无效的 helper 请求。')
        print(json.dumps({'ok': True, 'content': read(request['path'])}, ensure_ascii=False), flush=True)
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        fail(str(exc))

if __name__ == '__main__':
    main()
