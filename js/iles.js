/* L'archipel : la forme et la place de chaque île, puis la découpe des feuilles de papier.
   Une forme rend la distance signée au rivage (négative à terre), en unités de carte.
   La découpe est calculée une seule fois ; la carte animée ne fait que la lire. Ce fichier sert à la page et à l'ouvrier qui découpe à côté. */
(function () {
  'use strict';
  const { abs, min, max, cos, sin, floor, sqrt } = Math;
  const borne = (v, a, b) => min(b, max(a, v)), long = (x, y) => sqrt(x * x + y * y);

  /* Bruit de valeur, pour que les côtes ne soient jamais tirées à la règle. */
  const TIRAGE = new Float32Array(65536);
  for (let i = 0; i < 65536; i++) {
    let n = Math.imul(i + 1, 374761393);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    TIRAGE[i] = ((n ^ (n >>> 16)) >>> 0) / 4294967295 - 0.5;
  }
  /* maille : période du bruit, pour une texture qui se répète sans couture. */
  function bruit(x, y, maille = 256) {
    const i = floor(x), j = floor(y), m = maille - 1;
    let a = x - i, b = y - j;
    a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
    const g = i & m, d = (i + 1) & m, h = (j & m) << 8, c = ((j + 1) & m) << 8;
    const p = TIRAGE[h + g], q = TIRAGE[c + g];
    return p + (TIRAGE[h + d] - p) * a + (q + (TIRAGE[c + d] - q) * a - p - (TIRAGE[h + d] - p) * a) * b;
  }

  /* Petites briques de géométrie. */
  const fondre = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
  const pave = (x, y, l, h, r) => {
    const a = abs(x) - l + r, b = abs(y) - h + r;
    return long(max(a, 0), max(b, 0)) + min(max(a, b), 0) - r;
  };
  function polygone(x, y, P) {
    let d = 1e9, dedans = false;
    for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
      const ax = P[i], ay = P[i + 1], ex = P[j] - ax, ey = P[j + 1] - ay, wx = x - ax, wy = y - ay;
      const t = borne((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1);
      const bx = wx - ex * t, by = wy - ey * t;
      d = min(d, bx * bx + by * by);
      if ((ay > y) !== (P[j + 1] > y) && x < ex * wy / ey + ax) dedans = !dedans;
    }
    return dedans ? -sqrt(d) : sqrt(d);
  }

  /* Hyrid : les deux traits du Y de son logo, relevés sur le tracé officiel. */
  const LAMES = [
    [-0.657, -1, -0.715, -0.864, -0.746, -0.719, -0.747, -0.57, -0.719, -0.425, -0.663, -0.287, -0.581, -0.164, -0.477, -0.058, -0.353, 0.024, -0.216, 0.081, -0.164, -0.046, -0.102, -0.167, -0.218, -0.308, -0.31, -0.467, -0.375, -0.638, -0.411, -0.817, -0.418, -1],
    [-0.135, 1, 0.23, 1, 0.23, 0.663, 0.243, 0.49, 0.282, 0.322, 0.346, 0.162, 0.434, 0.013, 0.543, -0.12, 0.639, -0.245, 0.707, -0.388, 0.744, -0.542, 0.747, -0.699, 0.718, -0.855, 0.657, -1, 0.418, -1, 0.409, -0.802, 0.366, -0.608, 0.289, -0.426, 0.181, -0.259, 0.07, -0.095, -0.018, 0.083, -0.083, 0.27, -0.122, 0.465, -0.135, 0.663],
  ].map((l) => l.map((v) => v * 104));

  /* r : rayon englobant. cote : rudesse de la côte. */
  const FORMES = {
    hyrid: { r: 120, cote: 0.3, f: (x, y) => min(polygone(x, y, LAMES[0]), polygone(x, y, LAMES[1])) - 1.5 },
    /* Un haltère : deux paires de disques, un isthme pour la barre. */
    ironeo: {
      r: 126, cote: 0.42, f: (x, y) => {
        const a = abs(x);
        return fondre(fondre(pave(x, y, 119, 8, 6), pave(a - 58, y, 16, 61, 11), 14), pave(a - 92, y, 12.5, 42, 9), 7);
      },
    },
    /* Le koala du logo : les oreilles et un récif dessinent la tête, le nez est l'îlot central. */
    koacheo: {
      r: 108, cote: 0.3, f: (x, y) => {
        const a = abs(x);
        const face = fondre(fondre(long(a - 33, y + 6) - 40, long(x, y - 9) - 62, 10), long(x, y + 14) - 38, 10);
        const oreille = max(long(a - 58, y + 28) - 49, 4 - face);
        const recif = max(abs(face + 1.5) - 2.6, 13 - a, -14 - y);
        const nez = pave(x, y - 17, 14, 23, 13.5);
        const oeil = max(abs(long(a - 36, y - 7) - 13) - 3.4, y - 7);
        return min(oreille, recif, nez, oeil);
      },
    },
    /* CEA : un atoll, comme les anneaux de diffraction autour d'une bactérie. */
    cea: { r: 80, cote: 0.4, f: (x, y) => { const r = long(x, y); return min(r - 13, abs(r - 34) - 6.4, abs(r - 62) - 8.2); } },
  };

  /* Place des îles, en arc : le CEA à part, les trois produits d'Hyrid serrés les uns contre les autres.
     [x, y, échelle, rotation]. En portrait, x et y sont des fractions de la zone libre ;
     en paysage, seul x s'étire avec la largeur de l'écran. */
  const PLACES = {
    large: { hyrid: [150, 34, 1.3, 0.06], ironeo: [462, 214, 1.26, -0.5], koacheo: [424, -196, 1.22, 0.14], cea: [-385, -240, 0.96, 0] },
    haut: { hyrid: [-0.3, 0.1, 1.06, 0.06], ironeo: [0.42, 0.6, 0.98, -0.5], koacheo: [0.46, -0.36, 1, 0.14], cea: [-0.58, -0.68, 0.84, 0] },
  };
  /* Terres sans nom, jusqu'au-delà de l'écran : [x, y, rayon, étirement, angle]. */
  const TERRES = {
    large: [
      [-262, -276, 13, 1.5, 0.3], [-160, -222, 19, 1.7, 0.5], [600, -58, 15, 1.6, 1.1], [312, 372, 12, 1.6, -0.3],
      [772, 424, 118, 1.3, -0.6], [38, -508, 104, 1.6, 0.1], [-918, -6, 15, 1.6, -0.4], [-1048, 420, 128, 1.4, 0.5],
    ],
    haut: [[-0.12, -0.8, 13, 1.5, 0.3], [-0.36, -0.34, 11, 1.5, 0.9], [-0.78, 0.5, 15, 1.6, 0.6], [1.12, -0.86, 96, 1.4, 0.5]],
  };
  const ORDRE = ['hyrid', 'ironeo', 'koacheo', 'cea'];

  /* n : rang de la force lue par la carte. Les terres sans nom partagent la dernière. */
  function placer(disposition, kx, ky, taille = 1) {
    const poser = ([x, y, e, a], reste) => ({ x: x * kx, y: y * ky, e, a, c: cos(a), s: sin(a), ...reste });
    return [
      ...ORDRE.map((id, n) => { const p = PLACES[disposition][id], e = p[2] * taille; return poser([p[0], p[1], e, p[3]], { id, n, r: FORMES[id].r * e }); }),
      ...TERRES[disposition].map(([x, y, t, k, a], n) => poser([x, y, 1, a], { terre: t * taille, k, g: n * 17.3, n: ORDRE.length + 1, r: t * taille * k * 1.5 })),
    ];
  }

  /* Distance à une île, côte comprise : le point est déplacé par un bruit lent, puis grignoté par un bruit fin. */
  function rivage(ile, x, y) {
    if (ile.terre) {
      const t = ile.terre, f = 1 / (9 + t * 0.62), k = t * 0.95;
      const u = x - ile.x + k * bruit(x * f + ile.g, y * f), v = y - ile.y + k * bruit(x * f + 90, y * f + ile.g);
      const d = (long((u * ile.c + v * ile.s) / ile.k, v * ile.c - u * ile.s) - t) * (1 + 0.5 * (ile.k - 1));
      return d > 40 ? d : d + Math.exp(-max(d, 0) / 9) * min(1, t / 16) * (4 * bruit(x / 13, y / 13) + 2 * bruit(x / 5.2 + 7, y / 5.2));
    }
    const F = FORMES[ile.id];
    const u = (x - ile.x) / ile.e + 13 * F.cote * bruit(x / 43, y / 43), v = (y - ile.y) / ile.e + 13 * F.cote * bruit(x / 43 + 91, y / 43 - 37);
    const d = F.f(u * ile.c + v * ile.s, v * ile.c - u * ile.s) * ile.e;
    return d > 40 ? d : d + F.cote * Math.exp(-max(d, 0) / 9) * (5 * bruit(x / 13, y / 13) + 2.4 * bruit(x / 5.2 + 7, y / 5.2));
  }

  /* Les boucles lourdes sont de petites fonctions appelées rangée par rangée : le navigateur les accélère, et la page respire entre deux lots. */
  function* rangees(n, lot, f) { for (let j = 0; j < n; j++) { f(j); if (j % lot === lot - 1) yield; } }

  /* Moyenne glissante d'une rangée, puis d'une colonne à la fois. */
  function glisser(a, b, o, nx, q, k) {
    const f = o + nx - 1;
    let v = a[o] * q;
    for (let i = 0; i <= q; i++) v += a[min(o + i, f)];
    for (let i = o; i <= f; i++) { const devant = i + q + 1, derriere = i - q; b[i] = v * k; v += a[devant > f ? f : devant] - a[derriere < o ? o : derriere]; }
  }
  function tomber(a, b, s, j, nx, ny, q, k) {
    const o = j * nx, plus = min(j + q + 1, ny - 1) * nx, moins = max(j - q, 0) * nx;
    for (let i = 0; i < nx; i++) { a[o + i] = s[i] * k; s[i] += b[plus + i] - b[moins + i]; }
  }
  /* Flou en place : trois moyennes glissantes par direction, très proches d'une gaussienne. */
  function* flouter(a, nx, ny, sigma) {
    const b = new Float32Array(a.length), demi = (sqrt(4 * sigma * sigma + 1) - 1) / 2;
    for (const q of [demi - 0.34, demi, demi + 0.34].map(Math.round)) {
      if (q < 1) continue;
      const k = 1 / (2 * q + 1), s = new Float64Array(nx);
      yield* rangees(ny, 240, (j) => glisser(a, b, j * nx, nx, q, k));
      for (let j = -q; j <= q; j++) for (let i = 0, o = borne(j, 0, ny - 1) * nx; i < nx; i++) s[i] += b[o + i];
      yield* rangees(ny, 240, (j) => tomber(a, b, s, j, nx, ny, q, k));
    }
    return a;
  }

  /* Bouche les petits trous et retire les confettis d'une feuille : des ciseaux ne les feraient pas. */
  function* nettoyer(d, nx, ny, mini) {
    const N = d.length, file = new Int32Array(N), vu = new Uint8Array(N);
    const suivre = (depart, debut, dehors) => {
      let fin = debut;
      const prendre = (n) => { if (!vu[n] && d[n] > 0 === dehors) { vu[n] = 1; file[fin++] = n; } };
      prendre(depart);
      for (let t = debut; t < fin; t++) {
        const c = file[t], i = c % nx;
        if (i < nx - 1) prendre(c + 1);
        if (i) prendre(c - 1);
        if (c + nx < N) prendre(c + nx);
        if (c >= nx) prendre(c - nx);
      }
      return fin;
    };
    for (let k = 0, fin = 0; k < N; k++) {
      if (vu[k]) continue;
      const debut = fin, dehors = d[k] > 0;
      fin = suivre(k, debut, dehors);
      if (fin - debut < mini) {
        const plein = dehors ? -PORTEE : PORTEE;
        for (let t = debut; t < fin; t++) {
          const c = file[t], i = c % nx, j = c / nx | 0;
          for (let y = max(0, j - 1); y <= min(ny - 1, j + 1); y++) for (let x = max(0, i - 1); x <= min(nx - 1, i + 1); x++) d[y * nx + x] = plein;
        }
      }
      yield;
    }
  }

  /* Le croisement du bord le plus proche de chaque point, quand il passe entre lui et un voisin. */
  function croiser(d, vx, vy, j, nx, ny) {
    for (let i = 0, k = j * nx; i < nx; i++, k++) {
      const v = d[k], s = v > 0, m = abs(v);
      let a = 0, b = 0, la = false, lb = false;
      if (i < nx - 1 && d[k + 1] > 0 !== s) { a = m / (m + abs(d[k + 1])); la = true; }
      if (i && d[k - 1] > 0 !== s) { const u = m / (m + abs(d[k - 1])); if (!la || u < a) a = -u; la = true; }
      if (j < ny - 1 && d[k + nx] > 0 !== s) { b = m / (m + abs(d[k + nx])); lb = true; }
      if (j && d[k - nx] > 0 !== s) { const u = m / (m + abs(d[k - nx])); if (!lb || u < b) b = -u; lb = true; }
      if (la && lb) { const q = a * a + b * b || 1; vx[k] = a * b * b / q; vy[k] = b * a * a / q; } else if (la) { vx[k] = a; vy[k] = 0; } else if (lb) { vx[k] = 0; vy[k] = b; }
    }
  }
  /* Une rangée apprend de la précédente (dy vaut -1 en descendant, 1 en remontant), puis de ses voisins de gauche et de droite. */
  function propager(vx, vy, j, nx, dy) {
    const o = j * nx, v = dy * nx;
    for (let i = 0, k = o; i < nx; i++, k++) {
      let x = vx[k], y = vy[k], m = x * x + y * y, a = vx[k + v], b = vy[k + v] + dy, c = a * a + b * b;
      if (c < m) { x = a; y = b; m = c; }
      if (i) {
        a = vx[k + v - 1] - 1; b = vy[k + v - 1] + dy; c = a * a + b * b;
        if (c < m) { x = a; y = b; m = c; }
        a = vx[k - 1] - 1; b = vy[k - 1]; c = a * a + b * b;
        if (c < m) { x = a; y = b; m = c; }
      }
      if (i < nx - 1) {
        a = vx[k + v + 1] + 1; b = vy[k + v + 1] + dy; c = a * a + b * b;
        if (c < m) { x = a; y = b; m = c; }
      }
      vx[k] = x; vy[k] = y;
    }
    for (let k = o + nx - 2; k >= o; k--) {
      const x = vx[k], y = vy[k], a = vx[k + 1] + 1, b = vy[k + 1];
      if (a * a + b * b < x * x + y * y) { vx[k] = a; vy[k] = b; }
    }
  }
  /* Vraie distance au bord, mesurée depuis ses croisements avec la grille puis propagée de proche en proche :
     une feuille qui avance ou recule de quelques unités garde une découpe nette. */
  function* mesurer(d, nx, ny, pas) {
    const vx = new Float32Array(d.length).fill(1e3), vy = new Float32Array(d.length).fill(1e3);
    yield* rangees(ny, 120, (j) => croiser(d, vx, vy, j, nx, ny));
    yield* rangees(ny - 1, 60, (j) => propager(vx, vy, j + 1, nx, -1));
    yield* rangees(ny - 1, 60, (j) => propager(vx, vy, ny - 2 - j, nx, 1));
    yield* rangees(ny, 240, (j) => { for (let k = j * nx, f = k + nx; k < f; k++) { const r = min(PORTEE, pas * sqrt(vx[k] * vx[k] + vy[k] * vy[k])); d[k] = d[k] > 0 ? r : -r; } });
  }

  /* Les feuilles de la mer, de la plus basse à la plus haute : [profondeur de leur bord, arrondi des ciseaux]. */
  const FEUILLES = [[146, 5], [96, 5], [60, 5], [31, 3.5]], PORTEE = 30;
  /* LOIN : flou de l'ombre portée, en unités de carte. L'ombre de contact se lit directement dans la distance au bord. */
  const LOIN = 8.5;
  /* DOUX : portée de la réunion des îles pour la profondeur ; les feuilles se rejoignent entre voisines, sans pli. */
  const DOUX = 34;

  /* Découpe : les côtes au pas le plus fin, les feuilles deux fois plus lâches, car leurs bords sont tout en rondeur.
     Rend la main entre deux tranches. etiquettes : [x, y, demi-largeur] des noms d'îles. La feuille du dessus s'étend sous chacun, aucun bord ne le coupe. */
  function* relever(iles, { x0, y0, largeur, hauteur, pas, etiquettes = [], mini = 1500 }) {
    const nx = 2 * Math.ceil((largeur / pas + 1) / 2), ny = 2 * Math.ceil((hauteur / pas + 1) / 2), N = nx * ny;
    const G = max(2, Math.round(10 / pas)), gx = Math.ceil(nx / G) + 2, gy = Math.ceil(ny / G) + 2;
    const gros = new Map(), quelle = new Uint8Array(gx * gy), somme = new Float32Array(gx * gy);
    const groupes = [iles.filter((i) => !i.terre), iles.filter((i) => i.terre)], larges = groupes.map(() => new Float32Array(gx * gy).fill(1e9));
    const semer = (ile, large, nommee) => {
      const g = new Float32Array(gx * gy);
      for (let j = 0, k = 0; j < gy; j++) for (let i = 0; i < gx; i++, k++) {
        const x = x0 + i * G * pas, y = y0 + j * G * pas, loin = long(x - ile.x, y - ile.y) - ile.r;
        const t = borne((loin - 90) / 90, 0, 1);
        g[k] = t === 1 ? loin : loin * t + rivage(ile, x, y) * (1 - t);
        somme[k] += Math.exp(-g[k] / DOUX);
        if (g[k] < large[k]) { large[k] = g[k]; if (nommee) quelle[k] = ile.n; }
      }
      return g;
    };
    for (const [n, groupe] of groupes.entries()) for (const ile of groupe) { gros.set(ile, semer(ile, larges[n], !n)); yield; }
    const lire = (g, q, a, b) => (g[q] * (1 - a) + g[q + 1] * a) * (1 - b) + (g[q + gx] * (1 - a) + g[q + gx + 1] * a) * b;
    /* Côtes : les îles nommées d'un côté, les terres sans nom de l'autre. */
    const cotes = [];
    for (const [n, groupe] of groupes.entries()) {
      const champ = new Float32Array(N), large = larges[n];
      yield* rangees(ny, 100, (j) => {
        const gj = j / G | 0, b = j / G - gj;
        for (let i = 0, k = j * nx; i < nx; i++, k++) { const gi = i / G | 0; champ[k] = lire(large, gj * gx + gi, i / G - gi, b); }
      });
      for (const ile of groupe) {
        const m = ile.r + 16, sien = gros.get(ile);
        const ia = max(0, floor((ile.x - m - x0) / pas)), ib = min(nx - 1, Math.ceil((ile.x + m - x0) / pas));
        const ja = max(0, floor((ile.y - m - y0) / pas)), jb = min(ny - 1, Math.ceil((ile.y + m - y0) / pas));
        const voisines = groupe.filter((v) => v !== ile && long(v.x - ile.x, v.y - ile.y) < v.r + m * 2.2).map((v) => gros.get(v));
        yield* rangees(max(0, jb - ja + 1), 20, (r) => {
          const j = ja + r, gj = j / G | 0, b = j / G - gj, y = y0 + j * pas;
          for (let i = ia; i <= ib; i++) {
            const gi = i / G | 0, a = i / G - gi, q = gj * gx + gi;
            if (abs(lire(sien, q, a, b)) > 16) continue;
            let d = rivage(ile, x0 + i * pas, y);
            for (let v = 0; v < voisines.length; v++) d = min(d, lire(voisines[v], q, a, b));
            champ[j * nx + i] = d;
          }
        });
        yield;
      }
      cotes.push(champ);
    }
    const champ = new Float32Array(N), [noms, terres] = cotes;
    yield* rangees(ny, 300, (j) => { for (let k = j * nx, f = k + nx; k < f; k++) champ[k] = noms[k] < terres[k] ? noms[k] : terres[k]; });

    /* Profondeur : la distance au rivage, creusée et comblée par un relief lent. Les feuilles ne copient plus la côte.
       La réunion des îles est lue en bicubique : sans cela, les découpes auraient les coins de la grille. */
    const mx = nx >> 1, my = ny >> 1, M = mx * my, large = pas * 2, xm = x0 + pas / 2, ym = y0 + pas / 2;
    const fond = new Float32Array(M), rangee = new Float32Array(gx);
    const axe = (n, limite) => Array.from({ length: n }, (_, i) => {
      const u = (2 * i + 0.5) / G, q = floor(u), f = u - q, g = 1 - f;
      return [max(q - 1, 0), q, q + 1, min(q + 2, limite - 1), g ** 3 / 6, (4 - 6 * f * f + 3 * f ** 3) / 6, (4 - 6 * g * g + 3 * g ** 3) / 6, f ** 3 / 6];
    });
    const colonnes = axe(mx, gx), lignes = axe(my, gy);
    for (let k = 0; k < somme.length; k++) somme[k] = -DOUX * Math.log(max(somme[k], 1e-30));
    yield* rangees(my, 30, (j) => {
      const y = ym + j * large, v = lignes[j], h0 = v[0] * gx, h1 = v[1] * gx, h2 = v[2] * gx, h3 = v[3] * gx;
      for (let i = 0; i < gx; i++) rangee[i] = v[4] * somme[h0 + i] + v[5] * somme[h1 + i] + v[6] * somme[h2 + i] + v[7] * somme[h3 + i];
      for (let i = 0, k = j * mx, p = 2 * j * nx; i < mx; i++, k++, p += 2) {
        const c = (champ[p] + champ[p + 1] + champ[p + nx] + champ[p + nx + 1]) / 4;
        if (c <= 0) { fond[k] = c; continue; }
        const x = xm + i * large, w = colonnes[i], s = w[4] * rangee[w[0]] + w[5] * rangee[w[1]] + w[6] * rangee[w[2]] + w[7] * rangee[w[3]];
        const u = borne((c - 6) / 34, 0, 1), d = c + (max(s, 0) - c) * u, t = borne((d - 4) / 106, 0, 1);
        fond[k] = d * (1 + 0.85 * bruit(x / 190, y / 190) + 0.4 * bruit(x / 71 + 40, y / 71))
          + t * t * (3 - 2 * t) * (130 * bruit(x / 160 + 80, y / 160 + 9) + 44 * bruit(x / 62, y / 62 + 60) + 12 * bruit(x / 27 + 20, y / 27));
      }
    });
    for (const [cx, cy, l] of etiquettes) {
      const m = l + 96, ia = max(0, floor((cx - m - xm) / large)), ib = min(mx - 1, Math.ceil((cx + m - xm) / large));
      for (let j = max(0, floor((cy - 98 - ym) / large)); j <= min(my - 1, Math.ceil((cy + 98 - ym) / large)); j++) for (let i = ia; i <= ib; i++) {
        const x = xm + i * large, y = ym + j * large, dx = max(abs(x - cx) - l, 0), dy = max(abs(y - cy) - 2, 0);
        const w = borne(1 - (long(dx, dy) * (1 + 0.9 * bruit(x / 24 + 11, y / 24 + 5)) - 12) / 58, 0, 1), t = w * w * (3 - 2 * w), k = j * mx + i;
        if (t && fond[k] > 20) fond[k] += (20 - fond[k]) * t;
      }
      yield;
    }

    /* Les quatre feuilles : écart à leur bord, puis leur ombre portée, floutée d'avance. */
    const feuilles = new Float32Array(M * 4), loin = new Uint8Array(M * 4), loinT = new Uint8Array(M * 2), d = new Float32Array(M), voile = new Float32Array(M);
    const ranger = (vers, n, canaux) => { for (let k = 0; k < M; k++) vers[k * canaux + n] = voile[k] * 255 + 0.5; };
    let doux = null, arrondi = 0;
    for (const [n, [bord, rond]] of FEUILLES.entries()) {
      if (rond !== arrondi) { doux = fond.slice(); arrondi = rond; yield* flouter(doux, mx, my, rond / large); }
      yield* rangees(my, 120, (j) => {
        const h = j ? -mx : 0, b = j < my - 1 ? mx : 0;
        for (let i = 0, k = j * mx; i < mx; i++, k++) {
          const gg = (doux[k + (i < mx - 1 ? 1 : 0)] - doux[k - (i ? 1 : 0)]) / (2 * large), gh = (doux[k + b] - doux[k + h]) / (2 * large);
          d[k] = borne((doux[k] - bord) / max(sqrt(gg * gg + gh * gh), 1e-3), -PORTEE, PORTEE);
        }
      });
      yield* nettoyer(d, mx, my, mini / large / large);
      yield* mesurer(d, mx, my, large);
      yield* rangees(my, 240, (j) => { for (let k = j * mx, f = k + mx; k < f; k++) { feuilles[k * 4 + n] = d[k]; voile[k] = borne(0.5 - d[k] / large, 0, 1); } });
      yield* flouter(voile, mx, my, LOIN / large);
      ranger(loin, n, 4);
      yield;
    }
    for (const [n, cote] of cotes.entries()) {
      const plein = (k) => borne(0.5 - cote[k] / pas, 0, 1);
      yield* rangees(my, 120, (j) => { for (let i = 0, k = j * mx, p = 2 * j * nx; i < mx; i++, k++, p += 2) voile[k] = (plein(p) + plein(p + 1) + plein(p + nx) + plein(p + nx + 1)) / 4; });
      yield* flouter(voile, mx, my, LOIN / large);
      ranger(loinT, n, 2);
      yield;
    }
    return { champ, noms, terres, feuilles, loin, loinT, mx, my, nx, ny, x0, y0, pas, quelle, gx, gy, maille: G * pas };
  }

  /* Un carreau de papier qui se répète sans couture : des fibres couchées dans un canal, des nuages dans l'autre. */
  const T = 256;
  let carreau = null;
  function papier() {
    if (carreau) return carreau;
    const alea = () => { const a = new Float32Array(T * T); for (let i = 0; i < a.length; i++) a[i] = Math.random() - 0.5; return a; };
    const flou = (a, rx, ry) => {
      const b = new Float32Array(a.length);
      for (let tour = 0; tour < 2; tour++) {
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let s = 0; for (let q = -rx; q <= rx; q++) s += a[y * T + ((x + q) & 255)]; b[y * T + x] = s; }
        for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let s = 0; for (let q = -ry; q <= ry; q++) s += b[((y + q) & 255) * T + x]; a[y * T + x] = s; }
      }
      let e = 0; for (const v of a) e += v * v;
      e = sqrt(e / a.length); return a.map((v) => v / e);
    };
    const fin = flou(alea(), 1, 1), debout = flou(alea(), 1, 4), nuage = flou(alea(), 7, 7);
    carreau = new Uint8Array(T * T * 2);
    for (let k = 0; k < T * T; k++) {
      carreau[k * 2] = borne(128 + 34 * (fin[k] * 0.5 + debout[k] * 0.52), 0, 255);
      carreau[k * 2 + 1] = borne(128 + 30 * nuage[k], 0, 255);
    }
    return carreau;
  }

  /* Nombres courts, ceux de la puce graphique : rien à convertir au moment de l'envoi. */
  function raccourcir(source, vers, n, canaux) {
    const bits = new Int32Array(source.buffer, source.byteOffset, source.length);
    for (let k = 0, o = n; k < bits.length; k++, o += canaux) {
      const b = bits[k], s = b >> 16 & 32768, e = (b >> 23 & 255) - 112;
      vers[o] = e <= 0 ? s : e > 30 ? s | 31743 : s | e << 10 | b >> 13 & 1023;
    }
    return vers;
  }
  function emballer({ noms, terres, feuilles, ...releve }) {
    const cotes = new Uint16Array(noms.length * 2);
    raccourcir(noms, cotes, 0, 2); raccourcir(terres, cotes, 1, 2);
    return { ...releve, cotes, feuilles: raccourcir(feuilles, new Uint16Array(feuilles.length), 0, 1) };
  }

  globalThis.Archipel = { placer, relever, emballer, papier, T, ORDRE };
})();
