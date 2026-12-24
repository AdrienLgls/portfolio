/* Pilotage d'« Archipel ».
   Le défilement choisit une escale, la caméra la rejoint avec un peu d'inertie,
   et tout ce qui est posé sur la carte (nom, étiquettes, photos, parcours) la suit.
   Les textes sont en place tout de suite ; les feuilles de papier tombent dès qu'elles sont découpées. */
(function () {
  'use strict';
  const A = window.Archipel;
  /* Chaque arrêt de la caméra : cadrage [gauche, haut, droite, bas] autour de l'île,
     puis place, largeur et angle des photos posées sur la carte, dans l'ordre de la page. */
  const E = {
    hyrid: { cadrage: [-108, -116, 254, 146], tirages: [{ x: 146, y: 76, l: 205, a: 2.2 }] },
    ironeo: { cadrage: [-130, -98, 256, 186], tirages: [{ x: 50, y: 108, l: 68, a: -7 }, { x: 214, y: 70, l: 74, a: 7 }, { x: 132, y: 86, l: 84, a: 0 }] },
    koacheo: { cadrage: [-114, -84, 262, 180], tirages: [{ x: 138, y: 108, l: 240, a: -2 }] },
    cea: { cadrage: [-78, -78, 224, 144], tirages: [{ x: 132, y: 96, l: 176, a: 2 }] },
  };
  const racine = document.documentElement;
  const $ = (s, o = document) => o.querySelector(s);
  const $$ = (s, o = document) => [...o.querySelectorAll(s)];
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hd = new URLSearchParams(location.search).has('hd');
  const { min, max, abs, hypot, cos, sin, exp, log, round, floor, PI } = Math;
  const borne = (v, a, b) => min(b, max(a, v));
  const melange = (a, b, t) => a + (b - a) * t;
  const adouci = (t) => t * t * (3 - 2 * t);
  const seuil = (a, b, v) => adouci(borne((v - a) / (b - a), 0, 1));

  const barre = $('#barre'), devant = $('#devant'), lettres = $$('.nom span'), intro = $('.intro'), route = $('#route'), trajet = $('#trajet'), medaillon = $('#medaillon'), titreParcours = $('#titre-parcours');
  /* Écran étroit ou debout : la carte devient une fenêtre en haut, le texte passe dessous. Même règle que la feuille de style. */
  const debout = matchMedia('(max-width: 899px), (max-aspect-ratio: 23/20)');

  function toileNeuve() {
    const neuve = $('#carte').cloneNode();
    neuve.removeAttribute('style');
    $('#carte').replaceWith(neuve);
    return neuve;
  }
  const secours = () => new A.CarteFixe(toileNeuve());
  /* Si la carte graphique lâche la page, la carte est reconstruite ; au bout de trois fois, elle passe en 2D. */
  let carte, compilee, pertes = 0;
  function ouvrir() {
    try { carte = pertes < 3 ? new A.Carte($('#carte'), debout.matches) : secours(); } catch (e) { carte = secours(); }
    compilee = carte.pret();
    compilee.catch(() => {});
    if (carte.fixe) return;
    const celle = carte;
    carte.toile.addEventListener('webglcontextlost', () => {
      if (celle !== carte) return;
      pertes++; prete = false;
      toileNeuve(); ouvrir(); disposer(); preparer();
    }, { once: true });
  }
  /* En fenêtre, la carte a un bas découpé. Une toile ouverte pleine, sur ordinateur, ne peut pas devenir transparente : on en reprend une. */
  function rouvrir() {
    if (carte.fixe || carte.decoupe || !debout.matches) return;
    const { gl } = carte;
    toileNeuve(); ouvrir();
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  const eau = new A.Houle();

  /* ---------- Composition de la carte selon l'écran ---------- */
  const NB = A.ORDRE.length, ROND = NB, ANNEAU = 1.44; // l'anneau où tourne la mouette au contact, en rayons du portrait
  /* Chaque objet a sa hauteur au-dessus de la mer, en étages de papier : plus il est haut, plus il bouge avec le regard. */
  const ILES = A.NIVEAUX[4], PHOTO = 7, NOM = 8;
  const grand = (h) => 1 + A.ETAGE * h;
  /* D'un point de l'écran vers la carte, regard au repos. */
  const carteX = (X, c, h = ILES) => c.x + (X - L / 2) / (c.z * grand(h));
  const carteY = (Y, c, h = ILES) => c.y + (Y - H / 2) / (c.z * grand(h));
  /* Place du nom de chaque île, depuis son centre : [paysage, portrait]. */
  const NOMS = {
    hyrid: [[62, 88], [62, 88]], ironeo: [[14, 116], [6, 112]], koacheo: [[0, 104], [0, 104]], cea: [[0, 94], [0, 100]],
  };
  /* Demi-largeur de chaque nom, pour un texte de 21 unités : la feuille du dessus s'étend dessous. */
  const LARGES = { hyrid: 27, ironeo: 32, koacheo: 44, cea: 74 };
  let L, H, m, etroit, haut, bandeMin, z0, kx, centre, demiH, iles, ile, contact, signature, aRelever;
  let releve = null, prete = false, qualite = 1;
  let escales = [], ancres = [];

  const mesure = document.createElement('canvas').getContext('2d');
  function ligneDeBase() {
    mesure.font = '800 100px Bricolage, system-ui, sans-serif';
    const t = mesure.measureText('A'), a = t.fontBoundingBoxAscent / 100, d = t.fontBoundingBoxDescent / 100;
    return (1 - a - d) / 2 + a;
  }
  const regler = () => { camVue = null; carte.dimensionner(L, H, min(window.devicePixelRatio || 1, calme ? 2 : 1.5) * qualite); }; // la toile s'efface : à repeindre

  const vueEntiere = () => ({ x: (L / 2 - centre[0]) / z0, y: (H / 2 - centre[1]) / z0, z: z0 });
  function composer() {
    L = racine.clientWidth; H = window.innerHeight;
    haut = L / H < 1.15; etroit = debout.matches;
    bandeMin = etroit ? round(H * 0.42) : H;
    m = parseFloat(getComputedStyle(barre).paddingLeft);
    /* En paysage les îles s'écartent avec la largeur ; en portrait tout tient dans la largeur. */
    z0 = haut ? L / 780 : min(L / 1440, H / 900);
    kx = haut ? 1 : borne(L / z0 / 1440, 1, 1.4);
    const bord = haut ? m : max(m, L / 2 - 662 * kx * z0);
    racine.style.setProperty('--g', `${bord}px`);
    /* Le nom : deux lignes serrées, posées sur l'introduction. */
    const dessus = intro.offsetTop, t = haut ? min((L - m * 2) / 3.55, H * 0.13) : min(172 * z0, (dessus - H * 0.41) / 1.98);
    const y2 = dessus - t * 0.33, y1 = y2 - t * 0.85, a = 70, b = y1 - t * 0.78;
    centre = [L / 2, haut ? (a + b) / 2 : H / 2];
    demiH = haut ? (b - a) / 2 / z0 : 450;
    const base = ligneDeBase();
    lettres.forEach((el, n) => Object.assign(el.style, { fontSize: `${t}px`, left: `${bord - t * 0.046}px`, top: `${(n ? y2 : y1) - t * base}px` }));
    contact = { x: 0, y: haut ? demiH + 900 : 1500, r: 104 };
    carte.rond = [contact.x, contact.y, contact.r, 1];
    carte.trame = 1 / z0;
    /* Sur un écran presque carré, la vue montre plus de carte en hauteur : la découpe va jusque-là. */
    const vue = H / z0 / 2 + 20, dessusCarte = max(470, vue), basCarte = max(530, vue + VUE[1]);
    const cle = haut ? `haut${round(demiH / 14)}` : `large${kx.toFixed(2)}${etroit ? ' couché' : ` ${round(vue / 12)}`}`;
    if (cle !== signature) {
      signature = cle;
      iles = haut ? A.placer('haut', 372, demiH, borne(demiH / 330, 0.72, 1.12)) : A.placer('large', kx, 1);
      ile = Object.fromEntries(iles.map((i) => [i.id, i]));
      aRelever = haut
        ? { x0: -720, y0: -demiH - 270, largeur: 1370, hauteur: demiH * 2 + 480, pas: 1.8 }
        : etroit ? { x0: -1500 * kx, y0: -470, largeur: 2900 * kx, hauteur: 1000, pas: 2.2 }
        : { x0: -1000 * kx, y0: -dessusCarte - 12, largeur: 1770 * kx, hauteur: dessusCarte + basCarte + 24, pas: 1.6 / borne(z0, 0.8, 1) };
      const corps = parseFloat(getComputedStyle($('#iles a')).fontSize) / z0 / 21;
      aRelever.etiquettes = A.ORDRE.map((id) => { const i = ile[id], [x, y] = NOMS[id][haut ? 1 : 0]; return [i.x + x * i.e, i.y + y * i.e, LARGES[id] * corps]; });
    }
    eau.dimensionner(L, etroit ? bandeMin + 60 : H);
    regler();
  }

  /* Partie de l'écran laissée à l'île. Le contact partage l'écran en deux. */
  function zone({ id, cote }) {
    if (etroit) return haut ? [14, 60, L - 14, bandeMin - 26] : [L * 0.16, 10, L * 0.66, bandeMin - 18];
    const bord = max(30, m * 0.6);
    if (id === 'parcours') return [L * 0.3, 84, L - bord, H - 40];
    if (id === 'competences') return [L * 0.72, 84, L - bord, H * 0.8];
    const part = id === 'contact' ? 0.5 : 0.6;
    return cote === 'g' ? [bord, 84, L * part, H - 40] : [L * (1 - part), 84, L - bord, H - 40];
  }
  function cadrer(e, o, [a, b, c, d], zMax = 9) {
    const [x0, y0, x1, y1] = zone(e), k = o.e || 1;
    const z = min((x1 - x0) / (c - a) / k, (y1 - y0) / (d - b) / k, zMax);
    return { z, x: o.x + (a + c) / 2 * k - ((x0 + x1) / 2 - L / 2) / z, y: o.y + (b + d) / 2 * k - ((y0 + y1) / 2 - H / 2) / z };
  }
  /* Force des îles : 1 pour celles qu'on regarde. Les terres sans nom restent toujours pâles. */
  const allumer = (ids, fond) => new Float32Array(NB + 2).map((_, n) => (n > ROND ? 0 : n === ROND || ids.includes(A.ORDRE[n]) ? 1 : fond));

  function escaler() {
    escales = $$('[data-escale]').map((el, n) => {
      const { escale: id, cote } = el.dataset, e = { id, n, el, cote, forces: allumer(A.ORDRE, 1), voile: [0, 0] };
      if (id === 'accueil') e.cam = vueEntiere();
      else if (id === 'parcours') {
        const v = voyage().cles.slice(1), xs = v.map((p) => p[0]), ys = v.map((p) => p[1]);
        e.cam = etroit ? cadrer(e, { x: 0, y: 0 }, [min(...xs) - 60, min(...ys) - 120, max(...xs) + 150, max(...ys) + 170]) : { x: VUE[0] * kx, y: VUE[1], z: z0 };
        e.forces = allumer([], 0);
      } else if (id === 'contact' || (id === 'competences' && !etroit)) {
        /* Les vagues des compétences couvrent tout l'écran : derrière elles, la caméra est déjà au contact. */
        e.cam = cadrer({ id: 'contact' }, contact, etroit ? [-190, -170, 190, 170] : [-196, -196, 196, 196]); e.forces = allumer([], 0.3);
      } else if (id === 'competences') e.cam = cadrer(e, { x: 0, y: 0 }, [-400, -demiH, 400, demiH]);
      else {
        const i = ile[id], b = i.r / i.e * 1.02, v = b * ({ hyrid: 0.98, cea: 1.16 }[id] || 0.82);
        e.cam = cadrer(e, i, etroit ? [-b, -v, b, v] : E[id].cadrage, etroit ? 4 : 5.4);
        e.forces = allumer([id], 0.1);
      }
      if (!etroit && cote) { const l = L * (id === 'contact' ? 0.5 : 0.385); e.voile = cote === 'g' ? [0, l] : [l, 0]; }
      return e;
    });
  }
  const escale = (id) => escales.find((e) => e.id === id);

  /* Positions dans la page : relues au chargement, au redimensionnement et quand un détail s'ouvre. */
  const jalons = $$('#etapes li');
  const vagues = $('.savoirs'), strates = $$('.strate'), rouge = strates[strates.length - 1], lignes = $$('.fiche h2, .phrase, .fiche .lien, .plus > p, .email, .strate h2, .strate dt, .strate dd').map((el) => ({ el, y: 0, vu: 1 }));
  let menu = null, plein = [0, 0], fondRouge = [0, 0];
  const cadreDe = (el, y) => { const r = el.getBoundingClientRect(); return [r.left, r.top + y, r.right, r.bottom + y]; };
  /* Le cadre du texte lui-même, plus serré que celui de sa boîte. */
  const trait = document.createRange();
  const cadreTexte = (el, y) => { trait.selectNodeContents(el); return cadreDe(trait, y); };
  function jauger() {
    const y = scrollY;
    for (const e of escales) {
      const r = e.el.getBoundingClientRect();
      e.haut = r.top + y; e.bas = r.bottom + y;
      e.textes = [...$$('.fiche', e.el).map((q) => cadreDe(q, y)), ...$$('.strate h2, .strate dt, .strate dd', e.el).map((q) => cadreTexte(q, y))];
      if (e.cote && e.textes[0]) { const h = $('h2', e.el); e.textes[0][2] = max(e.textes[0][2], h.getBoundingClientRect().left + h.scrollWidth); }
    }
    /* De là à là, les vagues cachent toute la carte. */
    const v = cadreDe(vagues, y), r = cadreDe(rouge, y);
    plein = etroit ? [1e9, 0] : [v[1] + 30, v[3] - H - 40];
    fondRouge = [r[1], r[3]];
    for (const l of lignes) l.y = cadreTexte(l.el, y)[1];
    menu = cadreDe($('nav', barre), 0);
    camVue = null;
    if (calme) dessinerFixe();
  }

  /* ---------- Ce qui est posé sur la carte ---------- */
  function poserAncres() {
    ancres = [];
    const p = haut ? 1 : 0;
    cadresNom = [...lettres, intro].map(({ offsetLeft: x, offsetTop: y, offsetWidth: l, offsetHeight: h }) => [x, y, x + l, y + h]);
    devant.style.transformOrigin = `${intro.offsetLeft}px ${H / 2}px`;
    for (const a of $$('#iles a')) {
      const i = ile[a.dataset.ile], [x, y] = NOMS[i.id][p];
      ancres.push({ el: a, x: i.x + x * i.e, y: i.y + y * i.e, ile: i.id });
    }
    for (const el of $$('.tirage')) {
      el.style.cssText = '';
      if (etroit) continue;
      const id = el.closest('[data-escale]').dataset.escale, e = escale(id), i = ile[id], t = E[id].tirages[el.dataset.tirage];
      el.style.width = `${t.l * i.e * e.cam.z}px`;
      ancres.push({ el, x: i.x + t.x * i.e, y: i.y + t.y * i.e, z: e.cam.z, h: PHOTO, a: t.a, e: e.n });
    }
    tracerRoute();
    const c = escale('contact');
    medaillon.style.width = medaillon.style.height = `${contact.r * 2 * c.cam.z * grand(ILES)}px`;
    ancres.push({ el: medaillon, x: contact.x, y: contact.y, z: c.cam.z, e: c.n });
  }

  /* ---------- Le voyage du parcours ---------- */
  /* Une houle qui va de l'IUT à Hyrid. En paysage, les repères se lisent dans une vue de 1440 × 900 centrée sur VUE. */
  const VUE = [-260, 50];
  function voyage() {
    const vue = (x, y) => [(VUE[0] + x - 720) * kx, VUE[1] + y - 450], pres = (o, x, y) => [o.x + x * o.e, o.y + y * o.e];
    const { cea, hyrid } = ile;
    if (haut) return { cles: [[-640, 0.5 * demiH], [-430, 0.2 * demiH], pres(cea, -4, 106), pres(cea, 128, 30), [30, -0.5 * demiH], pres(hyrid, 92, -118)], relais: [1, 2, 4, 5] };
    const but = vue(150, 474), uqac = vue(852, 650), port = pres(hyrid, -44, 106), serre = max(0, 1 / z0 - 1); // petit écran : le texte prend plus de place sur la carte
    return {
      cles: [vue(-80, 620), but, vue(352, 346), pres(cea, 2, 100), vue(762, 346), vue(806, 498), uqac, vue(946, 702), port], relais: [1, 3, 6, 8],
      noms: [[but[0], but[1] + 24, 'g'], [cea.x - 122 - 60 * serre, cea.y + 166 + 10 * serre, 'g'], [uqac[0] - 30, uqac[1] - 40, 'd'], [port[0] + 34, port[1] + 6, 'g']],
    };
  }
  let chemin = [], etapes = [], points = [], faits = 0, longueur = 1;
  function tracerRoute() {
    const e = escale('parcours'), z = e.cam.z, { cles, relais, noms } = voyage(), bornes = [];
    chemin = [];
    for (let k = 0; k < cles.length - 1; k++) {
      const p0 = cles[max(k - 1, 0)], p1 = cles[k], p2 = cles[k + 1], p3 = cles[min(k + 2, cles.length - 1)];
      bornes[k] = chemin.length;
      for (let n = 0; n < 24; n++) {
        const t = n / 24, c = (q) => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t * t + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t ** 3);
        chemin.push([c(0), c(1)]);
      }
    }
    bornes.push(chemin.length); chemin.push(cles[cles.length - 1]);
    longueur = 0;
    chemin.forEach((p, k) => { if (k) longueur += hypot(p[0] - chemin[k - 1][0], p[1] - chemin[k - 1][1]); p[2] = longueur; });
    etapes = relais.map((k) => chemin[bornes[k]][2] / longueur);
    /* La route est cousue : des points de fil, chacun avec son ombre, et une pastille de papier à chaque port. */
    const zr = z * grand(ILES), fil = (etroit ? 7 : 12) / zr, saut = (etroit ? 5 : 9) / zr;
    points = [];
    for (let d = 0; d < longueur; d += fil + saut) points.push([d, d + fil / 2, d + fil].map((v) => surRoute(v / longueur)));
    const xs = chemin.map((p) => p[0]), ys = chemin.map((p) => p[1]), x0 = min(...xs) - 24, y0 = min(...ys) - 24, x1 = max(...xs) + 24, y1 = max(...ys) + 24;
    const pt = ([x, y], dx, dy) => `${((x - x0) * zr + dx).toFixed(1)} ${((y - y0) * zr + dy).toFixed(1)}`;
    const point = (p, dx, dy, c) => `<path${c} d="M${p.map((q) => pt(q, dx, dy)).join('L')}"/>`;
    const rond = (p, r, dx, dy, c) => { const [x, y] = pt(p, dx, dy).split(' '); return `<circle${c} r="${r}" cx="${x}" cy="${y}"/>`; };
    const r = etroit ? 6 : 10;
    route.setAttribute('viewBox', `0 0 ${(x1 - x0) * zr} ${(y1 - y0) * zr}`);
    route.style.width = `${(x1 - x0) * zr}px`; route.style.height = `${(y1 - y0) * zr}px`;
    route.innerHTML = points.map((p) => `<g>${point(p, 1.3, 2, ' class="o"')}${point(p, 0, 0, '')}</g>`).join('')
      + relais.map((k) => { const p = chemin[bornes[k]]; return `<g>${rond(p, r + 1.5, 2, 3, ' class="o"')}${rond(p, r, 0, 0, '')}</g>`; }).join('');
    faits = 0;
    ancres.push({ el: route, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, e: e.n });
    /* Titre et escales posés sur la carte ; en fenêtre, ils restent dans la page. */
    for (const el of [titreParcours, ...jalons]) el.style.cssText = '';
    if (etroit) return;
    const g = parseFloat(racine.style.getPropertyValue('--g'));
    ancres.push({ el: titreParcours, X: g, x: carteX(g, e.cam, NOM), y: carteY(max(104, H * 0.12), e.cam, NOM), z, h: NOM, coin: 'g', texte: true, e: e.n });
    jalons.forEach((el, n) => {
      const [x, y, coin] = noms[n], bout = coin === 'g' ? carteX(L - max(16, m * 0.5) - el.offsetWidth, e.cam, PHOTO) : 1e9, trop = max(0, x - bout);
      ancres.push({ el, x: x - trop, y: y + min(trop, 26), z, h: PHOTO, coin, texte: true, e: e.n }); // trop près du bord, elle se décale et descend sous sa pastille
    });
  }
  function surRoute(t) {
    const d = borne(t, 0, 1) * longueur;
    let k = 1;
    while (k < chemin.length - 1 && chemin[k][2] < d) k++;
    const a = chemin[k - 1], b = chemin[k], q = borne((d - a[2]) / (b[2] - a[2] || 1), 0, 1);
    return [melange(a[0], b[0], q), melange(a[1], b[1], q)];
  }

  /* ---------- Caméra ---------- */
  let cam = { x: 0, y: 0, z: 1 }, camVue = null, camEau = null, position = 0, bande = 0;

  /* Escale courante et avancée du trajet vers la suivante, d'après le défilement. */
  function reperer(y) {
    const c = y + H * (etroit ? 0.68 : 0.5), k = H * (etroit ? 0.15 : 0.34);
    for (let i = 0; i < escales.length - 1; i++) {
      const fin = escales[i].bas;
      if (c < fin + k) return calme ? i + (c > fin ? 1 : 0) : i + borne((c - fin + k) / (2 * k), 0, 1);
    }
    return escales.length - 1;
  }
  /* La caméra, elle, attend que les vagues des compétences couvrent l'écran pour aller du parcours au contact. */
  function situer(y) {
    const p = reperer(y), n = NB + 1;
    if (etroit || p <= n - 1) return p;
    if (y <= plein[0]) return min(p, n);
    const part = (y - plein[0]) / max(plein[1] - plein[0], 1);
    return calme ? (part > 0.5 ? n + 2 : n + 1) : n + 2 * borne(part * 1.25, 0, 1);
  }

  const suivante = (i) => escales[min(i + 1, escales.length - 1)];
  function viser(s) {
    const i = floor(s), a = escales[i].cam, b = suivante(i).cam, t = adouci(s - i);
    const loin = hypot(b.x - a.x, b.y - a.y) * min(a.z, b.z) / (L * 0.5);
    const creux = borne(log(max(loin, 1)), 0, 1) * sin(PI * t);
    return { x: melange(a.x, b.x, t), y: melange(a.y, b.y, t), z: exp(melange(log(a.z), log(b.z), t) - creux) };
  }
  /* Le regard suit la souris de quelques pixels. */
  const regard = [0, 0], regardVu = [0, 0], vise = [0, 0];
  const ecranX = (x, h = ILES) => (x - cam.x) * cam.z * grand(h) - regard[0] * h + L / 2;
  const ecranY = (y, h = ILES) => (y - cam.y) * cam.z * grand(h) - regard[1] * h + H / 2;

  let ouverture = 1, nomVu = 1, cadresNom = [];
  /* Le nom et l'introduction avancent d'un bloc avec la carte, sans quitter leur marge. */
  function avancerNom() {
    devant.style.visibility = nomVu < 0.01 ? 'hidden' : 'visible';
    if (nomVu < 0.01) return;
    devant.style.opacity = nomVu.toFixed(2);
    devant.style.transform = `translate3d(${(-regard[0] * NOM).toFixed(2)}px, ${(ecranY(escales[0].cam.y, NOM) - H / 2).toFixed(2)}px, 0) scale(${(cam.z / z0).toFixed(4)})`;
  }
  function suivreAncres() {
    const accueil = min(1 - seuil(0.1, 0.5, position), seuil(0.6, 0.95, ouverture));
    for (const a of ancres) {
      const o = a.ile ? accueil : a.X === undefined ? 1 - seuil(0.14, 0.52, abs(position - a.e)) : 1 - seuil(0.05, 0.28, abs(position - a.e));
      a.vue = o;
      if (o < 0.01) {
        /* Le titre et la route du parcours attendent juste à droite de l'écran : Chrome les dessine d'avance, leur arrivée ne saccade pas,
           et un lecteur d'écran lit toujours le texte. */
        if (a.vu !== false) {
          if (a.texte || a.el === route) Object.assign(a.el.style, { visibility: 'visible', opacity: 1, transform: `translate3d(${L + 40}px, 0, 0)` });
          else a.el.style.visibility = 'hidden';
          a.vu = false; a.op = '';
        }
        continue;
      }
      if (a.vu !== true) { a.el.style.visibility = 'visible'; a.vu = true; }
      const op = o.toFixed(2);
      if (op !== a.op) { a.el.style.opacity = op; a.op = op; }
      const k = a.z ? cam.z / a.z : 1;
      if (a.el === medaillon && etroit) {
        const h = medaillon.offsetHeight, trop = ecranY(a.y) + h * k / 2 - (bande - 18);
        medaillon.style.clipPath = trop > 0 ? `inset(-40% 0 ${(trop / k).toFixed(1)}px)` : '';
      }
      const x = a.X === undefined ? ecranX(a.x, a.h) : a.X - regard[0] * a.h; // un titre ne quitte pas sa marge
      a.el.style.transform = `translate3d(${x.toFixed(2)}px, ${ecranY(a.y, a.h).toFixed(2)}px, 0)${a.coin === 'g' ? '' : a.coin ? ' translateX(-100%)' : ' translate(-50%, -50%)'}${k !== 1 ? ` scale(${k.toFixed(4)})` : ''}${a.a ? ` rotate(${a.a}deg)` : ''}`;
    }
  }

  /* ---------- Îles : survol, force, choix au clic ---------- */
  const forces = allumer(A.ORDRE, 1), forcesVues = new Float32Array(NB + 2).fill(-1);
  let survol = -1;
  function distance(x, y) {
    const i = round((x - releve.x0) / releve.pas), j = round((y - releve.y0) / releve.pas);
    return i < 0 || j < 0 || i >= releve.nx || j >= releve.ny ? 1e3 : releve.champ[j * releve.nx + i];
  }
  function ileSous(px, py) {
    if (!prete || py > bande) return -1;
    const x = carteX(px + regard[0] * ILES, cam), y = carteY(py + regard[1] * ILES, cam);
    if (distance(x, y) > 7 / cam.z) return -1;
    const n = releve.quelle[round((y - releve.y0) / releve.maille) * releve.gx + round((x - releve.x0) / releve.maille)];
    return n < NB ? n : -1;
  }
  function eclairer(dt) {
    const i = floor(position), t = seuil(0.2, 0.8, position - i), a = escales[i].forces, b = suivante(i).forces;
    let change = false;
    for (let n = 0; n < NB + 2; n++) {
      let v = melange(a[n], b[n], t);
      if (n === survol) v = max(v, 0.75) + 0.6;
      forces[n] = calme ? v : forces[n] + (v - forces[n]) * (1 - exp(-dt * 7));
      if (abs(forces[n] - forcesVues[n]) > 0.004) change = true;
    }
    if (!change) return;
    forcesVues.set(forces);
    carte.forces(forces);
  }

  /* La route se trace toute seule quand on arrive sur le parcours ; défiler l'accélère. Chaque port atteint s'encre. */
  let avance = 0, attendu = 0;
  function voyager(dt, y) {
    const e = escale('parcours'), p = position - e.n;
    if (calme) avance = 1;
    else if (p < -0.6) avance = attendu = 0;
    else if (p > -0.3 && avance < 1) {
      attendu += dt;
      if (attendu > 0.5) avance = min(1, max(avance + dt / 6, etroit ? 0 : borne((y - e.haut) / max(1, e.bas - e.haut - H * 1.1), 0, 1) * 1.02));
    }
    const n = avance >= 1 ? points.length : floor(avance * points.length), pts = route.children;
    if (n === faits) return;
    for (let q = min(n, faits); q < max(n, faits); q++) pts[q].classList.toggle('fait', q < n);
    etapes.forEach((s, q) => {
      const la = avance >= s - 0.006;
      pts[points.length + q].classList.toggle('fait', la); jalons[q].classList.toggle('la', la);
      const k = A.ORDRE.indexOf({ 1: 'cea', 3: 'hyrid' }[q]);
      if (k >= 0) e.forces[k] = la ? 1 : 0;
    });
    faits = n;
  }

  /* ---------- Mouette ---------- */
  const TAILLES = { accueil: 0.62, parcours: 0.56 }; // plus petite quand la carte est vue de haut
  const oiseau = $('#mouette'), ox = oiseau.getContext('2d');
  const ombre = document.createElement('canvas'), oo = ombre.getContext('2d');
  const vol = new window.Mouette.Vol({ plan: 'dessus', vue: 1.42, cap: -0.5, vivacite: 0.8 });
  let taille = 130, cote = 0, dprO = 1, grandeur = 0.4, sortie = 0, presence = 1;
  function taillerMouette() {
    taille = etroit ? 84 : borne(L * 0.1, 112, 168);
    TAILLES.contact = etroit ? 0.66 : 0.9; TAILLES.competences = etroit ? 0.56 : 0.8;
    dprO = min(window.devicePixelRatio || 1, 2);
    cote = round(taille * 2);
    oiseau.width = oiseau.height = round(cote * dprO);
    oiseau.style.width = oiseau.style.height = `${cote}px`;
    ombre.width = ombre.height = round(cote / 5);
  }

  const versRect = (r, x, y) => hypot(max(r[0] - x, x - r[2], 0), max(r[1] - y, y - r[3], 0));
  const versListe = (liste, x, y) => liste.reduce((v, r) => min(v, versRect(r, x, y)), 999);
  const rectAncre = (a, c) => {
    const k = a.z ? c.z / a.z : 1, l = a.el.offsetWidth * k / 2, h = a.el.offsetHeight * k / 2;
    const g = c.z * grand(a.h || ILES), x = (a.x - c.x) * g + L / 2 + (a.coin === 'g' ? l : a.coin ? -l : 0), y = (a.y - c.y) * g + H / 2 + (a.coin ? h : 0);
    return [x - l, y - h, x + l, y + h];
  };
  /* Postes de la mouette : un cercle d'eau libre, loin des côtes, des photos et du texte. */
  function poster(e, c) {
    const s = taille * (TAILLES[e.id] || 1), r = s * 0.46, accueil = e.id === 'accueil';
    const [x0, y0, x1, y1] = accueil ? [24, 24, L - 24, H - 24] : etroit ? [6, haut ? 60 : 8, L - 6, bandeMin + 14] : zone(e);
    const l = $('#logo').getBoundingClientRect(), textes = [menu, [l.left, l.top, l.right, l.bottom], ...(accueil ? cadresNom : [])], reste = [];
    for (const a of ancres) {
      if (a.el === route || a.el === medaillon || !(accueil ? a.ile : a.e === e.n)) continue;
      (a.coin ? textes : reste).push(rectAncre(a, c));
    }
    const X = (x) => carteX(x, c), Y = (y) => carteY(y, c), libres = [];
    for (let y = y0 + r; y <= y1 - r; y += 14) for (let x = x0 + r; x <= x1 - r; x += 14) {
      const terre = e.id === 'contact' ? hypot(X(x) - contact.x, Y(y) - contact.y) - contact.r * 1.09 : distance(X(x), Y(y));
      const d = min(versListe(textes, x, y), versListe(reste, x, y), terre * c.z, x - x0, x1 - x, y - y0, y1 - y);
      libres.push([x, y, d, min(d, s) - hypot(x - (x0 + x1) / 2, y - (y0 + y1) / 2) * 0.06]);
    }
    libres.sort((a, b) => b[3] - a[3]);
    const un = libres[0], choix = [un];
    if (accueil) {
      const autre = libres.find((p) => hypot(p[0] - un[0], p[1] - un[1]) > L * 0.26 && p[2] > r && !textes.some((q) => coupe(un[0], un[1], p[0], p[1], gonfler(q, r * 0.9))));
      if (autre) choix.push(autre);
    }
    return choix.map(([x, y, d]) => ({ x: X(x), y: Y(y), r: borne(d - r, 5, s * 0.8) / c.z, z: c.z }));
  }
  function perchoir(e, t) {
    if (e.id === 'parcours' && avance < 1) return surRoute(avance + 0.012);
    if (e.id === 'contact') { const a = (etroit ? 0.05 : -0.8) + (calme ? 0 : 0.58 * sin(t * 0.36)), r = contact.r * ANNEAU * 1.05; return [contact.x + r * cos(a), contact.y + r * sin(a)]; }
    const p = e.postes[floor(t / 12) % e.postes.length];
    const a = calme ? -2.2 : t * borne(44 / (p.r * p.z), 0.3, 0.95);
    return [p.x + p.r * cos(a), p.y + p.r * sin(a)];
  }

  /* Elle contourne les textes par le plus court chemin, de coin en coin, et se laisse pousser si l'un d'eux arrive sur elle.
     Sans passage possible, elle s'efface et traverse. */
  const gonfler = (r, g) => [r[0] - g, r[1] - g, r[2] + g, r[3] + g];
  function coupe(ax, ay, bx, by, r) {
    let t0 = 0, t1 = 1;
    for (const [p, d, a, b] of [[ax, bx - ax, r[0], r[2]], [ay, by - ay, r[1], r[3]]]) {
      if (abs(d) < 1e-6) { if (p <= a || p >= b) return false; continue; }
      const u = (a - p) / d, v = (b - p) / d;
      t0 = max(t0, min(u, v)); t1 = min(t1, max(u, v));
    }
    return t0 < t1;
  }
  function textesVus(y) {
    const vus = nomVu > 0.08 ? [menu, ...cadresNom] : [menu];
    for (const a of ancres) if (a.coin && a.vue > 0.08 && avance >= 1) vus.push(rectAncre(a, cam));
    const visage = ancres[ancres.length - 1]; // le portrait, posé en dernier
    if (visage.vue > 0.08) { const r = contact.r * cam.z, x = ecranX(contact.x), y = ecranY(contact.y); vus.push([x - r * 0.5, y - r * 0.95, x + r * 0.5, y + r * 0.9]); }
    for (const e of escales) for (const r of e.textes) {
      const a = max(r[1] - y, etroit ? bande : -1e4), b = r[3] - y;
      if (b > a && b > -90 && a < H + 90) vus.push([r[0], a, r[2], b]);
    }
    return vus;
  }
  function contourner(textes, x, y, marge) {
    const murs = textes.map((t) => gonfler(t, marge - 3)), loin = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
    const libre = (a, b) => !murs.some((r) => coupe(a[0], a[1], b[0], b[1], r));
    /* Au départ elle peut déjà frôler un texte : sa marge se réduit d'autant. */
    const ici = [vol.x, vol.y], frole = textes.map((t) => gonfler(t, min(marge - 3, versRect(t, vol.x, vol.y) - 1)));
    const part = (q) => !frole.some((r) => coupe(ici[0], ici[1], q[0], q[1], r));
    const noeuds = [[x, y]];
    if (part(noeuds[0])) return noeuds[0];
    for (const t of textes) {
      const [g, h, d, b] = gonfler(t, marge);
      for (const q of [[g, h], [d, h], [d, b], [g, b]]) if (q[0] > marge * 0.6 && q[0] < L - marge * 0.6 && q[1] > -60 && q[1] < H + 60) noeuds.push(q);
    }
    /* Longueur du plus court chemin jusqu'au but, depuis chaque coin. */
    const reste = noeuds.map((_, n) => (n ? Infinity : 0)), vus = new Set();
    for (;;) {
      let i = -1;
      noeuds.forEach((_, n) => { if (!vus.has(n) && reste[n] < (i < 0 ? Infinity : reste[i])) i = n; });
      if (i < 0) break;
      vus.add(i);
      noeuds.forEach((q, n) => { const c = reste[i] + loin(q, noeuds[i]); if (c < reste[n] && libre(q, noeuds[i])) reste[n] = c; });
    }
    let coin = null, cout = Infinity;
    noeuds.forEach((q, n) => { const c = reste[n] + loin(q, ici); if (n && c < cout && part(q)) { cout = c; coin = q; } });
    if (!coin) return null;
    const k = 26 / max(loin(coin, ici), 1); // elle vise un peu après le coin, pour le passer sans ralentir
    return [coin[0] + (coin[0] - ici[0]) * k, coin[1] + (coin[1] - ici[1]) * k];
  }
  function repousser(textes, marge) {
    let dedans = false;
    for (const t of textes) {
      const r = gonfler(t, marge);
      if (vol.x <= r[0] || vol.x >= r[2] || vol.y <= r[1] || vol.y >= r[3]) continue;
      dedans = dedans || versRect(t, vol.x, vol.y) < marge * 0.55;
      const [d, axe, v] = [[vol.x - r[0], 'x', r[0]], [r[2] - vol.x, 'x', r[2]], [vol.y - r[1], 'y', r[1]], [r[3] - vol.y, 'y', r[3]]]
        .filter(([, a, b]) => (a === 'x' ? b > 8 && b < L - 8 : b > -90 && b < H + 90)).sort((a, b) => a[0] - b[0])[0] || [0];
      if (!axe) continue;
      vol[axe] += (v - vol[axe]) * min(1, 26 / max(d, 1));
      if ((v - vol[axe]) * vol[`v${axe}`] < 0) vol[`v${axe}`] *= 0.5;
    }
    return dedans;
  }

  function piloter(dt, t, y) {
    const ou = reperer(y), i = floor(ou), a = escales[i], b = suivante(i), pa = perchoir(a, t), pb = perchoir(b, t), k = seuil(0, 0.72, ou - i);
    const but = melange(TAILLES[a.id] || 1, TAILLES[b.id] || 1, k);
    if (calme) {
      vol.placer(ecranX(pa[0]), ecranY(pa[1])); vol.tourner(-2.4); grandeur = but;
    } else {
      const textes = textesVus(y), marge = taille * grandeur * 0.5;
      const cible = [ecranX(melange(pa[0], pb[0], k)), ecranY(melange(pa[1], pb[1], k))], voie = contourner(textes, ...cible, marge);
      vol.viser(...(voie || cible));
      vol.avancer(dt);
      const couverte = sortie > 0.3 && (voie ? repousser(textes, marge) : textes.some((r) => versRect(r, vol.x, vol.y) < marge * 0.55));
      presence += ((couverte ? 0 : 1) - presence) * (1 - exp(-dt * (couverte ? 16 : 6)));
      grandeur += (but - grandeur) * (1 - exp(-dt * 2.4));
      sortie = min(1, sortie + dt / 1.3);
    }
    const s = taille * grandeur, pose = vol.pose(), c = cote / 2;
    if (calme) Object.assign(pose, { epaule: 0.16, coude: -0.3, torsion: 0, repli: 0, roulis: 0 });
    else pose.logo = 1 - adouci(sortie);
    oo.setTransform(1, 0, 0, 1, 0, 0); oo.clearRect(0, 0, ombre.width, ombre.height);
    oo.scale(ombre.width / cote, ombre.width / cote);
    window.Mouette.dessiner(oo, c, c, s * 0.96, pose, { couleur: [168, 10, 32], relief: 0 });
    ox.setTransform(dprO, 0, 0, dprO, 0, 0);
    ox.clearRect(0, 0, cote, cote);
    ox.imageSmoothingQuality = 'high';
    ox.globalAlpha = 0.36; ox.drawImage(ombre, s * 0.17, s * 0.27, cote, cote); ox.globalAlpha = 1;
    /* Une feuille rouge pliée, avec sa tranche claire en haut à gauche comme tout le reste. */
    window.Mouette.dessiner(ox, c - 0.9, c - 1.1, s, pose, { couleur: [255, 255, 255], relief: 0 });
    window.Mouette.dessiner(ox, c, c, s, pose, { pli: true, relief: 0.62, lumiere: [255, 44, 66] });
    oiseau.style.opacity = presence.toFixed(2);
    oiseau.style.transform = `translate3d(${(vol.x - c).toFixed(1)}px, ${(vol.y - c).toFixed(1)}px, 0)`;
  }

  /* ---------- Pointeur ---------- */
  const souris = { x: 0, y: 0, t: 0 };
  function mouiller(x, y, force, rayon) {
    if (calme || !prete || y > bande) return;
    if (!camEau || camEau.x !== cam.x || camEau.y !== cam.y || camEau.z !== cam.z) { eau.suivre(releve, camEau || cam, cam, L, H); camEau = { ...cam }; }
    eau.choc(x, y, force, rayon);
  }
  let survolEtiquette = -1;
  addEventListener('pointermove', (e) => {
    const dt = max(8, e.timeStamp - souris.t), v = hypot(e.clientX - souris.x, e.clientY - souris.y) / dt;
    souris.x = e.clientX; souris.y = e.clientY; souris.t = e.timeStamp;
    if (v < 8 && v > 0.04) mouiller(e.clientX, e.clientY, borne(v * 0.32, 0.05, 0.42), 1.7);
    if (e.pointerType === 'touch') return;
    vise[0] = (e.clientX / L * 2 - 1) * 1.1; vise[1] = (e.clientY / H * 2 - 1) * 0.8;
    const libre = !e.target.closest('a, button, .fiche, .savoirs'), n = libre ? ileSous(e.clientX, e.clientY) : survolEtiquette;
    racine.classList.toggle('sur-ile', libre && n >= 0);
    if (n !== survol) { survol = n; if (calme) dessinerFixe(); }
  }, { passive: true });
  for (const a of $$('#iles a')) {
    const poser = (v) => () => { survolEtiquette = survol = v; if (calme) dessinerFixe(); }, n = A.ORDRE.indexOf(a.dataset.ile);
    a.addEventListener('pointerenter', poser(n)); a.addEventListener('focus', poser(n));
    a.addEventListener('pointerleave', poser(-1)); a.addEventListener('blur', poser(-1));
  }
  addEventListener('click', (e) => {
    if (e.target.closest('a, button, summary') || String(getSelection())) return;
    const n = e.target.closest('.fiche, .savoirs') ? -1 : ileSous(e.clientX, e.clientY);
    if (n >= 0) { location.hash = A.ORDRE[n]; return; }
    mouiller(e.clientX, e.clientY, 1.9, 2.6);
  });

  const annonce = $('#annonce');
  let fin;
  $('#email').addEventListener('click', async (e) => {
    let ok = true;
    try { await navigator.clipboard.writeText($('#email').textContent); } catch (_) { ok = false; }
    annonce.textContent = ok ? 'Adresse copiée' : 'Copie impossible ici, sélectionnez l’adresse';
    annonce.classList.add('la');
    clearTimeout(fin); fin = setTimeout(() => annonce.classList.remove('la'), 2200);
    if (ok && e.clientX) mouiller(e.clientX, e.clientY, 1.6, 2.6);
  });

  /* ---------- Boucle ---------- */
  /* Bords des trois feuilles de texte : la plus rose arrive la première et repart la dernière. */
  const DEBORD = [66, 32, 0];
  const deplier = (de, vers, t) => DEBORD.map((d, j) => {
    if (!de && !vers) return -140;
    const p = vers ? seuil(0.02 + j * 0.09, 0.56 + j * 0.09, t) : 1 - seuil(0.02 + (2 - j) * 0.09, 0.56 + (2 - j) * 0.09, t);
    return melange(-140, (vers || de) + d, de && vers ? 1 : p);
  });
  function placer(y) {
    position = situer(y);
    const b = etroit ? round(borne(H - y, bandeMin, H)) : H;
    if (b !== bande) {
      bande = b;
      trajet.style.height = `${b}px`;
      /* Le bas ondulé de la carte sort de l'écran à l'accueil ; sous lui, elle ne garde que son ombre. */
      carte.bord = etroit ? b - 9 + 60 * (b - bandeMin) / (H - bandeMin) : 1e5;
      carte.toile.style.clipPath = b < H ? `inset(0 0 ${max(0, H - b - 44)}px 0)` : '';
    }
    const i = floor(position), t = position - i, a = escales[i], c = suivante(i);
    barre.classList.toggle('sur-rouge', !etroit && y + 50 > fondRouge[0] && y + 50 < fondRouge[1]);
    /* Les mots s'effacent en passant sous la barre. En fenêtre, la carte les cache déjà. */
    for (const l of lignes) {
      const v = etroit ? 1 : borne((l.y - y - 40) / 48, 0, 1);
      if (v !== l.vu) l.el.style.opacity = l.vu = v;
    }
    /* En fenêtre, la page monte sous le nom : il s'efface dès les premiers pixels. */
    const vu = 1 - (etroit ? seuil(0.004, 0.062, y / H) : seuil(0.05, 0.3, position));
    if (vu !== nomVu) { nomVu = vu; camVue = null; }
    carte.gauche = deplier(a.voile[0], c.voile[0], t);
    carte.droite = deplier(a.voile[1], c.voile[1], t).map((v) => L - v);
  }
  function peindre() {
    const tourne = abs(regard[0] - regardVu[0]) + abs(regard[1] - regardVu[1]) > 0.002;
    const change = tourne || !camVue || abs(cam.x - camVue.x) * cam.z > 0.02 || abs(cam.y - camVue.y) * cam.z > 0.02 || abs(cam.z / camVue.z - 1) > 0.00004 || position !== camVue.s;
    if (change) {
      suivreAncres(); avancerNom();
      regardVu[0] = regard[0]; regardVu[1] = regard[1];
      camVue = { ...cam, s: position };
      if (prete && eau.eveil) { eau.suivre(releve, camEau || cam, cam, L, H); camEau = { ...cam }; }
    }
    if (!prete || (carte.fixe && !change)) return;
    carte.regard = regard;
    carte.houle(eau);
    carte.peindre(cam, min(H, bande + 44));
  }
  function dessinerFixe() {
    placer(scrollY);
    voyager(1, scrollY);
    cam = viser(position); carte.temps = 9;
    if (prete) eclairer(1);
    peindre();
    if (prete) piloter(0, 1.6, scrollY);
  }

  /* Finesse de la carte. Elle baisse quand les images traînent ET que la puce graphique est en cause : un ordinateur occupé ailleurs
     ralentit aussi les images, mais une carte floue n'y changerait rien. Sans chronomètre graphique, un cran n'est gardé que s'il aide.
     Un écart de plus de 250 ms vient d'une fenêtre couverte ou d'un onglet en veille, pas de la machine. */
  let avant = 0, tourne = 0, depart = 0, comptes = 0, lentes = 0, fluides = 0, baisses = 0, essai = 0;
  function affiner(k) { qualite = borne(qualite * k, 0.5, 1); fluides = 0; if (k < 1) baisses++; regler(); }
  function mesurer(ecart) {
    if (hd || !prete || avant - depart < 2500) return;
    if (ecart > 250) { comptes = lentes = 0; return; }
    comptes++; if (ecart > 26) lentes++;
    if (comptes < 60) return;
    const n = lentes, traine = n > 30;
    comptes = lentes = 0;
    if (carte.chrono) {
      if (traine && carte.duree > 9 && qualite > 0.5) affiner(0.8);
      else if (qualite < 1 && carte.duree < 5) affiner(1.25);
    } else if (essai) {
      if (n > essai * 0.7) { affiner(1.25); baisses = 9; } // le cran n'a rien changé
      essai = 0;
    } else if (traine && qualite > 0.5 && baisses < 4) { essai = n; affiner(0.8); }
    else if (n > 3) fluides = 0;
    else if (qualite < 1 && ++fluides > 8) affiner(1.25);
  }
  function image(t) {
    tourne = requestAnimationFrame(image);
    const ecart = t - avant, dt = borne(ecart / 1000, 0.001, 0.05), y = scrollY;
    avant = t;
    mesurer(ecart);
    placer(y);
    voyager(dt, y);
    const c = viser(position), k = y > plein[0] && y < plein[1] ? 1 : 1 - exp(-dt * 6.5);
    for (const n of [0, 1]) regard[n] += (vise[n] - regard[n]) * (1 - exp(-dt * 5));
    cam.x += (c.x - cam.x) * k; cam.y += (c.y - cam.y) * k; cam.z *= exp(log(c.z / cam.z) * k);
    if (hypot(c.x - cam.x, c.y - cam.y) * cam.z < 0.03 && abs(c.z / cam.z - 1) < 0.0001) cam = c;
    if (prete) {
      carte.temps += dt;
      if (ouverture < 1) { ouverture = min(1, ouverture + dt / 1.7); carte.poser(ouverture); camVue = null; }
      eau.avancer(dt); eclairer(dt);
    }
    peindre();
    if (prete) piloter(dt, t / 1000, y);
  }
  function lancer() {
    if (calme) { dessinerFixe(); return; }
    cancelAnimationFrame(tourne);
    if (document.hidden) return;
    avant = depart = performance.now();
    tourne = requestAnimationFrame(image);
  }
  document.addEventListener('visibilitychange', lancer);
  /* Les vagues ne dérivent que lorsqu'on les voit. */
  new IntersectionObserver(([v]) => vagues.classList.toggle('la', v.isIntersecting), { rootMargin: '20% 0px' }).observe(vagues);
  document.addEventListener('toggle', jauger, true);

  function disposer() {
    composer(); taillerMouette(); escaler(); poserAncres(); jauger();
    bande = 0; placer(scrollY); voyager(0, scrollY); cam = viser(position);
    peindre();
  }
  /* La découpe se fait à côté, dans un ouvrier : la page reste fluide. Là où il est interdit, elle avance ici par petites tranches. */
  const pause = () => new Promise((f) => setTimeout(f)), prochaine = () => new Promise((f) => { requestAnimationFrame(f); setTimeout(f, 120); });
  const attentes = new Map();
  let releveDe = '', grain = null, ouvrier = null, commandes = 0;
  try {
    ouvrier = new Worker('js/ouvrier.js');
    ouvrier.onmessage = ({ data }) => { attentes.get(data.cle).ok(data); attentes.delete(data.cle); };
    ouvrier.onerror = (e) => { e.preventDefault(); ouvrier = null; for (const { non } of attentes.values()) non(e); attentes.clear(); };
  } catch (e) { ouvrier = null; }
  const confier = (travail) => new Promise((ok, non) => {
    if (!ouvrier) { non(new Error('sans ouvrier')); return; }
    const cle = ++commandes;
    attentes.set(cle, { ok, non });
    ouvrier.postMessage({ cle, ...travail });
  });
  async function arpenter() {
    const cle = signature + (carte.fixe ? ' fixe' : '');
    if (releveDe === cle) return;
    releveDe = cle; prete = false; releve = null;
    const cadre = { ...aRelever, fixe: !!carte.fixe };
    let r = null;
    try { ({ releve: r, grain } = await confier({ iles, cadre })); } catch (e) { grain = null; }
    if (cle !== releveDe) return;
    if (!r) {
      const travail = A.relever(iles, cadre);
      for (let t = performance.now(), pas; !r; ) {
        pas = travail.next();
        if (pas.done) r = cadre.fixe ? pas.value : A.emballer(pas.value);
        else if (performance.now() - t > 8) { await pause(); if (cle !== releveDe) return; t = performance.now(); }
      }
      grain = A.papier();
    }
    releve = r;
  }
  /* Les vagues des compétences, une fois la carte en place. */
  let onduler = async () => {
    onduler = null;
    const poser = [[racine, '--grain'], [strates[0], '--rive'], ...strates.map((el) => [el, '--bord'])], d = min(window.devicePixelRatio || 1, 2);
    const poserUn = (n, b) => poser[n][0].style.setProperty(poser[n][1], `url(${URL.createObjectURL(b)})`);
    try { (await confier({ densite: d })).carreaux.forEach((b, n) => poserUn(n, b)); } catch (e) {
      let n = 0;
      for await (const b of A.vagues(d)) { poserUn(n++, b); await pause(); }
    }
  };
  async function preparer() {
    await arpenter();
    const celle = carte;
    try { await compilee; } catch (e) {
      if (!celle.fixe && celle === carte) { carte = secours(); compilee = null; disposer(); return preparer(); }
    }
    if (!releve || prete || celle !== carte) return;
    const r = releve;
    if (carte.releve !== r) await carte.charger(r, grain, prochaine);
    if (r !== releve || prete || celle !== carte) return;
    forcesVues.fill(-1); camVue = camEau = null;
    for (const e of escales) e.postes = poster(e, e.cam);
    prete = true;
    if (!sortie && !calme) {
      const l = $('#logo').getBoundingClientRect();
      vol.placer(l.left + l.width / 2, l.top + l.height / 2); grandeur = 26 / taille;
    }
    if (calme) dessinerFixe();
    onduler?.();
  }

  ouvrir();
  /* À l'ouverture, les feuilles tombent l'une après l'autre. Si la carte tarde trop, les noms des îles n'attendent pas. */
  if (!calme && scrollY < 40 && !carte.fixe) {
    ouverture = 0; carte.poser(0);
    setTimeout(() => { if (!prete) { ouverture = 1; carte.poser(1); camVue = null; } }, 5000);
  }
  disposer();
  racine.classList.remove('attente');
  if (calme) addEventListener('scroll', () => requestAnimationFrame(dessinerFixe), { passive: true });
  lancer();
  preparer();
  document.fonts.ready.then(() => { disposer(); prete = false; preparer(); });

  let attente, larg = L, hauteur = H;
  addEventListener('resize', () => {
    if (racine.clientWidth === larg && etroit && abs(window.innerHeight - hauteur) < 130) return;
    clearTimeout(attente);
    attente = setTimeout(() => { larg = racine.clientWidth; hauteur = window.innerHeight; prete = false; rouvrir(); disposer(); preparer(); }, 80);
  });
})();
