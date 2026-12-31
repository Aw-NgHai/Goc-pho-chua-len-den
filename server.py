# -*- coding: utf-8 -*-
"""Góc Phố Chưa Lên Đèn - bản chạy trên máy.
Chạy:  python server.py   rồi mở http://localhost:5050
Dữ liệu lưu thành file ngay trong thư mục này:
  data/workshop.json  món, nguyên liệu, mô tả bạn thêm hoặc sửa (tab Xưởng)
  data/save.json      tiến trình chơi
  images/             ảnh, chia thư mục theo loại (xem images/HUONG_DAN.txt)
"""
import hashlib, io, json, os, re, shutil, sys, tempfile, threading, time, urllib.request, webbrowser, zipfile
from urllib.parse import quote
from flask import Flask, request, jsonify, send_from_directory, abort

BASE = os.path.dirname(os.path.abspath(__file__))
WEB, DATA, IMG, CONTENT = (os.path.join(BASE, d) for d in ('web', 'data', 'images', 'content'))
CIMG = os.path.join(CONTENT, 'images')          # ảnh đi kèm nội dung do tác giả gửi (nhận qua nút Cập nhật)
EXTS = ('.webp', '.png', '.jpg', '.jpeg', '.gif')
# thư mục con -> tiền tố slot trong game
FOLDERS = {'mon_an': 'recipe', 'nguyen_lieu': 'item', 'khach': 'guest', 'dia_diem': 'room', 'canh_nen': 'scene', 'su_kien': 'event', 'ky_niem': 'memory', 'nang_cap': 'upgrade'}
SAFE = re.compile(r'^[A-Za-z0-9_-]{1,80}$')
for d in [DATA, IMG] + [os.path.join(IMG, f) for f in FOLDERS]:
    os.makedirs(d, exist_ok=True)
app = Flask(__name__, static_folder=None)
# mỗi thư mục ảnh có file HUONG_DAN.txt (nằm sẵn trong docs/guides), chép sang lần chạy đầu
for _f in FOLDERS:
    _src, _dst = os.path.join(BASE, 'docs', 'guides', _f + '.txt'), os.path.join(IMG, _f, 'HUONG_DAN.txt')
    if os.path.isfile(_src) and not os.path.exists(_dst):
        shutil.copyfile(_src, _dst)


