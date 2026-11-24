"""Liste, pour chaque méthode de contrôleur core-api, le chemin, le verbe et la règle @PreAuthorize (méthode ou classe)."""
import re, sys, pathlib, json
root = pathlib.Path(sys.argv[1])
rows = []
for f in sorted(root.rglob("*.java")):
    text = f.read_text()
    if "@RestController" not in text:
        continue
    head = text[: text.find("public class") if "public class" in text else text.find("class ")]
    class_ann = head[head.rfind("import "):]
    base = re.search(r'@RequestMapping\(\s*(?:value\s*=\s*|path\s*=\s*)?"([^"]*)"', class_ann)
    base = base.group(1) if base else ""
    class_pre = re.search(r'@PreAuthorize\("([^"]*)"\)', class_ann)
    for m in re.finditer(r'((?:@[\w.]+(?:\((?:[^()]|\([^()]*\))*\))?\s*)+)(?:public|ResponseEntity|[A-Z])[^;{=]*?\s(\w+)\s*\(', text):
        anns = m.group(1)
        verb = re.search(r'@(Get|Post|Put|Patch|Delete)Mapping', anns)
        if not verb:
            continue
        p = re.search(r'@(?:Get|Post|Put|Patch|Delete)Mapping\(\s*(?:value\s*=\s*|path\s*=\s*)?\{?\s*"([^"]*)"', anns)
        path = base + (p.group(1) if p else "")
        pre = re.search(r'@PreAuthorize\(\s*"((?:[^"\\]|\\.)*)"', anns)
        rule = pre.group(1) if pre else (("class: " + class_pre.group(1)) if class_pre else "")
        rows.append({"file": str(f.relative_to(root)), "verb": verb.group(1).upper(), "path": path, "method": m.group(2), "rule": rule})
json.dump(rows, open(sys.argv[2], "w"), indent=1, ensure_ascii=False)
print(len(rows), "méthodes ;", sum(1 for r in rows if not r["rule"]), "sans @PreAuthorize")
