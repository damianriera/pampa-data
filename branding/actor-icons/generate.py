# Generates the Actor icon SVGs (run from branding/actor-icons). PNGs are rendered from these at 512x512.
import os
N="#0B2E4F"; Y="#F6B40E"; G="#1F6F5C"; S="#5DADE2"; W="#FFFFFF"
HEAD=f'''<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5DADE2"/><stop offset="1" stop-color="#A9D6F5"/></linearGradient>
    <linearGradient id="land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1F6F5C"/><stop offset="1" stop-color="#134B3E"/></linearGradient>
    <clipPath id="c"><rect width="512" height="512" rx="112"/></clipPath>
  </defs>
  <g clip-path="url(#c)">
    <rect width="512" height="512" fill="url(#sky)"/>
    <path d="M0 436 C 140 418, 300 430, 512 410 L512 512 L0 512 Z" fill="url(#land)"/>
'''
TAIL="  </g>\n</svg>\n"
icons={}
icons["google-trends-scraper"]=f'''
    <line x1="300" y1="300" x2="408" y2="408" stroke="{N}" stroke-width="50" stroke-linecap="round"/>
    <circle cx="216" cy="212" r="130" fill="{W}" stroke="{N}" stroke-width="30"/>
    <polyline points="132,262 180,212 226,238 300,148" fill="none" stroke="{G}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
    <polygon points="268,140 314,128 308,176" fill="{G}" stroke="{G}" stroke-width="10" stroke-linejoin="round"/>
'''
icons["website-popularity-rank"]=f'''
    <rect x="80" y="306" width="120" height="140" rx="10" fill="{W}" stroke="{N}" stroke-width="16"/>
    <rect x="312" y="346" width="120" height="100" rx="10" fill="{W}" stroke="{N}" stroke-width="16"/>
    <rect x="196" y="242" width="120" height="204" rx="10" fill="{Y}" stroke="{N}" stroke-width="16"/>
    <path d="M238 292 L268 274 L268 400" fill="none" stroke="{N}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="256" cy="134" r="78" fill="{W}" stroke="{N}" stroke-width="16"/>
    <ellipse cx="256" cy="134" rx="34" ry="78" fill="none" stroke="{N}" stroke-width="12"/>
    <line x1="178" y1="134" x2="334" y2="134" stroke="{N}" stroke-width="12"/>
    <path d="M190 94 Q256 112 322 94 M190 174 Q256 156 322 174" fill="none" stroke="{N}" stroke-width="10"/>
'''
icons["company-jobs-scraper"]=f'''
    <rect x="196" y="96" width="120" height="90" rx="28" fill="none" stroke="{N}" stroke-width="26"/>
    <rect x="80" y="166" width="352" height="236" rx="38" fill="{W}" stroke="{N}" stroke-width="26"/>
    <path d="M93 256 Q256 300 419 256" fill="none" stroke="{N}" stroke-width="18"/>
    <rect x="228" y="250" width="56" height="46" rx="10" fill="{Y}" stroke="{N}" stroke-width="14"/>
    <circle cx="392" cy="384" r="62" fill="{G}" stroke="{W}" stroke-width="12"/>
    <polyline points="362,386 384,408 422,364" fill="none" stroke="{W}" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
'''
icons["keyword-suggestions-scraper"]=f'''
    <rect x="62" y="206" width="388" height="208" rx="30" fill="{W}" stroke="{N}" stroke-width="18"/>
    <rect x="84" y="228" width="344" height="56" rx="14" fill="#FCE3A0"/>
    <circle cx="116" cy="256" r="11" fill="none" stroke="{N}" stroke-width="6"/><rect x="142" y="248" width="220" height="18" rx="9" fill="{N}"/>
    <circle cx="116" cy="316" r="11" fill="none" stroke="{S}" stroke-width="6"/><rect x="142" y="308" width="260" height="18" rx="9" fill="{S}"/>
    <circle cx="116" cy="372" r="11" fill="none" stroke="{S}" stroke-width="6"/><rect x="142" y="364" width="180" height="18" rx="9" fill="{S}"/>
    <rect x="62" y="88" width="388" height="96" rx="48" fill="{W}" stroke="{N}" stroke-width="20"/>
    <circle cx="124" cy="132" r="22" fill="none" stroke="{N}" stroke-width="10"/>
    <line x1="140" y1="148" x2="158" y2="166" stroke="{N}" stroke-width="11" stroke-linecap="round"/>
    <rect x="182" y="124" width="140" height="18" rx="9" fill="{N}"/>
    <line x1="340" y1="110" x2="340" y2="156" stroke="{Y}" stroke-width="8" stroke-linecap="round"/>
'''
def layer(y,fill): return f'    <polygon points="256,{y-74} 412,{y} 256,{y+74} 100,{y}" fill="{fill}" stroke="{N}" stroke-width="18" stroke-linejoin="round"/>\n'
icons["website-tech-stack-detector"]=layer(330,G)+layer(250,Y)+layer(166,W)+f'''
    <polyline points="222,140 190,166 222,192" fill="none" stroke="{N}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
    <polyline points="290,140 322,166 290,192" fill="none" stroke="{N}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="268" y1="132" x2="244" y2="200" stroke="{N}" stroke-width="15" stroke-linecap="round"/>
'''
icons["app-store-scraper"]=f'''
    <rect x="132" y="62" width="224" height="380" rx="44" fill="{W}" stroke="{N}" stroke-width="22"/>
    <rect x="212" y="88" width="64" height="12" rx="6" fill="{N}"/>
    <rect x="166" y="128" width="70" height="70" rx="18" fill="{S}"/>
    <rect x="252" y="128" width="70" height="70" rx="18" fill="{Y}"/>
    <rect x="166" y="214" width="70" height="70" rx="18" fill="{G}"/>
    <rect x="252" y="214" width="70" height="70" rx="18" fill="{N}"/>
    <rect x="166" y="300" width="70" height="70" rx="18" fill="{Y}"/>
    <circle cx="372" cy="360" r="78" fill="{N}" stroke="{W}" stroke-width="12"/>
    <polygon points="372,306 386,342 424,344 394,368 405,405 372,384 339,405 350,368 320,344 358,342" fill="{Y}" stroke="{Y}" stroke-width="6" stroke-linejoin="round"/>
'''
for k,v in icons.items():
    open(f"{k}.svg","w").write(HEAD+v+TAIL)

