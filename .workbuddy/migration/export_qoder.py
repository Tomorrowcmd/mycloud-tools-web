import json, os, re, sys

SRC = r"C:/Users/zwt98/.qoder-cn/projects/D--code-mycloud-tools-web/001f6294-75aa-423a-a0a5-238671b591bb.jsonl"
OUT_DIR = r"D:/code/mycloud-tools-web/.workbuddy/migration"
os.makedirs(OUT_DIR, exist_ok=True)

def blocks(msg):
    c = msg.get("content")
    out = []
    if isinstance(c, str):
        return [("text", c)]
    if isinstance(c, list):
        for b in c:
            if not isinstance(b, dict):
                out.append(("text", str(b)))
                continue
            t = b.get("type")
            if t == "text":
                out.append(("text", b.get("text", "")))
            elif t == "tool_use":
                out.append(("tool_use", b.get("name", "?")))
            elif t == "tool_result":
                out.append(("tool_result", str(b.get("content"))[:300]))
            elif t == "thinking":
                pass
            else:
                out.append((str(t), json.dumps(b, ensure_ascii=False)[:200]))
    return out

rows = []
for line in open(SRC, encoding="utf-8", errors="replace"):
    line = line.strip()
    if not line:
        continue
    try:
        o = json.loads(line)
    except Exception:
        continue
    t = o.get("type")
    if t not in ("user", "assistant", "system"):
        continue
    msg = o.get("message") or {}
    if not isinstance(msg, dict):
        continue
    rows.append((o.get("timestamp", ""), t, msg, o.get("origin"), o.get("humanInput")))

md = ["# Qoder 会话迁移记录 · 001f6294", "", "来源：`%s`" % SRC, ""]
humans = []
stats = {"user_human": 0, "user_tool": 0, "asst_text": 0, "asst_tool": 0}

for ts, role, msg, origin, human in rows:
    bs = blocks(msg)
    texts = [b[1] for b in bs if b[0] == "text" and b[1].strip()]
    tools = [b[1] for b in bs if b[0] == "tool_use"]
    has_result = any(b[0] == "tool_result" for b in bs)

    if role == "user":
        if has_result or (not texts and not tools):
            stats["user_tool"] += 1
            continue
        if origin and origin.get("kind") not in (None, "human"):
            continue
        body = "\n\n".join(texts)
        if "CRITICAL: Respond with TEXT ONLY" in body or "Review this conversation and suggest durable skill improvements" in body:
            continue
        stats["user_human"] += 1
        md += ["", "## 👤 用户 · %s" % ts, "", body, ""]
        humans.append((ts, body))
    else:
        if texts:
            stats["asst_text"] += 1
            md += ["", "### 🤖 助手 · %s" % ts, "", "\n\n".join(texts), ""]
        if tools:
            stats["asst_tool"] += 1

with open(os.path.join(OUT_DIR, "qoder-conversation.md"), "w", encoding="utf-8") as f:
    f.write("\n".join(md))

with open(os.path.join(OUT_DIR, "qoder-user-messages.md"), "w", encoding="utf-8") as f:
    f.write("# 用户消息全集\n\n")
    for i, (ts, body) in enumerate(humans, 1):
        f.write("\n---\n\n## %d. %s\n\n%s\n" % (i, ts, body))

print(stats)
print("humans:", len(humans))
print("md chars:", sum(len(x) for x in md))
for i, (ts, body) in enumerate(humans, 1):
    print("\n[%d] %s :: %s" % (i, ts, body.replace("\n", " / ")[:160]))
