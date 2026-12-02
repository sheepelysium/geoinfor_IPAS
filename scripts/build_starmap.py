"""產生名詞星圖前端資料 site/data/starmap.js。

來源:
- data/starmap/terms.json  名詞(原始 797 個),q 為出處參照 [級別 j|m, 梯次, 科目, 題號, 題組?]
- data/starmap/notes.json  AI 整理的解題思路(terms)與兩詞怎麼一起考(pairs)
- data/starmap/extra/*.json 新梯次補充的名詞 {"terms": [...], "notes": {"terms": {...}, "pairs": {...}}},
  欄位同 terms.json(q 可為空, 出處由 tags 補);rel 會自動補上反向關聯,舊名詞的關聯星圖也看得到新名詞
- data/starmap/tags/*.json 新梯次題目的名詞標註 {題目id: [名詞id, ...]},併入各名詞的 q

題目原文與詳解不放進來,前端直接用 window.QUESTION_BANK(已含修正過的詳解與圖)。
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "starmap"
OUT = ROOT / "site" / "data" / "starmap.js"

QID_RE = re.compile(r"^(junior|middle)_(\d+-\d+)_s(\d)_q(\d+)$")


def ref_to_qid(ref: list) -> str:
    """星圖出處參照 → 題庫題目 id。"""
    lv = "junior" if ref[0] == "j" else "middle"
    if ref[1] == "學習指引":
        return f"guide_{lv}_s{ref[2]}_c{ref[4]}_q{int(ref[3]):02d}"
    return f"{lv}_{ref[1]}_s{ref[2]}_q{int(ref[3]):02d}"


def qid_to_ref(qid: str) -> list:
    m = QID_RE.match(qid)
    if not m:
        raise ValueError(f"無法解析題目 id: {qid}")
    lv, batch, subj, num = m.groups()
    return ["j" if lv == "junior" else "m", batch, int(subj), int(num)]


def bank_ids() -> set[str]:
    ids: set[str] = set()
    for lvl in ["junior", "middle"]:
        for name in [f"questions-{lvl}.json", f"guide-{lvl}.json"]:
            ids.update(q["id"] for q in json.loads((ROOT / "data" / name).read_text(encoding="utf-8")))
    return ids


def main() -> None:
    terms = json.loads((SRC / "terms.json").read_text(encoding="utf-8"))
    notes = json.loads((SRC / "notes.json").read_text(encoding="utf-8"))
    by_id = {t["id"]: t for t in terms}

    extra_n = 0
    for f in sorted((SRC / "extra").glob("*.json")):
        extra = json.loads(f.read_text(encoding="utf-8"))
        for t in extra["terms"]:
            if t["id"] in by_id:
                raise ValueError(f"{f.name}: 名詞 id 重複 {t['id']}")
            t.setdefault("q", [])
            terms.append(t)
            by_id[t["id"]] = t
            extra_n += 1
        notes["terms"].update(extra.get("notes", {}).get("terms", {}))
        notes["pairs"].update(extra.get("notes", {}).get("pairs", {}))
        print(f"讀入 {f.name}: 新名詞 {len(extra['terms'])} 個")
    # 補反向關聯:新名詞的 rel 指向舊名詞時, 舊名詞也連回來
    for t in terms:
        for rid in t["rel"]:
            r = by_id.get(rid)
            if r is None:
                print(f"WARN {t['id']} 的關聯詞 {rid} 不存在")
            elif t["id"] not in r["rel"]:
                r["rel"].append(t["id"])

    added = 0
    for f in sorted((SRC / "tags").glob("*.json")):
        tags = json.loads(f.read_text(encoding="utf-8"))
        for qid, tids in tags.items():
            ref = qid_to_ref(qid)
            for tid in tids:
                t = by_id.get(tid)
                if t is None:
                    print(f"WARN {f.name} {qid}: 名詞 {tid} 不存在")
                    continue
                if ref not in t["q"]:
                    t["q"].append(ref)
                    added += 1
        print(f"讀入 {f.name}: {len(tags)} 題")

    ids = bank_ids()
    missing = sorted({ref_to_qid(r) for t in terms for r in t["q"]} - ids)
    if missing:
        print(f"WARN 題庫找不到 {len(missing)} 題:", ", ".join(missing[:10]))

    covered = len({ref_to_qid(r) for t in terms for r in t["q"]})
    payload = json.dumps({"terms": terms}, ensure_ascii=False, separators=(",", ":"))
    note_payload = json.dumps(notes, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text(
        "// 由 scripts/build_starmap.py 產生,勿手改\n"
        f"window.IPAS={payload};\nwindow.IPAS_NOTES={note_payload};\n",
        encoding="utf-8",
    )
    print(f"名詞 {len(terms)} 個(含補充 {extra_n} 個), 新增出處 {added} 筆, 涵蓋 {covered} 題 → {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
