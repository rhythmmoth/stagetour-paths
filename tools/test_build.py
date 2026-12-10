from build import parse_output

SAMPLE = """Optimising, please wait...
Path: 2-2(+1)-3-2
No SP score: 156790
Total score: 195443
2: 4th R [beat=84.049, ms=34541, note_ms=34521, nn=false, end_ms=41151, end_note_ms=41129, can_connect=false, margin_ms=20]
2(+1): 10th Y (G) [beat=152.549, ms=62691, note_ms=62671, nn=false, end_ms=75250, end_note_ms=75411, can_connect=true, margin_ms=-121]
3: See image
"""

r = parse_output(SAMPLE)
assert r["path"] == "2-2(+1)-3-2" and r["noSp"] == 156790 and r["total"] == 195443
assert r["acts"][1] == {"label": "2(+1)", "cue": "10th Y (G)", "ms": 62691, "endMs": 75250, "nn": False}
assert r["acts"][2] == {"label": "3", "cue": "See image"}
print("ok")