def read_json(name):
    p = os.path.join(DATA, name)
    if not os.path.exists(p):
        return None
    try:
        with open(p, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return None


def write_json(name, obj):
    # ghi ra file tạm rồi đổi tên, để mất điện giữa chừng cũng không hỏng file
    fd, tmp = tempfile.mkstemp(dir=DATA, suffix='.tmp')
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
    os.replace(tmp, os.path.join(DATA, name))


SEASON_IDS = ('xuan', 'ha', 'thu', 'dong')


def clean_dir(name):
    """Tên thư mục con lấy từ tên hiển thị (tên khách, tên sự kiện): bỏ ký tự Windows không cho dùng."""
    t = re.sub(r'[\\/:*?"<>|#%\x00-\x1f]', ' ', str(name or ''))
    return re.sub(r'\s+', ' ', t).strip().strip('. ')[:60]


def existing_dir(folder, head):
    """Ảnh cùng mã đã nằm trong thư mục con nào thì ảnh mới vào đó, để không bị tách đôi khi đổi tên."""
    for rel, name, full in walk_images(IMG, folder):
        if '/' in rel and os.path.splitext(name)[0].split('__')[0] == head:
            return rel.split('/')[0]
    return ''


def sub_for(folder, stem, hint=''):
    """Thư mục con để cất ảnh cho gọn: cảnh nền theo mùa; khách, ảnh nền sự kiện, ảnh kỷ niệm theo tên hiển thị (hint).
    Chỉ để xếp cho gọn: mã ảnh vẫn lấy từ tên file, nằm ở thư mục con nào cũng được nhận."""
    if folder == 'canh_nen':
        se = stem.split('_')[0]
        return se if se in SEASON_IDS else ''
    if folder in ('khach', 'su_kien', 'ky_niem'):
        head = stem.split('__')[0]
        return existing_dir(folder, head) or clean_dir(hint) or (head if SAFE.match(head) else '')
    return ''


def walk_images(root, folder):
    """Duyệt mọi file ảnh trong images/<folder>/ (kể cả thư mục con): (đường dẫn tương đối, tên file, đường dẫn đầy đủ)."""
    top = os.path.join(root, folder)
    for dp, dn, fn in os.walk(top):
        dn.sort()
        for name in sorted(fn):
            stem, ext = os.path.splitext(name)
            if ext.lower() in EXTS and SAFE.match(stem):
                full = os.path.join(dp, name)
                yield os.path.relpath(full, top).replace(os.sep, '/'), name, full


def slot_to_path(slot):
    """'recipe:xoi' -> ('mon_an', 'xoi'); 'pond' -> ('dia_diem', 'ao_cau'); sai định dạng -> None"""
    if slot == 'pond':
        return 'dia_diem', 'ao_cau'
    if ':' not in slot:
        return None
    prefix, stem = slot.split(':', 1)
    for folder, p in FOLDERS.items():
        if p == prefix and SAFE.match(stem):
            return folder, stem
    return None


def stem_to_slot(folder, stem):
    if folder == 'dia_diem' and stem == 'ao_cau':
        return 'pond'
    return FOLDERS[folder] + ':' + stem


@app.get('/api/workshop')
def get_workshop():
    return jsonify(app='goc-pho-chua-len-den', data=read_json('workshop.json'))


@app.put('/api/workshop')
def put_workshop():
    o = request.get_json(silent=True)
    if not isinstance(o, dict):
        abort(400)
    write_json('workshop.json', o)
    return jsonify(ok=True)


@app.get('/api/save')
def get_save():
    return jsonify(data=read_json('save.json'))


@app.put('/api/save')
def put_save():
    o = request.get_json(silent=True)
    if not isinstance(o, dict):
        abort(400)
    write_json('save.json', o)
    return jsonify(ok=True)


@app.get('/api/images')
def list_images():
    """Quét các thư mục con của images/. Tên file (không có đuôi) chính là mã của món, nguyên liệu, khách..."""
    slots = {}
    for root in (CIMG, IMG):                 # ảnh của người chơi đè lên ảnh đi kèm nội dung
        for folder in FOLDERS:
            if not os.path.isdir(os.path.join(root, folder)):
                continue
            for rel, name, full in walk_images(root, folder):
                slots[stem_to_slot(folder, os.path.splitext(name)[0])] = 'images/%s/%s?v=%d' % (folder, quote(rel), int(os.path.getmtime(full)))
    return jsonify(slots=slots)


def remove_existing(folder, stem):
    for rel, name, full in list(walk_images(IMG, folder)):    # ở thư mục con nào cũng xóa
        if os.path.splitext(name)[0] == stem:
            os.remove(full)


@app.post('/api/image')
def post_image():
    loc = slot_to_path(request.args.get('slot', ''))
    body = request.get_data()
    if not loc or not body or len(body) > 25 * 1024 * 1024:
        abort(400)
    folder, stem = loc
    ext = {'image/png': '.png', 'image/jpeg': '.jpg', 'image/gif': '.gif'}.get((request.content_type or '').split(';')[0].strip(), '.webp')
    remove_existing(folder, stem)           # mỗi mã chỉ giữ một ảnh
    sub = sub_for(folder, stem, request.args.get('dir', ''))
    os.makedirs(os.path.join(IMG, folder, sub), exist_ok=True)
    path = os.path.join(IMG, folder, sub, stem + ext)
    with open(path, 'wb') as f:
        f.write(body)
    return jsonify(url='images/%s/%s%s%s?v=%d' % (folder, quote(sub) + '/' if sub else '', stem, ext, int(os.path.getmtime(path))))


@app.post('/api/images/tidy')
def tidy_images():
    """Xếp ảnh cho gọn. Nhận từ game: dirs (thư mục mới theo mã), prev (tên thư mục cũ có thể đã tạo), files (khách: tên file mới theo mã).
    (1) đổi tên hoặc gộp thư mục cũ vào thư mục mới; (2) đổi tên file ảnh khách từ mã sang tên không dấu;
    (3) chuyển ảnh đang nằm thẳng trong images/<thư mục>/ vào thư mục con. Ảnh đã ở thư mục con do người dùng tự xếp thì giữ nguyên; trùng tên thì bỏ qua."""
    body = request.get_json(silent=True) or {}
    dirs, prev, files = body.get('dirs') or {}, body.get('prev') or {}, body.get('files') or {}
    moved = skipped = renamed = 0
    for folder in ('khach', 'su_kien', 'ky_niem'):
        mp = dirs.get(folder) if isinstance(dirs.get(folder), dict) else {}
        pv = prev.get(folder) if isinstance(prev.get(folder), dict) else {}
        for _id, new in mp.items():
            new = clean_dir(new)
            if not new or not SAFE.match(str(_id)):
                continue
            new_p = os.path.join(IMG, folder, new)
            for cand in dict.fromkeys([str(_id)] + [clean_dir(c) for c in (pv.get(_id) or [])]):
                if not cand or cand == new:
                    continue
                old_p = os.path.join(IMG, folder, cand)
                if not os.path.isdir(old_p):
                    continue
                if not os.path.exists(new_p):
                    os.rename(old_p, new_p); renamed += 1
                else:   # đã có thư mục tên mới: gộp ảnh sang (không đè), thư mục cũ trống thì bỏ
                    for fn in os.listdir(old_p):
                        if not os.path.exists(os.path.join(new_p, fn)):
                            shutil.move(os.path.join(old_p, fn), os.path.join(new_p, fn))
                    try: os.rmdir(old_p); renamed += 1
                    except OSError: pass
    # (2) file ảnh khách: khach_la.png -> lao_phat_gia.png
    for _id, f in files.items():
        if not (SAFE.match(str(_id)) and SAFE.match(str(f))) or _id == f:
            continue
        for root in (IMG, CIMG):     # cả ảnh trong content/ (bản đi kèm) để lần xuất nội dung sau không còn file tên cũ
            for rel, name, full in list(walk_images(root, 'khach')):
                stem, ext = os.path.splitext(name)
                if stem.split('__')[0] != _id:
                    continue
                dst = os.path.join(os.path.dirname(full), f + stem[len(_id):] + ext)
                if os.path.exists(dst):
                    skipped += 1; continue
                os.rename(full, dst)
                if root == IMG: moved += 1
    # (3) ảnh nằm thẳng trong thư mục chung
    for folder in FOLDERS:
        mp = dirs.get(folder) if isinstance(dirs.get(folder), dict) else {}
        hints = {str(k): v for k, v in mp.items()}
        if folder == 'khach':
            for _id, f in files.items():
                if _id in mp:
                    hints[str(f)] = mp[_id]
        for rel, name, full in list(walk_images(IMG, folder)):
            if '/' in rel:
                continue
            stem = os.path.splitext(name)[0]
            sub = sub_for(folder, stem, hints.get(stem.split('__')[0], ''))
            if not sub:
                continue
            dst_dir = os.path.join(IMG, folder, sub); dst = os.path.join(dst_dir, name)
            if os.path.exists(dst):
                skipped += 1; continue
            os.makedirs(dst_dir, exist_ok=True)
            shutil.move(full, dst); moved += 1
    return jsonify(ok=True, moved=moved, skipped=skipped, renamed=renamed)


@app.delete('/api/image')
def delete_image():
    loc = slot_to_path(request.args.get('slot', ''))
    if not loc:
        abort(400)
    remove_existing(*loc)
    return jsonify(ok=True)


@app.get('/images/<path:name>')
def images(name):
    if os.path.isfile(os.path.join(IMG, name)):
        return send_from_directory(IMG, name)
    return send_from_directory(CIMG, name)


# ================= NỘI DUNG VÀ CẬP NHẬT =================
def read_path_json(path, default=None):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def local_info():
    return read_path_json(os.path.join(BASE, 'VERSION.json'), {}) or {}


def update_cfg():
    c = read_path_json(os.path.join(BASE, 'update.json'), {}) or {}
    repo, branch = (c.get('repo') or '').strip(), (c.get('branch') or 'main').strip()
    return {
        'repo': repo, 'branch': branch,
        'version_url': c.get('version_url') or ('https://raw.githubusercontent.com/%s/%s/VERSION.json' % (repo, branch) if repo else ''),
        'zip_url': c.get('zip_url') or ('https://codeload.github.com/%s/zip/refs/heads/%s' % (repo, branch) if repo else ''),
    }


def vkey(v):
    return tuple(int(x) for x in re.findall(r'\d+', str(v or '')))


def fetch(url, limit=80 * 1024 * 1024):
    req = urllib.request.Request(url, headers={'User-Agent': 'GocPhoChuaLenDen-updater'})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = r.read(limit + 1)
    if len(data) > limit:
        raise ValueError('File tải về quá lớn.')
    return data


@app.get('/api/content')
def get_content():
    return jsonify(data=read_path_json(os.path.join(CONTENT, 'workshop.json')), info=local_info())


@app.post('/api/content/export')
def export_content():
    """Tác giả: gom dữ liệu Xưởng và ảnh thành thư mục content/ để đưa lên GitHub."""
    d = read_json('workshop.json')
    if not isinstance(d, dict):
        return jsonify(ok=False, error='Chưa có dữ liệu Xưởng nào để xuất.'), 400
    notes = str((request.get_json(silent=True) or {}).get('notes') or '').strip()[:300]
    os.makedirs(CONTENT, exist_ok=True)
    d = dict(d); d['images'] = {}               # ảnh đi theo thư mục, không đi theo file json
    with open(os.path.join(CONTENT, 'workshop.json'), 'w', encoding='utf-8') as f:
        json.dump(d, f, ensure_ascii=False, indent=1)
    n = 0
    for folder in FOLDERS:
        for rel, name, full in walk_images(IMG, folder):
            dst = os.path.join(CIMG, folder, rel)
            for r2, n2, f2 in list(walk_images(CIMG, folder)):          # bản cũ cùng mã nằm ở chỗ khác (chưa xếp thư mục) thì bỏ để khỏi trùng
                if os.path.splitext(n2)[0] == os.path.splitext(name)[0] and r2 != rel:
                    os.remove(f2)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copyfile(full, dst); n += 1
    info = local_info(); today = time.strftime('%Y.%m.%d')
    m = re.match(r'^(\d{4}\.\d{2}\.\d{2})-(\d+)$', str(info.get('version', '')))
    base = max(m.group(1), today) if m else today          # không bao giờ lùi số phiên bản, kể cả khi đồng hồ máy lệch
    ver = '%s-%d' % (base, (int(m.group(2)) + 1) if m and m.group(1) >= today else 1)
    with open(os.path.join(BASE, 'VERSION.json'), 'w', encoding='utf-8') as f:
        json.dump({'version': ver, 'notes': notes or info.get('notes', '')}, f, ensure_ascii=False, indent=1)
    return jsonify(ok=True, version=ver, images=n,
                   counts={k: len(d.get(k) or []) for k in ('recipes', 'items', 'guests', 'story', 'weather')},
                   git=os.path.isdir(os.path.join(BASE, '.git')))


@app.get('/api/update/check')
def update_check():
    cfg, loc = update_cfg(), local_info()
    out = {'local': loc.get('version', ''), 'repo': cfg['repo'], 'git': os.path.isdir(os.path.join(BASE, '.git'))}
    if not cfg['version_url']:
        return jsonify(error='Chưa cài địa chỉ GitHub trong file update.json.', **out)
    try:
        rem = json.loads(fetch(cfg['version_url'], 200000).decode('utf-8'))
    except Exception as e:
        return jsonify(error='Không hỏi được GitHub: %s' % e, **out)
    out.update(remote=rem.get('version', ''), notes=rem.get('notes', ''), newer=vkey(rem.get('version')) > vkey(loc.get('version')))
    return jsonify(**out)


def find_root(folder):
    for dp, dn, fn in os.walk(folder):
        if 'server.py' in fn and os.path.isfile(os.path.join(dp, 'web', 'index.html')):
            return dp
    return None


def sha(path):
    with open(path, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


@app.post('/api/update/apply')
def update_apply():
    cfg, loc = update_cfg(), local_info()
    if os.path.isdir(os.path.join(BASE, '.git')):
        return jsonify(ok=False, error='Thư mục này là bản git của tác giả, hãy dùng git pull để lấy code.'), 400
    if not cfg['zip_url']:
        return jsonify(ok=False, error='Chưa cài địa chỉ GitHub trong file update.json.'), 400
    tmp = tempfile.mkdtemp(prefix='gpcld_upd_')
    try:
        try:
            raw = fetch(cfg['zip_url'])
            zipfile.ZipFile(io.BytesIO(raw)).extractall(tmp)
        except Exception as e:
            return jsonify(ok=False, error='Không tải được bản mới: %s' % e), 502
        root = find_root(tmp)
        if not root:
            return jsonify(ok=False, error='Bản tải về không đúng cấu trúc của game, chưa thay gì cả.'), 400
        new_info = read_path_json(os.path.join(root, 'VERSION.json'), {}) or {}
        # 1) sao lưu code hiện tại (không gồm data/ và images/)
        bdir = os.path.join(DATA, 'backup'); os.makedirs(bdir, exist_ok=True)
        bname = os.path.join(bdir, 'code_%s_%s' % (loc.get('version', 'cu') or 'cu', time.strftime('%Y%m%d_%H%M%S')))
        stage = tempfile.mkdtemp(prefix='gpcld_bak_')
        for it in ('web', 'content', 'docs', 'server.py', 'VERSION.json', 'start.bat', 'start.command', 'README.txt'):
            p = os.path.join(BASE, it)
            if os.path.isdir(p): shutil.copytree(p, os.path.join(stage, it))
            elif os.path.isfile(p): shutil.copy2(p, os.path.join(stage, it))
        shutil.make_archive(bname, 'zip', stage); shutil.rmtree(stage, ignore_errors=True)
        olds = sorted(f for f in os.listdir(bdir) if f.startswith('code_'))
        for f in olds[:-5]:
            os.remove(os.path.join(bdir, f))
        # 2) thay web, content, docs; giữ nguyên data/ images/ update.json
        server_changed = sha(os.path.join(root, 'server.py')) != sha(os.path.join(BASE, 'server.py'))
        for it in ('web', 'content', 'docs'):
            src, dst = os.path.join(root, it), os.path.join(BASE, it)
            if os.path.isdir(src):
                if os.path.isdir(dst): shutil.rmtree(dst)
                shutil.copytree(src, dst)
        for it in ('server.py', 'VERSION.json', 'start.bat', 'start.command', 'README.txt'):
            src = os.path.join(root, it)
            if os.path.isfile(src):
                t = os.path.join(BASE, it + '.new'); shutil.copyfile(src, t); os.replace(t, os.path.join(BASE, it))
        return jsonify(ok=True, version=new_info.get('version', ''), restart=server_changed, backup=os.path.basename(bname) + '.zip')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


@app.get('/')
def index():
    return send_from_directory(WEB, 'index.html')


@app.get('/<path:name>')
def web(name):
    return send_from_directory(WEB, name)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5050
    print(f'Đang mở trình duyệt tại http://localhost:{port} (đừng đóng cửa sổ này khi đang chơi)')
    threading.Timer(1.0, lambda: webbrowser.open(f'http://localhost:{port}')).start()
    app.run(host='127.0.0.1', port=port)
