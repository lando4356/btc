#!/usr/bin/env python3
"""Builds /takeoff3d out of /takeoff, so its feeds and engine are always TAKEOFF's own code. Usage: build.py <folder with node_modules: three@0.170.0, esbuild>
Every swap must match exactly once, or the build stops."""
import os, re, subprocess, sys
H = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(H, "..", "radar-v47"); T = os.path.abspath(sys.argv[1])
subprocess.run([T + "/node_modules/.bin/esbuild", "main.js", "--bundle", "--minify", "--format=esm", "--target=safari16", "--legal-comments=inline", "--log-level=warning", "--outfile=" + os.path.join(W, "takeoff3d.js")], cwd=H, env={**os.environ, "NODE_PATH": T + "/node_modules"}, check=True)
s = open(os.path.join(W, "takeoff.html"), encoding="utf-8").read(); body, js = s.split('<body>', 1)[1].split('<script>\n"use strict";', 1); js = js.split("</script>", 1)[0]
for a, b in [("cx=cv.getContext('2d')", "cx=null /* 3D: takeoff3d.js draws */"), ("(function raf(){draw();requestAnimationFrame(raf)})();", "(function raf(){if(window.T3)T3.frame();requestAnimationFrame(raf)})();"),
             ("say(`${tag}. Buy ${side} at ${cents} cents now`);", "if(window.onCall)onCall(c);else say(`${tag}. Buy ${side} at ${cents} cents now`);")]:
    assert js.count(a) == 1, a; js = js.replace(a, b)
assert body.count('<canvas id="cv"></canvas>') == 1; body = body.replace('<canvas id="cv"></canvas>', "")
page = open(os.path.join(H, "page.html"), encoding="utf-8").read(); assert page.count("<!--TAKEOFF-->") == 1 and page.count("/*ENGINE*/") == 1
open(os.path.join(W, "takeoff3d.html"), "w", encoding="utf-8").write(page.replace("<!--TAKEOFF-->", body.strip()).replace("/*ENGINE*/", '"use strict";' + js)); print("built")
