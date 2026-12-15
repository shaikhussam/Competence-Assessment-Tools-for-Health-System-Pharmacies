import json
css=open('/home/user/Competence-Assessment-Tools-for-Health-System-Pharmacies/public/css/app.css').read()
extra="""
[hidden]{display:none!important}
.resume-box.first{border-top:0;margin:14px 0 18px;padding:12px;background:#fbf4ec;border-radius:8px}
details.alt{margin:12px 0}details.alt summary{cursor:pointer;color:#0f5c5a}
.optrow{display:flex;gap:8px;align-items:center}.optrow input{flex:1}
.tag{font-style:normal;font-size:11px;padding:1px 6px;border-radius:8px;background:#f5c46b;color:#3b2a00;margin-left:4px}.tag.sub{background:#cfe9e4;color:#0b4f48}
button.link{background:none;border:0;color:inherit;cursor:pointer;font:inherit;text-decoration:underline;padding:0}
.flash.info{background:#eef5fb;border-color:#b9d3ea;color:#163b5c}
.module-head .actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.tabs{display:flex;gap:4px;margin:12px 0 4px;border-bottom:1px solid #d7dee5}.tab{background:none;border:0;padding:8px 12px;cursor:pointer;font:inherit;color:#5b6b78;border-bottom:3px solid transparent}.tab.on{color:#0f5c5a;border-color:#0f5c5a;font-weight:600}
.resume-box{margin-top:14px;padding-top:12px;border-top:1px dashed #d7dee5;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.keybox{background:#f4f8fb;border:1px solid #d3e0ea;border-radius:8px;padding:10px;margin:8px 0}.keybox code{display:block;word-break:break-all;font-size:12px;line-height:1.5;user-select:all}
.row-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.reader-bar{position:sticky;top:0;z-index:5;display:flex;gap:12px;align-items:center;justify-content:space-between;background:#fff;border:1px solid #dfe6ec;border-radius:10px;padding:8px 12px;margin-bottom:12px}
.reader-bar .deck-tools{display:flex;gap:6px;align-items:center}
.reader{display:flex;flex-direction:column;align-items:center;gap:14px;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;overflow-x:auto}
.pdf-page{position:relative;background:#fff;box-shadow:0 2px 10px rgba(0,0,0,.15);max-width:100%}.pdf-page canvas{display:block;max-width:100%;height:auto!important;pointer-events:none}
.pg-no{position:absolute;right:8px;top:6px;font-size:11px;color:#8899a6}
@media print{body.reading main,body.reading header{display:none!important}body.reading:before{content:"Printing is disabled for chapter PDFs. AIONESOL | Ask Your Pharmacist";display:block;padding:40px;font:16px sans-serif}}
"""
def safe(t): return t.replace('</script','<\\/script')
content=open('content.json').read()
pdfs=json.load(open('pdfs.json'))
jp=safe(open('/tmp/jspdf/node_modules/jspdf/dist/jspdf.umd.min.js').read())
at=safe(open('/tmp/jspdf/node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js').read())
pj=safe(open('/tmp/jspdf/node_modules/pdfjs-dist/legacy/build/pdf.min.js').read())
pw=safe(open('/tmp/jspdf/node_modules/pdfjs-dist/legacy/build/pdf.worker.min.js').read())
js=safe(open('app.js').read())
html=f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>ASHP Competency Academy · AIONESOL | Ask Your Pharmacist</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23113c63'/%3E%3Ctext x='32' y='44' font-size='34' text-anchor='middle' fill='white' font-family='Georgia'%3ERx%3C/text%3E%3C/svg%3E">
<style>{css}{extra}</style></head>
<body><div id="app"></div>
<noscript>This application needs JavaScript enabled.</noscript>
<script>window.ASHP_CONTENT={content};</script>
<script>window.ASHP_PDFS={json.dumps(pdfs)};</script>
<script>{jp}</script>
<script>{at}</script>
<script>{pj}</script>
<script type="text/plain" id="pdfworker">{pw}</script>
<script>{js}</script>
</body></html>"""
open('index.html','w').write(html); print(len(html)/1e6,'MB')