# Added 2026-11-25
icons2 = {}
icons2["seo-on-page-audit"] = f'''
    <rect x="58" y="78" width="360" height="300" rx="28" fill="{W}" stroke="{N}" stroke-width="20"/>
    <line x1="68" y1="140" x2="408" y2="140" stroke="{N}" stroke-width="16"/>
    <circle cx="104" cy="110" r="10" fill="{Y}"/><circle cx="136" cy="110" r="10" fill="{S}"/><circle cx="168" cy="110" r="10" fill="{G}"/>
    <polyline points="92,186 108,202 132,174" fill="none" stroke="{G}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="152" y="180" width="180" height="16" rx="8" fill="{N}"/>
    <polyline points="92,240 108,256 132,228" fill="none" stroke="{G}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="152" y="234" width="130" height="16" rx="8" fill="{S}"/>
    <path d="M94 286 L126 314 M126 286 L94 314" stroke="#D9534F" stroke-width="12" stroke-linecap="round"/>
    <rect x="152" y="292" width="100" height="16" rx="8" fill="{S}"/>
    <line x1="392" y1="372" x2="446" y2="426" stroke="{N}" stroke-width="36" stroke-linecap="round"/>
    <circle cx="350" cy="330" r="70" fill="{W}" stroke="{N}" stroke-width="22"/>
    <circle cx="350" cy="330" r="34" fill="{Y}"/>
'''
icons2["rss-feed-reader"] = f'''
    <rect x="150" y="70" width="290" height="250" rx="30" fill="{W}" stroke="{N}" stroke-width="16" opacity="0.65"/>
    <rect x="112" y="110" width="290" height="250" rx="30" fill="{W}" stroke="{N}" stroke-width="16"/>
    <rect x="284" y="150" width="96" height="16" rx="8" fill="{N}"/>
    <rect x="284" y="186" width="74" height="14" rx="7" fill="{S}"/>
    <rect x="284" y="216" width="88" height="14" rx="7" fill="{S}"/>
    <rect x="66" y="196" width="200" height="200" rx="40" fill="{Y}" stroke="{N}" stroke-width="18"/>
    <circle cx="116" cy="346" r="20" fill="{N}"/>
    <path d="M100 288 A62 62 0 0 1 174 362" fill="none" stroke="{N}" stroke-width="24" stroke-linecap="round"/>
    <path d="M100 236 A114 114 0 0 1 226 362" fill="none" stroke="{N}" stroke-width="24" stroke-linecap="round"/>
'''
for k, v in icons2.items():
    open(f"{k}.svg", "w").write(HEAD + v + TAIL)

