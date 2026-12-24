/* Les vagues de papier des compétences : une feuille par ligne, de la plus haute à la plus profonde.
   Chaque bord est dessiné une fois, avec son ombre, dans un carreau qui se répète ; ensuite il ne fait que glisser.
   Ce fichier sert à la page et à l'ouvrier, qui dessine les carreaux à côté. */
(function () {
  'use strict';
  const A = globalThis.Archipel, { T } = A;
  const PERIODE = 960, HAUT = 150, CREUX = 60; // carreau du bord : largeur, hauteur, ligne moyenne
  A.TEINTES = ['#ffffff', '#fff0f2', '#ffdbe0', '#ffbcc6', '#ff8fa0', '#dd0f29'];
  const ombre = (force) => `rgba(186, 18, 44, ${force})`;

  const toile = (l, h) => (typeof document === 'undefined' ? new OffscreenCanvas(l, h) : Object.assign(document.createElement('canvas'), { width: l, height: h }));
  const emporter = (t) => (t.convertToBlob ? t.convertToBlob() : new Promise((ok) => t.toBlob(ok)));

  /* Le même grain que la carte, en transparence. Les fibres sont couchées dans deux sens et plus ou moins marquées selon l'endroit :
     le motif ne se répète que tous les deux carreaux, et l'œil ne le retrouve pas. */
  let carreau = null;
  function grain() {
    if (carreau) return carreau;
    const G = T * 2, n = A.papier(), fibre = (x, y) => n[((y & T - 1) * T + (x & T - 1)) * 2] / 128 - 1;
    carreau = toile(G, G);
    const c = carreau.getContext('2d'), img = c.createImageData(G, G);
    for (let y = 0, k = 0; y < G; y++) for (let x = 0; x < G; x++, k += 4) {
      const nuage = n[((y >> 1) * T + (x >> 1)) * 2 + 1] / 128 - 1;
      const v = fibre(x, y) * (0.7 + nuage * 1.4) + fibre(x + y >> 1, x - y >> 1) * 0.55;
      img.data.fill(v > 0 ? 255 : 0, k, k + 3);
      img.data[k + 3] = Math.min(1, Math.abs(v)) * (v > 0 ? 40 : 15);
    }
    c.putImageData(img, 0, 0);
    return carreau;
  }

  /* bas : le bord inférieur d'une feuille, qui ombre la suivante. Sinon son bord supérieur, éclairé. */
  function bord(teinte, rang, bas, d) {
    const t = toile(PERIODE * d, HAUT * d), c = t.getContext('2d');
    const w = Math.PI * 2 / PERIODE, y = (x) => CREUX + 15 * Math.sin(w * x + rang * 2.4) + 8.5 * Math.sin(w * 2 * x - rang * 1.7 + 1) + 4 * Math.sin(w * 5 * x + rang * 3.1);
    c.scale(d, d);
    const trace = () => { c.beginPath(); for (let x = -80; x <= PERIODE + 80; x += 4) c.lineTo(x, y(x)); };
    const mur = bas ? -80 : HAUT + 80;
    c.fillStyle = teinte;
    for (const [force, flou, dx, dy] of bas ? [[0.3, 26, 9, 14], [0.34, 5, 2.4, 3.3]] : [[0.2, 30, 0, 0], [0.2, 5, 0, 0]]) {
      c.shadowColor = ombre(force); c.shadowBlur = flou * d; c.shadowOffsetX = dx * d; c.shadowOffsetY = dy * d;
      trace(); c.lineTo(PERIODE + 80, mur); c.lineTo(-80, mur); c.fill();
    }
    c.shadowColor = 'transparent';
    if (!bas) { trace(); c.strokeStyle = 'rgba(255, 255, 255, .9)'; c.lineWidth = 1.4; c.stroke(); }
    c.setTransform(d / 2, 0, 0, d / 2, 0, 0);
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = c.createPattern(grain(), 'repeat'); c.fillRect(0, 0, PERIODE * 2, HAUT * 2);
    return emporter(t);
  }

  /* Tous les carreaux, l'un après l'autre : le grain, le bord du haut, puis le bord du bas de chaque feuille. */
  A.vagues = async function* (d) {
    yield emporter(grain());
    yield bord(A.TEINTES[0], 7, false, d);
    for (const [n, teinte] of A.TEINTES.entries()) yield bord(teinte, n, true, d);
  };
})();
