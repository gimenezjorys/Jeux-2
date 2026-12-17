# Génère _relais/index.html : la page guidée « images à générer » (une carte par demande, bouton Copier).
# Usage : copier les images de référence dans _relais/images/, adapter la liste `steps`, puis lancer depuis _relais/.
import html, json
COMMON_TAIL = """- Colors: white, pale ice blue (#cfe2ff, #eaf5ff), soft lavender shadows, {tint}. No sun, no characters, no mushrooms, no text, no logos, no UI.
- The far layer must be lighter and bluer than the near layer (depth haze).
- Output: ONE wide image with a fully TRANSPARENT background (real alpha, not a drawn checkerboard), the far layer on top and the near layer below it, with a clear empty transparent gap between them. Each layer is a horizontal strip, flat at its bottom edge, and the left and right edges should tile seamlessly.
- Wide format, about 2172 x 724 px."""
def hills(name, details, tint):
    return f"""Same game, same style as the winter meadow you just made. Here are the two background hill layers of another biome, "{name}" (far layer and near layer). Redraw BOTH layers as a WINTER version of the same place, in exactly the same cartoon style, line weight and camera.

Requirements:
- Same silhouettes and shapes, so the winter layer can replace the summer one in the game.
- {details}
""" + COMMON_TAIL.format(tint=tint)
steps = [
 dict(t="Collines d'hiver du Marais", where="ChatGPT, dans la conversation où tu as fait les collines d'hiver du Pré.",
      imgs=[("images/1a-marais-loin.png","Marais, couche du fond"),("images/1b-marais-pres.png","Marais, couche de devant")],
      p=hills("the Marsh","Frozen ponds with pale blue ice and white cracks, snow on the reeds and cattails, frosted willow shapes, mist turned into light frost.","a little desaturated green of the marsh")),
 dict(t="Collines d'hiver des Crêtes", where="Même conversation ChatGPT.",
      imgs=[("images/2a-cretes-loin.png","Crêtes, couche du fond"),("images/2b-cretes-pres.png","Crêtes, couche de devant")],
      p=hills("the Ridges","Deep snow on the rocky ridges, snow cornices on the peaks, small icicles under the rock ledges, a few frosted pines bent by the wind.","a little desaturated grey-brown of the rocks")),
 dict(t="Collines d'hiver de la Grotte", where="Même conversation ChatGPT.",
      imgs=[("images/3a-grotte-loin.png","Grotte, couche du fond"),("images/3b-grotte-pres.png","Grotte, couche de devant")],
      p=hills("the Cave","Frost and blue ice crystals on the rock walls, icicles hanging from the arches, a faint cold blue glow, a little snow at the cave mouths. Keep it dark enough to read as a cave.","a little desaturated purple-grey of the cave rock")),
 dict(t="Icône des Patins", where="ChatGPT, dans la conversation où tu as fait les icônes de la boutique.",
      imgs=[("images/4a-icone-foulee.png","Icône Foulée (modèle de style)"),("images/4b-icone-plongeon.png","Icône Plongeon (modèle de style)")],
      p="""Same style as the reference icons I attached (same game shop): chunky cartoon game icon, thick dark plum outline (#2b1b3a), soft glossy shading, warm saturated colours, centred, transparent background, square 512x512, readable at 40 px, no text, no letters, no numbers.

Subject: a pair of small cute ice skates for a bouncy mushroom character: short rounded boots in warm red-orange with a cream cuff, shiny silver-blue blades curled at the front, a tiny snowflake sparkle on one blade, a few small ice shards under the blades."""),
 dict(t="Critique de l'acte 2 (pas une image : un avis écrit)", where="Claude.ai ou ChatGPT, dans une NOUVELLE conversation.",
      imgs=[(f"images/5-capture-{k}.png",l) for k,l in [("pre","Pré d'hiver"),("2","Marais gelé"),("4","Grotte de givre"),("printemps","Printemps"),("fin","Fin de l'hiver")]],
      p="""You are a senior game designer and UI critic. These are screenshots of "act 2 – Winter" of a small casual web game (a bouncy mushroom is launched with a slingshot over a garden of mushrooms; in winter, some mushrooms are frozen: bouncing on ice is slippery and slows you; a PERFECT bounce on ice thaws it; thawing enough ice relights "relays" that open the door to the next biome, where spring returns).

Without being polite, list:
1. The 5 biggest readability problems (what a new player would not understand in 3 seconds), ranked.
2. Whether frozen vs thawed mushrooms are clearly distinguishable, and how to fix it if not.
3. Whether the top banner and the counter chip are clear, and better short wording (max 6 words) if not.
4. Visual polish issues (contrast, clutter, colors, consistency between biomes).
5. One small idea that would make act 2 feel more special, doable in a day of code.
Answer in French, short bullet points, concrete and actionable."""),
]
e = html.escape
cards = []
for i, s in enumerate(steps, 1):
    imgs = "".join(f'<figure><img src="{src}" alt="{e(l)}" loading="lazy"><figcaption>{e(l)}</figcaption></figure>' for src, l in s["imgs"])
    cards.append(f'''<section class="step" id="etape-{i}">
<h2><span class="n">{i}</span>{e(s["t"])}</h2>
<p class="where">Où : {e(s["where"])}</p>
<p class="do"><b>1.</b> Joins ces {len(s["imgs"])} images (appui long ou clic droit → Enregistrer l'image).</p>
<div class="imgs">{imgs}</div>
<p class="do"><b>2.</b> Copie ce texte et colle-le dans le message, avec les images.</p>
<button class="copy" data-i="{i-1}">Copier le texte</button>
<textarea readonly rows="9" id="p{i}">{e(s["p"])}</textarea>
<p class="do"><b>3.</b> Renvoie-moi le résultat dans la conversation Claude Code.</p>
</section>''')
page = f'''<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Boingarden — images à générer</title>
<meta name="claude:search" content="Fiche guidée pour générer des images de jeu avec une autre IA. Chaque étape montre les images de référence à joindre, puis le texte du prompt avec un bouton Copier. Liste de tâches illustrée, pas à pas.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700&family=Nunito:wght@400;700&display=swap">
<style>
:root{{color-scheme:light dark;--bg:light-dark(#eaf5ff,#10202e);--card:light-dark(#fff,#18303f);--ink:light-dark(#22182e,#eef6ff);--soft:light-dark(#5b5068,#a9c0d2);--acc:light-dark(#e8622c,#ff8a55);--line:light-dark(#cfe2ff,#2b4a60)}}
:root[data-theme=light]{{color-scheme:light}}:root[data-theme=dark]{{color-scheme:dark}}
*{{box-sizing:border-box;min-width:0}}
body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 Nunito,system-ui,sans-serif;overflow-x:clip}}
header{{background:light-dark(#cfe2ff,#183a52);padding:28px 16px 22px}}
header div,main{{max-width:820px;margin:0 auto}}
h1{{font:700 clamp(30px,6vw,44px)/1.05 "Baloo 2",system-ui,sans-serif;margin:0 0 8px}}
header p{{margin:0;color:var(--soft)}}
main{{padding:16px}}
.step{{background:var(--card);border:2px solid var(--line);border-radius:18px;padding:18px;margin:0 0 22px}}
h2{{font:700 24px/1.15 "Baloo 2",system-ui,sans-serif;margin:0 0 6px;display:flex;gap:10px;align-items:center}}
.n{{flex:none;width:38px;height:38px;border-radius:50%;background:var(--acc);color:#fff;display:grid;place-items:center;font-size:20px}}
.where{{margin:0 0 12px;color:var(--soft)}}
.do{{margin:14px 0 8px}}
.imgs{{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr));gap:10px}}
figure{{margin:0;background:repeating-conic-gradient(light-dark(#e6eef6,#223848) 0 25%,transparent 0 50%) 0 0/16px 16px;border-radius:10px;padding:6px}}
img{{width:100%;height:auto;display:block;border-radius:6px}}
figcaption{{font-size:13px;color:var(--soft);padding:4px 2px 0}}
textarea{{width:100%;font:14px/1.45 ui-monospace,Menlo,monospace;color:var(--ink);background:light-dark(#f6faff,#0f2533);border:2px solid var(--line);border-radius:10px;padding:10px;resize:vertical}}
.copy{{font:700 17px "Baloo 2",system-ui,sans-serif;min-height:48px;padding:6px 22px;border:0;border-radius:24px;background:var(--acc);color:#fff;cursor:pointer;margin:0 0 8px}}
.copy:focus-visible{{outline:3px solid var(--ink);outline-offset:2px}}
.copy.ok{{background:#3a9b4a}}
</style></head><body>
<header><div><h1>Images à générer</h1><p>5 demandes, une par carte. Pour chacune : enregistre les images, copie le texte, envoie les deux ensemble.</p></div></header>
<main>
{"".join(cards)}
</main>
<script>
{{const P={json.dumps([s["p"] for s in steps])};
document.querySelectorAll('.copy').forEach(b=>b.addEventListener('click',async()=>{{
const t=P[+b.dataset.i];
try{{await navigator.clipboard.writeText(t);}}catch(err){{const a=document.getElementById('p'+(+b.dataset.i+1));a.focus();a.select();try{{document.execCommand('copy')}}catch(e){{}}}}
b.textContent='Copié !';b.classList.add('ok');setTimeout(()=>{{b.textContent='Copier le texte';b.classList.remove('ok')}},2000);
}}));}}
</script>
</body></html>'''
open('index.html','w').write(page)