# Added 2026-11-26
def photo(x, y, w, h, sw):
    sx, sy, r = x + w * 0.70, y + h * 0.30, h * 0.12
    m = f"{x+sw/2},{y+h-sw/2} {x+w*0.38},{y+h*0.45} {x+w*0.58},{y+h*0.68} {x+w*0.72},{y+h*0.55} {x+w-sw/2},{y+h-sw/2}"
    return (f'    <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{w*0.1:.0f}" fill="{W}" stroke="{N}" stroke-width="{sw}"/>\n'
            f'    <circle cx="{sx:.0f}" cy="{sy:.0f}" r="{r:.0f}" fill="{Y}"/>\n'
            f'    <polygon points="{m}" fill="{G}" stroke="{N}" stroke-width="{sw*0.6:.0f}" stroke-linejoin="round"/>\n')
icons3 = {}
icons3["pdf-text-extractor"] = f'''
    <path d="M110 64 H290 L370 144 V400 Q370 420 350 420 H130 Q110 420 110 400 Z" fill="{W}" stroke="{N}" stroke-width="20" stroke-linejoin="round"/>
    <path d="M290 64 V124 Q290 144 310 144 H370" fill="#D6EAF8" stroke="{N}" stroke-width="20" stroke-linejoin="round"/>
    <rect x="88" y="168" width="168" height="76" rx="14" fill="{N}"/>
    <text x="172" y="226" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="58" fill="{W}">PDF</text>
    <rect x="150" y="276" width="170" height="16" rx="8" fill="{S}"/>
    <rect x="150" y="312" width="130" height="16" rx="8" fill="{S}"/>
    <rect x="150" y="348" width="150" height="16" rx="8" fill="{S}"/>
    <circle cx="372" cy="356" r="78" fill="{Y}" stroke="{N}" stroke-width="16"/>
    <path d="M334 322 H410 M372 322 V398" fill="none" stroke="{N}" stroke-width="22" stroke-linecap="round"/>
'''
icons3["image-converter"] = photo(60, 70, 190, 150, 16) + photo(196, 196, 256, 206, 20) + f'''
    <path d="M300 92 Q392 96 400 166" fill="none" stroke="{Y}" stroke-width="22" stroke-linecap="round"/>
    <polygon points="372,156 428,156 400,198" fill="{Y}" stroke="{Y}" stroke-width="8" stroke-linejoin="round"/>
'''
for k, v in icons3.items():
    open(f"{k}.svg", "w").write(HEAD + v + TAIL)

# Added 2026-12-02
def browser(x, y, w, h, sw, bar=56):
    return (f'    <rect x="{x}" y="{y}" width="{w}" height="{h}" rx="28" fill="{W}" stroke="{N}" stroke-width="{sw}"/>\n'
            f'    <line x1="{x+sw/2}" y1="{y+bar}" x2="{x+w-sw/2}" y2="{y+bar}" stroke="{N}" stroke-width="{sw*0.8:.0f}"/>\n'
            f'    <circle cx="{x+34}" cy="{y+bar/2+1}" r="9" fill="{Y}"/><circle cx="{x+62}" cy="{y+bar/2+1}" r="9" fill="{S}"/><circle cx="{x+90}" cy="{y+bar/2+1}" r="9" fill="{G}"/>\n')
