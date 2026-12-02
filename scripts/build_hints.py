"""產生題型標籤與破題提示 site/data/hints.js。

- 題型:全部題目先用規則判斷;data/hints/*.json 有 AI 判斷的題型時以 AI 為準
- 破題提示:data/hints/*.json {題目id: {"t": 題型, "look": 先看哪裡, "think": 用什麼觀念判斷,
  "cut": 可先刪的選項原始代號, "cutWhy": 為什麼可以刪,
  "solve": [{"h": 區塊標題, "t"?: 文字, "items"?: [條列]}]}}
  solve 是答完後詳解最上方的「破題」:從題目根本切入、依題型刪選項, 前端把原本的解題思路改當「觀念補充」
  選項在網站上會洗牌,所以 cut 存的是題庫原始代號(A–D),前端依代號找到洗牌後的位置;文字內不得用字母指稱選項

輸出 window.QUIZ_HINTS = {題目id: {"t": 題型, "look"?, "think"?, "cut"?, "cutWhy"?}}
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "data" / "hints.js"
TYPES = ["code", "calc", "order", "combo", "match", "reason", "neg", "best", "concept"]

CODE = re.compile(r"程式碼|程式片段|下列程式|以下程式|如下程式|執行結果|輸出結果|Python|pandas|scikit|sklearn|PyTorch|TensorFlow|Keras|SQL語法|函式")
CODE_OPT = re.compile(r"[A-Za-z_]\w*\([^)]*\)|\.\w+\(|==|\bimport\b|df\[|np\.|pd\.")
CALC_STEM = re.compile(r"計算|為多少|約為多少|是多少|多少|求得|算出")
NUM_OPT = re.compile(r"^[\s約為新臺幣元萬億千百個筆次秒分小時天年%％.,，\d\-+×x/／:：≈=<>≤≥()（）]*\d[\s約為新臺幣元萬億千百個筆次秒分小時天年%％.,，\d\-+×x/／:：≈=<>≤≥()（）]*$")
COMBO_OPT = re.compile(r"^(僅|只有)?\s*([甲乙丙丁戊己]|[①②③④⑤⑥]|\(\d\)|（\d）|\d)([、,，與和及\s]*([甲乙丙丁戊己]|[①②③④⑤⑥]|\(\d\)|（\d）|\d))*\s*$")
MATCH_OPT = re.compile(r"(\(\d\)|（\d）|[①②③④]|[甲乙丙丁]\s*[：:])")
REASON_PREFIX = re.compile(r"^(.{1,14}?)[：:，,；;]")
REASON_START = re.compile(r"^(會|不會|是|否|可以|不可以|不可|可|應|不應|正確|錯誤|合理|不合理|有|沒有|無|成立|不成立|適合|不適合|宜|不宜)")
NEG = re.compile(r"何者(錯誤|不正確|不適當|有誤|不恰當|不合理|不屬於|不是|較不)|(錯誤|不正確|不適當|不恰當|不合理|最不)[^。]{0,8}[？?]?\s*$|不屬於|非屬|不包括|不包含")
BEST = re.compile(r"最(適當|適合|合適|佳|恰當|合理|能|應|有效|優先|可能|重要|關鍵|符合|直接|主要)|優先|首要|第一步|首先|下一步")


def ctx_text(q: dict) -> str:
    c = q.get("context")
    if isinstance(c, dict):
        return c.get("text") or ""
    return c or ""


def rule_type(q: dict) -> str:
    stem = q["stem"]
    whole = ctx_text(q) + stem
    opts = [str(v).strip() for v in q["options"].values()]
    n = len(opts)
    if CODE.search(whole) or sum(bool(CODE_OPT.search(o)) for o in opts) >= 2:
        return "code"
    if sum("→" in o or "->" in o for o in opts) >= 3:
        return "order"
    if sum(bool(NUM_OPT.match(o)) for o in opts) >= n - 1 or (CALC_STEM.search(stem) and sum(bool(re.search(r"\d", o)) for o in opts) >= 3):
        return "calc"
    if sum(bool(COMBO_OPT.match(o)) for o in opts) >= 3:
        return "combo"
    if sum(len(MATCH_OPT.findall(o)) >= 2 for o in opts) >= 3:
        return "match"
    prefixes = [m.group(1) for m in (REASON_PREFIX.match(o) for o in opts) if m]
    if (len(prefixes) >= 3 and len(set(prefixes)) <= 2) or sum(bool(REASON_START.match(o)) and len(o) > 12 for o in opts) >= 3:
        return "reason"
    if NEG.search(stem):
        return "neg"
    if BEST.search(stem):
        return "best"
    return "concept"


def load_bank() -> list[dict]:
    qs: list[dict] = []
    for lvl in ["junior", "middle"]:
        for name in [f"questions-{lvl}.json", f"guide-{lvl}.json"]:
            qs += json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))
    return qs


def main() -> None:
    bank = load_bank()
    by_id = {q["id"]: q for q in bank}
    out = {q["id"]: {"t": rule_type(q)} for q in bank}

    ai_n = 0
    for f in sorted((ROOT / "data" / "hints").glob("*.json")):
        for qid, h in json.loads(f.read_text(encoding="utf-8")).items():
            q = by_id.get(qid)
            if q is None:
                print(f"WARN {f.name}: 題庫找不到 {qid}")
                continue
            if h.get("t") not in TYPES:
                print(f"WARN {qid}: 題型不合法 {h.get('t')}")
                h.pop("t", None)
            cut = h.get("cut")
            if cut and (cut not in q["options"] or cut == q["answer"]):
                print(f"WARN {qid}: cut {cut} 不合法(不存在或是正解),已移除")
                h.pop("cut", None)
                h.pop("cutWhy", None)
            solve = h.get("solve")
            if solve is not None and not (
                isinstance(solve, list) and solve and all(isinstance(b, dict) and b.get("h") and (b.get("t") or b.get("items")) for b in solve)
            ):
                print(f"WARN {qid}: solve 格式不合法,已移除")
                h.pop("solve", None)
            out[qid].update({k: v for k, v in h.items() if k in ("t", "look", "think", "cut", "cutWhy", "solve") and v})
            ai_n += 1

    if "--dump" in sys.argv:
        dump = ROOT / sys.argv[sys.argv.index("--dump") + 1]
        dump.write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
    payload = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    OUT.write_text("// 由 scripts/build_hints.py 產生,勿手改\nwindow.QUIZ_HINTS=" + payload + ";\n", encoding="utf-8")
    cnt = Counter(v["t"] for v in out.values())
    hint_n = sum(1 for v in out.values() if v.get("look"))
    print(f"題目 {len(out)} 題, AI 標題型 {ai_n} 題, 含破題提示 {hint_n} 題 → {OUT.relative_to(ROOT)}")
    print("題型分布: " + ", ".join(f"{t} {cnt[t]}" for t in TYPES))


if __name__ == "__main__":
    main()
