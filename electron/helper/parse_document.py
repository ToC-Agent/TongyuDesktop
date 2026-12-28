"""Tongyu one-shot document parser. It only reads an explicitly approved file."""
import json
import os
import stat
import sys
from pathlib import Path

MAX_BYTES = 20 * 1024 * 1024
ALLOWED_SUFFIXES = {'.docx', '.xlsx', '.pdf'}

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
    info = path.stat()
    if not stat.S_ISREG(info.st_mode) or path.suffix.lower() not in ALLOWED_SUFFIXES:
        raise ValueError('只允许 DOCX、XLSX 或 PDF 普通文件。')
    if info.st_size > MAX_BYTES or len(path.name) > 512 or path.name.endswith((' ', '.')) or ':' in path.name or '\\' in path.name:
        raise ValueError('文件名或文件大小不符合安全限制。')
    return path

def parse_docx(path):
    from docx import Document
    document = Document(path)
    sections = []
    for paragraph in document.paragraphs:
        text = paragraph.text.strip()
        if text:
            sections.append(text)
    for index, table in enumerate(document.tables[:100], start=1):
        sections.append(f'[表格 {index}]')
        for row in table.rows[:500]:
            sections.append('\t'.join(cell.text.replace('\n', ' ').strip() for cell in row.cells[:50]))
    return {'kind': 'docx', 'content': '\n'.join(sections)}

def parse_xlsx(path):
    from openpyxl import load_workbook
    workbook = load_workbook(path, read_only=True, data_only=True)
    sections = []
    cell_count = 0
    try:
        for sheet in workbook.worksheets[:20]:
            sections.append(f'[工作表] {sheet.title}')
            for row in sheet.iter_rows(min_row=1, max_row=500, min_col=1, max_col=50, values_only=True):
                values = []
                for value in row:
                    cell_count += 1
                    if cell_count > 200000:
                        raise ValueError('XLSX 单元格数量超过 200000。')
                    values.append('' if value is None else str(value).replace('\n', ' '))
                if any(values):
                    sections.append('\t'.join(values))
    finally:
        workbook.close()
    return {'kind': 'xlsx', 'content': '\n'.join(sections)}

def parse_pdf(path):
    from pypdf import PdfReader
    reader = PdfReader(str(path), strict=False)
    if len(reader.pages) > 200:
        raise ValueError('PDF 页数超过 200。')
    sections = []
    for index, page in enumerate(reader.pages, start=1):
        text = (page.extract_text() or '').strip()
        if text:
            sections.append(f'[第 {index} 页]\n{text}')
    return {'kind': 'pdf', 'content': '\n\n'.join(sections)}

def parse(value):
    path = plain_path(value)
    suffix = path.suffix.lower()
    if suffix == '.docx':
        return parse_docx(path)
    if suffix == '.xlsx':
        return parse_xlsx(path)
    if suffix == '.pdf':
        return parse_pdf(path)
    raise ValueError('不支持的文档格式。')

def main():
    try:
        request = json.loads(sys.stdin.readline())
        if set(request) != {'path'} or not isinstance(request['path'], str):
            raise ValueError('无效的 parser 请求。')
        result = parse(request['path'])
        print(json.dumps({'ok': True, **result}, ensure_ascii=False), flush=True)
    except (OSError, ValueError, json.JSONDecodeError, ImportError) as exc:
        fail(str(exc))

if __name__ == '__main__':
    main()