icons4 = {}
icons4["favicon-logo-extractor"] = browser(56, 70, 320, 250, 18) + f'''
    <rect x="168" y="88" width="34" height="34" rx="8" fill="{N}"/>
    <polygon points="185,93 190,103 200,104 192,111 195,121 185,115 175,121 178,111 170,104 180,103" fill="{Y}"/>
    <rect x="214" y="98" width="110" height="14" rx="7" fill="{S}"/>
    <rect x="90" y="166" width="150" height="18" rx="9" fill="{N}"/>
    <rect x="90" y="204" width="200" height="14" rx="7" fill="{S}"/>
    <rect x="90" y="236" width="170" height="14" rx="7" fill="{S}"/>
    <rect x="90" y="268" width="120" height="14" rx="7" fill="{S}"/>
    <path d="M196 142 Q190 300 250 340" fill="none" stroke="{Y}" stroke-width="20" stroke-linecap="round"/>
    <polygon points="236,312 282,354 228,370" fill="{Y}" stroke="{Y}" stroke-width="8" stroke-linejoin="round"/>
    <rect x="290" y="250" width="166" height="166" rx="38" fill="{N}" stroke="{W}" stroke-width="12"/>
    <polygon points="373,276 391,314 433,318 401,346 410,388 373,366 336,388 345,346 313,318 355,314" fill="{Y}" stroke="{Y}" stroke-width="8" stroke-linejoin="round"/>
'''
icons4["website-screenshot-generator"] = browser(56, 66, 360, 290, 18) + f'''
    <rect x="86" y="140" width="300" height="92" rx="14" fill="#D6EAF8"/>
    <circle cx="140" cy="186" r="22" fill="{Y}"/>
    <polygon points="190,232 250,170 300,214 330,190 386,232" fill="{G}"/>
    <rect x="86" y="254" width="180" height="16" rx="8" fill="{N}"/>
    <rect x="86" y="288" width="240" height="14" rx="7" fill="{S}"/>
    <rect x="316" y="272" width="72" height="40" rx="12" fill="{N}" stroke="{W}" stroke-width="12"/>
    <rect x="270" y="296" width="190" height="136" rx="30" fill="{N}" stroke="{W}" stroke-width="12"/>
    <rect x="322" y="290" width="60" height="20" fill="{N}"/>
    <circle cx="365" cy="364" r="46" fill="{W}"/>
    <circle cx="365" cy="364" r="32" fill="{Y}" stroke="{N}" stroke-width="10"/>
    <circle cx="354" cy="353" r="8" fill="{W}"/>
    <circle cx="428" cy="322" r="7" fill="{Y}"/>
'''
icons4["image-ocr-text-extractor"] = f'''
    <path d="M70 160 V100 Q70 70 100 70 H160 M352 70 H412 Q442 70 442 100 V160 M442 330 V390 Q442 420 412 420 H352 M160 420 H100 Q70 420 70 390 V330" fill="none" stroke="{N}" stroke-width="24" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="114" y="112" width="284" height="266" rx="24" fill="{W}" stroke="{N}" stroke-width="16"/>
    <text x="152" y="222" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="96" fill="{N}">Aa</text>
    <rect x="296" y="160" width="74" height="16" rx="8" fill="{S}"/>
    <rect x="296" y="192" width="54" height="16" rx="8" fill="{S}"/>
    <rect x="148" y="290" width="216" height="16" rx="8" fill="{N}"/>
    <rect x="148" y="324" width="160" height="16" rx="8" fill="{S}"/>
    <rect x="52" y="244" width="408" height="14" rx="7" fill="{Y}"/>
    <rect x="52" y="244" width="408" height="14" rx="7" fill="none" stroke="{N}" stroke-width="4" opacity="0.35"/>
'''
for k, v in icons4.items():
    open(f"{k}.svg", "w").write(HEAD + v + TAIL)

# Added 2026-12-09
def doc(x, y, w, h, sw, fill=W):
    f = w * 0.3
    return (f'    <path d="M{x} {y+20} Q{x} {y} {x+20} {y} H{x+w-f} L{x+w} {y+f} V{y+h-20} Q{x+w} {y+h} {x+w-20} {y+h} H{x+20} Q{x} {y+h} {x} {y+h-20} Z" fill="{fill}" stroke="{N}" stroke-width="{sw}" stroke-linejoin="round"/>\n'
            f'    <path d="M{x+w-f} {y} V{y+f-14} Q{x+w-f} {y+f} {x+w-f+14} {y+f} H{x+w}" fill="#D6EAF8" stroke="{N}" stroke-width="{sw}" stroke-linejoin="round"/>\n')
