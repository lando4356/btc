#!/usr/bin/env python3
"""Builds /engines on top of /takeoff's own feeds + engine. Usage: build.py <folder with node_modules: three@0.170.0, esbuild>. Every swap must match exactly once."""
import os, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(H, "..", "radar-v47"); T = os.path.abspath(sys.argv[1])
subprocess.run([T + "/node_modules/.bin/esbuild", "main.js", "--bundle", "--minify", "--format=esm", "--target=safari16", "--legal-comments=inline", "--log-level=warning", "--outfile=" + os.path.join(W, "engines.js")], cwd=H, env={**os.environ, "NODE_PATH": T + "/node_modules"}, check=True)
s = open(os.path.join(W, "takeoff.html"), encoding="utf-8").read(); body, js = s.split("<body>", 1)[1].split('<script>\n"use strict";', 1); js = js.split("</script>", 1)[0]
for a, b in [("cx=cv.getContext('2d')", "cx=null"), ("(function raf(){draw();requestAnimationFrame(raf)})();", ""), ("say(`${tag}. Buy ${side} at ${cents} cents now`);", ""), ("pollPaper();setInterval(pollPaper,5000);", "")]:
    assert js.count(a) == 1, a; js = js.replace(a, b)
assert body.count('<canvas id="cv"></canvas>') == 1; body = body.replace('<canvas id="cv"></canvas>', "")
p = open(os.path.join(H, "page.html"), encoding="utf-8").read(); assert p.count("<!--TAKEOFF-->") == 1 and p.count("/*ENGINE*/") == 1
open(os.path.join(W, "engines.html"), "w", encoding="utf-8").write(p.replace("<!--TAKEOFF-->", body.strip()).replace("/*ENGINE*/", '"use strict";' + js)); print("built")