icons5 = {}
icons5["bulk-file-downloader"] = doc(206, 60, 170, 210, 16, "#D6EAF8") + doc(146, 90, 170, 210, 16) + f'''
    <rect x="176" y="170" width="90" height="14" rx="7" fill="{S}"/>
    <rect x="176" y="200" width="110" height="14" rx="7" fill="{S}"/>
    <rect x="176" y="230" width="70" height="14" rx="7" fill="{S}"/>
    <path d="M84 300 V380 Q84 410 114 410 H398 Q428 410 428 380 V300" fill="none" stroke="{N}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="350" cy="300" r="74" fill="{Y}" stroke="{N}" stroke-width="16"/>
    <path d="M350 254 V336 M318 306 L350 338 L382 306" fill="none" stroke="{N}" stroke-width="22" stroke-linecap="round" stroke-linejoin="round"/>
'''
icons5["contact-social-links-finder"] = browser(46, 60, 300, 240, 18) + f'''
    <rect x="80" y="140" width="150" height="18" rx="9" fill="{N}"/>
    <rect x="80" y="176" width="200" height="14" rx="7" fill="{S}"/>
    <rect x="80" y="206" width="160" height="14" rx="7" fill="{S}"/>
    <rect x="200" y="230" width="250" height="176" rx="26" fill="{W}" stroke="{N}" stroke-width="18"/>
    <path d="M212 246 L325 330 L438 246" fill="none" stroke="{N}" stroke-width="16" stroke-linejoin="round"/>
    <circle cx="140" cy="370" r="66" fill="{G}" stroke="{W}" stroke-width="12"/>
    <g transform="rotate(-45 140 370)" fill="none" stroke="{W}" stroke-width="12">
      <rect x="92" y="352" width="58" height="36" rx="18"/><rect x="130" y="352" width="58" height="36" rx="18"/>
    </g>
    <circle cx="410" cy="230" r="44" fill="{Y}" stroke="{N}" stroke-width="12"/>
    <text x="410" y="248" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="54" fill="{N}">@</text>
'''
icons5["bulk-lighthouse-audit"] = f'''
    <polygon points="140,203 24,150 24,236" fill="#FCE3A0" opacity="0.8"/>
    <polygon points="212,203 470,112 470,196" fill="#FCE3A0" opacity="0.8"/>
    <path d="M150 230 L136 420 H216 L202 230 Z" fill="{W}" stroke="{N}" stroke-width="16" stroke-linejoin="round"/>
    <path d="M147 272 L205 272 L208 312 L144 312 Z" fill="#D9534F"/>
    <path d="M141 354 L211 354 L214 394 L138 394 Z" fill="#D9534F"/>
    <path d="M136 420 L130 432 H222 L216 420" fill="{N}"/>
    <rect x="140" y="176" width="72" height="54" rx="8" fill="{Y}" stroke="{N}" stroke-width="14"/>
    <path d="M132 176 Q176 118 220 176 Z" fill="{N}" stroke="{N}" stroke-width="10" stroke-linejoin="round"/>
    <circle cx="348" cy="320" r="104" fill="{W}" stroke="{N}" stroke-width="16"/>
    <circle cx="348" cy="320" r="76" fill="none" stroke="#D6EAF8" stroke-width="22"/>
    <path d="M348 244 A76 76 0 1 1 282 358" fill="none" stroke="{G}" stroke-width="22" stroke-linecap="round"/>
    <text x="348" y="342" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="62" fill="{N}">92</text>
'''
icons5["ats-jobs-search"] = f'''
    <rect x="132" y="56" width="104" height="80" rx="24" fill="none" stroke="{N}" stroke-width="22"/>
    <rect x="58" y="116" width="252" height="176" rx="30" fill="{W}" stroke="{N}" stroke-width="22"/>
    <path d="M68 186 Q184 220 300 186" fill="none" stroke="{N}" stroke-width="14"/>
    <rect x="164" y="182" width="40" height="34" rx="8" fill="{Y}" stroke="{N}" stroke-width="10"/>
    <rect x="104" y="312" width="200" height="34" rx="12" fill="{W}" stroke="{N}" stroke-width="12"/>
    <rect x="118" y="323" width="12" height="12" rx="3" fill="{G}"/><rect x="142" y="322" width="120" height="14" rx="7" fill="{S}"/>
    <rect x="104" y="360" width="200" height="34" rx="12" fill="{W}" stroke="{N}" stroke-width="12"/>
    <rect x="118" y="371" width="12" height="12" rx="3" fill="{Y}"/><rect x="142" y="370" width="96" height="14" rx="7" fill="{S}"/>
    <line x1="388" y1="324" x2="446" y2="382" stroke="{N}" stroke-width="40" stroke-linecap="round"/>
    <circle cx="346" cy="270" r="84" fill="{W}" stroke="{N}" stroke-width="24"/>
    <rect x="304" y="244" width="84" height="14" rx="7" fill="{N}"/>
    <rect x="304" y="276" width="60" height="14" rx="7" fill="{G}"/>
'''
icons5["website-markdown-crawler"] = browser(46, 66, 250, 200, 16, 48) + f'''
    <rect x="76" y="136" width="120" height="16" rx="8" fill="{N}"/>
    <rect x="76" y="168" width="170" height="12" rx="6" fill="{S}"/>
    <rect x="76" y="194" width="140" height="12" rx="6" fill="{S}"/>
    <rect x="76" y="220" width="160" height="12" rx="6" fill="{S}"/>
''' + doc(236, 170, 220, 260, 18) + f'''
    <rect x="262" y="250" width="160" height="78" rx="14" fill="{N}"/>
    <path d="M280 310 V268 L300 290 L320 268 V310" fill="none" stroke="{W}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M362 268 V308 M346 294 L362 310 L378 294" fill="none" stroke="{Y}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="262" y="376" font-family="Consolas, 'Courier New', monospace" font-weight="900" font-size="40" fill="{G}">#</text>
    <rect x="292" y="356" width="110" height="14" rx="7" fill="{S}"/>
    <rect x="262" y="390" width="140" height="12" rx="6" fill="{S}"/>
    <path d="M150 290 Q150 340 220 346" fill="none" stroke="{Y}" stroke-width="18" stroke-linecap="round"/>
    <polygon points="210,324 244,348 208,368" fill="{Y}" stroke="{Y}" stroke-width="8" stroke-linejoin="round"/>
'''
icons5["google-play-scraper"] = f'''
    <rect x="100" y="56" width="220" height="384" rx="40" fill="{W}" stroke="{N}" stroke-width="22"/>
    <circle cx="210" cy="86" r="8" fill="{N}"/>
    <rect x="132" y="116" width="54" height="54" rx="14" fill="{G}"/>
    <rect x="200" y="124" width="90" height="14" rx="7" fill="{N}"/><rect x="200" y="148" width="60" height="12" rx="6" fill="{S}"/>
    <rect x="132" y="190" width="54" height="54" rx="14" fill="{Y}"/>
    <rect x="200" y="198" width="80" height="14" rx="7" fill="{N}"/><rect x="200" y="222" width="70" height="12" rx="6" fill="{S}"/>
    <rect x="132" y="264" width="54" height="54" rx="14" fill="{S}"/>
    <rect x="200" y="272" width="90" height="14" rx="7" fill="{N}"/><rect x="200" y="296" width="50" height="12" rx="6" fill="{S}"/>
    <rect x="270" y="268" width="186" height="164" rx="30" fill="{G}" stroke="{W}" stroke-width="12"/>
    <rect x="304" y="362" width="28" height="46" rx="6" fill="{W}"/>
    <rect x="346" y="334" width="28" height="74" rx="6" fill="{W}"/>
    <rect x="388" y="300" width="28" height="108" rx="6" fill="{Y}"/>
    <polygon points="318,288 324,302 339,303 328,313 331,328 318,320 305,328 308,313 297,303 312,302" fill="{Y}"/>
'''
for k, v in icons5.items():
    open(f"{k}.svg", "w").write(HEAD + v + TAIL)

# Added 2026-12-14
icons6 = {}
icons6["domain-authority-checker"] = f'''
    <circle cx="190" cy="196" r="128" fill="{W}" stroke="{N}" stroke-width="20"/>
    <ellipse cx="190" cy="196" rx="56" ry="128" fill="none" stroke="{N}" stroke-width="14"/>
    <line x1="62" y1="196" x2="318" y2="196" stroke="{N}" stroke-width="14"/>
    <path d="M80 130 Q190 156 300 130 M80 262 Q190 236 300 262" fill="none" stroke="{N}" stroke-width="12"/>
    <g transform="rotate(-45 150 372)" fill="none" stroke="{N}" stroke-width="16">
      <rect x="86" y="348" width="76" height="48" rx="24" fill="{W}"/><rect x="138" y="348" width="76" height="48" rx="24"/>
    </g>
    <path d="M352 224 L444 258 V330 Q444 398 352 440 Q260 398 260 330 V258 Z" fill="{G}" stroke="{W}" stroke-width="12" stroke-linejoin="round"/>
    <path d="M352 224 L444 258 V330 Q444 398 352 440 Q260 398 260 330 V258 Z" fill="none" stroke="{N}" stroke-width="6" stroke-linejoin="round" opacity="0.5"/>
    <text x="352" y="358" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="78" fill="{W}">87</text>
    <rect x="312" y="378" width="80" height="14" rx="7" fill="{Y}"/>
'''
for k, v in icons6.items():
    open(f"{k}.svg", "w").write(HEAD + v + TAIL)

icons7 = {}
icons7["shopify-store-analyzer"] = f'''
    <path d="M150 168 Q150 82 228 82 Q306 82 306 168" fill="none" stroke="{N}" stroke-width="22" stroke-linecap="round"/>
    <path d="M86 150 H370 L392 420 Q392 440 372 440 H84 Q64 440 64 420 Z" fill="{W}" stroke="{N}" stroke-width="22" stroke-linejoin="round"/>
    <circle cx="150" cy="198" r="12" fill="{N}"/><circle cx="306" cy="198" r="12" fill="{N}"/>
    <rect x="120" y="318" width="44" height="80" rx="8" fill="{S}" stroke="{N}" stroke-width="10"/>
    <rect x="182" y="270" width="44" height="128" rx="8" fill="{G}" stroke="{N}" stroke-width="10"/>
    <rect x="244" y="294" width="44" height="104" rx="8" fill="{S}" stroke="{N}" stroke-width="10"/>
    <line x1="400" y1="396" x2="452" y2="448" stroke="{N}" stroke-width="30" stroke-linecap="round"/>
    <circle cx="360" cy="352" r="74" fill="{Y}" stroke="{N}" stroke-width="20"/>
    <polyline points="322,370 348,344 368,360 398,326" fill="none" stroke="{N}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
'''
for k, v in icons7.items():
    open(f"{k}.svg", "w").write(HEAD + v + TAIL)

icons7["app-store-top-charts"] = f'''
    <rect x="66" y="300" width="124" height="140" rx="10" fill="{W}" stroke="{N}" stroke-width="16"/>
    <rect x="322" y="336" width="124" height="104" rx="10" fill="{W}" stroke="{N}" stroke-width="16"/>
    <rect x="194" y="244" width="124" height="196" rx="10" fill="{Y}" stroke="{N}" stroke-width="16"/>
    <text x="128" y="400" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="70" fill="{N}">2</text>
    <text x="384" y="418" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="62" fill="{N}">3</text>
    <text x="256" y="352" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="88" fill="{N}">1</text>
    <rect x="98" y="216" width="60" height="60" rx="16" fill="{S}" stroke="{N}" stroke-width="10"/>
    <rect x="354" y="252" width="60" height="60" rx="16" fill="{G}" stroke="{N}" stroke-width="10"/>
    <rect x="206" y="110" width="100" height="100" rx="26" fill="{N}" stroke="{W}" stroke-width="8"/>
    <polygon points="256,128 268,158 300,160 275,180 284,212 256,194 228,212 237,180 212,160 244,158" transform="translate(0,-6)" fill="{Y}" stroke="{Y}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M392 184 V92 M362 120 L392 90 L422 120" fill="none" stroke="{G}" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
'''
for k, v in icons7.items():
    open(f"{k}.svg", "w").write(HEAD + v + TAIL)
