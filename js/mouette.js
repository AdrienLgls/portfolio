/* La mouette du logo, articulée en 3D.
   La silhouette d'origine est découpée en trois pièces (aile droite, corps, aile gauche)
   exprimées dans le repère de l'oiseau : u vers la tête, s vers le bout de l'aile droite.
   Les ailes plient le long de l'envergure, puis l'ensemble est orienté et projeté.
   La pose « logo » redonne exactement le dessin d'origine. Aucune dépendance. */
(function (g) {
  'use strict';

  const PIECES = {
    droite: [-80.8,44,-74.9,56.7,-69.3,73.3,-64,94.1,-58.7,114.9,-53.5,135.8,-47.8,155.3,-42,172.2,-36.1,189.1,-30.2,206.1,-24.4,223,-18.5,239.9,-12.9,256.9,-7.4,273.9,-3.7,287.3,0.1,300.6,3.5,318.9,3.8,324.1,3,333.8,1.1,345.1,-0.9,356.4,-4,370.3,-7.2,384.2,-11.6,402.2,-16,420.1,-20.4,438,-24.8,456,-29.2,473.9,-31.8,486.3,-34.4,498.6,-37.4,516.7,-38.8,534.3,-37.6,544.7,-36.1,548.8,-33.9,552,-31.2,553.8,-28.4,554.1,-23.9,552.4,-19,548.2,-6.6,534.9,5.8,521.6,17.1,508.4,28.4,495.2,39.8,482,51.1,468.8,60.2,457,69.4,445.2,78.5,433.4,89.1,418,99.8,402.6,107.8,389.2,115.8,375.8,121.4,364.2,127,352.5,131.4,340.4,133.8,331.3,134.9,322.2,134.6,314.2,132.8,302.2,129.5,288.9,124.5,274,119.6,259.1,112.4,239.9,105.3,220.8,98.1,201.7,91,182.6,87.4,171.6,83.9,160.7,81,149.9,78.2,139.1,74.3,118.3,72.8,102.3,73.3,83.1,74.1,76.8,75.5,71.9,77.8,67.7,81,64.1,85,61.5,90.9,59.2,103.4,57.3,118.6,57,133.8,56.8,147.7,55.2,153.4,53.7,159.7,51,164.8,48,169.6,44,148.7,44,127.9,44,107,44,86.2,44,65.3,44,44.4,44,23.6,44,2.7,44,-18.2,44,-39,44,-59.9,44],
    corps: [226.2,-24.1,214.4,-22.3,189.9,-14.9,172.4,-11.3,163.7,-10.4,155.4,-10.2,139.6,-11.9,128.6,-14.6,117.3,-18.5,85.4,-32.4,88.6,-50,49.9,-50,11.2,-50,-27.5,-50,-66.2,-50,-72.6,-45.7,-79.1,-43.2,-86.2,-41.8,-93.9,-41.3,-102.1,-41.7,-113.5,-43.3,-125.4,-46,-139.8,-50,-171.1,-50,-202.3,-50,-233.6,-50,-237.6,-34.5,-240.5,-17.9,-242.5,0.2,-242.6,13.2,-240.8,21.5,-239.4,23.9,-237.5,25,-222.4,25.3,-188.3,22.3,-164.6,21.5,-141.3,22.9,-119.5,26.6,-102.5,31,-86.7,36.3,-81.4,42.9,-77.6,50,-37.8,50,2.1,50,42,50,81.8,50,121.7,50,161.6,50,168.8,44.8,174,38.6,177,32.9,183.1,17.2,188.3,9.3,196.5,2,211.1,-6.8,217,-11.2,222.3,-17],
    gauche: [87.4,-44,90.6,-56.7,93.7,-69.5,98.7,-83.6,103.6,-97.7,110.4,-112.9,117.1,-128.1,124.2,-142.1,131.2,-156.1,138.2,-170.1,144,-184.8,146.3,-194.7,146.7,-203.8,145.8,-214.1,143.6,-225.6,140.3,-237.9,134.3,-255.7,127.3,-272.5,120.2,-289.3,113.5,-302.8,106.8,-316.3,100.1,-329.7,90.8,-346.3,81.5,-362.9,72.2,-379.5,61.4,-396.9,50.7,-414.2,39.9,-431.6,32.2,-443.2,24.5,-454.8,16.5,-466,8.4,-477.3,-2.4,-491.2,-10.8,-500.3,-16.4,-504.4,-18.8,-505.2,-21.3,-505.2,-23.9,-503.8,-26.2,-500.8,-28.2,-495.4,-29.2,-490,-29.9,-477.2,-28.6,-457.4,-27,-445.8,-25.4,-434.3,-23,-421.5,-20.7,-408.7,-16.7,-390,-12.7,-371.3,-8.7,-352.6,-4.7,-334,-0.7,-315.3,2.3,-299.7,5.3,-284.2,7.6,-268.3,9.8,-252.4,10.6,-240.8,10.5,-230.6,9.3,-220.4,6.6,-208.7,2.9,-196.2,-2.6,-181,-7.7,-168.8,-12.8,-156.6,-20.7,-139.4,-28.6,-122.3,-36.5,-105.2,-42.7,-90.8,-48.9,-76.4,-55.3,-64,-61.9,-54.5,-68.7,-48.1,-76.7,-44,-96.8,-44,-116.9,-44,-137.6,-49.3,-155.1,-54.8,-172.5,-60.3,-190,-65.9,-202.2,-68.6,-210.7,-69.4,-219.4,-68.3,-223.1,-66.6,-226.2,-64,-229,-60.4,-231.3,-56.2,-235.3,-44,-213.8,-44,-192.3,-44,-170.8,-44,-149.3,-44,-127.7,-44,-106.2,-44,-84.7,-44,-63.2,-44,-41.7,-44,-20.2,-44,1.3,-44,22.8,-44,44.4,-44,65.9,-44],
  };

  const LONGUEUR = 1.129;
  const ENVERGURE = 1.161;
  const EMPLANTURE = 50;
  const PAS = 48;
  const PORTEE = 520;
  const HAUTEUR_LOGO = 840;

  const melange = (a, b, t) => a + (b - a) * t;
  const borne = (v, min, max) => Math.min(max, Math.max(min, v));
  const lisse = (a, b, v) => {
    const t = borne((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* Repère d'orientation : colonnes = aile droite, avant, dessus.
     Écran : x à droite, y vers le haut, z vers le spectateur. */
  const LOGO = (() => {
    const s = [0.683 / ENVERGURE, 0.78 / ENVERGURE, 0.5233 / ENVERGURE];
    const f = [-0.8996 / LONGUEUR, 0.4367 / LONGUEUR, 0.5233 / LONGUEUR];
    const u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
    return { s, f, u };
  })();

  function orienter({ cap = 0, tangage = 0, roulis = 0, vue = 0.5 }) {
    const cc = Math.cos(cap), sc = Math.sin(cap);
    const ct = Math.cos(tangage), st = Math.sin(tangage);
    const cr = Math.cos(roulis), sr = Math.sin(roulis);
    const ce = Math.cos(vue), se = Math.sin(vue);
    const camera = (x, y, z) => [x, y * ce - z * se, y * se + z * ce];
    const dx = -st * cc, dy = ct, dz = -st * sc;
    return {
      f: camera(ct * cc, st, ct * sc),
      s: camera(cr * -sc - sr * dx, -sr * dy, cr * cc - sr * dz),
      u: camera(sr * -sc + cr * dx, cr * dy, sr * cc + cr * dz),
    };
  }

  const produit = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function versQuaternion(b) {
    const m00 = b.s[0], m10 = b.s[1], m20 = b.s[2];
    const m01 = b.f[0], m11 = b.f[1], m21 = b.f[2];
    const m02 = b.u[0], m12 = b.u[1], m22 = b.u[2];
    const tr = m00 + m11 + m22;
    let q;
    if (tr > 0) {
      const k = Math.sqrt(tr + 1) * 2;
      q = [(m21 - m12) / k, (m02 - m20) / k, (m10 - m01) / k, k / 4];
    } else if (m00 > m11 && m00 > m22) {
      const k = Math.sqrt(1 + m00 - m11 - m22) * 2;
      q = [k / 4, (m01 + m10) / k, (m02 + m20) / k, (m21 - m12) / k];
    } else if (m11 > m22) {
      const k = Math.sqrt(1 + m11 - m00 - m22) * 2;
      q = [(m01 + m10) / k, k / 4, (m12 + m21) / k, (m02 - m20) / k];
    } else {
      const k = Math.sqrt(1 + m22 - m00 - m11) * 2;
      q = [(m02 + m20) / k, (m12 + m21) / k, k / 4, (m10 - m01) / k];
    }
    return q;
  }
  function depuisQuaternion([x, y, z, w]) {
    return {
      s: [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
      f: [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
      u: [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
    };
  }
  const Q_LOGO = versQuaternion(LOGO);
  function interpoler(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const signe = d < 0 ? -1 : 1;
    d = Math.abs(d);
    let ka, kb;
    if (d > 0.9995) {
      ka = 1 - t; kb = t;
    } else {
      const o = Math.acos(d), so = Math.sin(o);
      ka = Math.sin((1 - t) * o) / so; kb = Math.sin(t * o) / so;
    }
    const q = a.map((v, i) => v * ka + b[i] * kb * signe);
    const n = Math.hypot(...q);
    return q.map((v) => v / n);
  }

  /* Pliure de l'aile : angle à l'épaule puis au coude, intégré le long de l'envergure. */
  function profil(epaule, coude) {
    const y = new Float32Array(PAS + 1), z = new Float32Array(PAS + 1), a = new Float32Array(PAS + 1);
    const pas = PORTEE / PAS;
    for (let i = 1; i <= PAS; i++) {
      const d = (i - 0.5) * pas;
      const angle = epaule * lisse(0, 110, d) + coude * lisse(130, 330, d);
      a[i] = angle;
      y[i] = y[i - 1] + Math.cos(angle) * pas;
      z[i] = z[i - 1] + Math.sin(angle) * pas;
    }
    return { y, z, a };
  }

  const nuance = (c, vers, t) => c.map((v, i) => Math.round(melange(v, vers[i], t)));
  const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  /* pose : { cap, tangage, roulis, vue, epaule, coude, torsion, repli, logo }
     style : { couleur:[r,g,b], ombre:[r,g,b], lumiere:[r,g,b], relief:0..1, alpha, pli : ailes en deux facettes nettes } */
  function dessiner(ctx, x, y, taille, pose = {}, style = {}) {
    const logo = pose.logo ?? 0;
    const vol = 1 - logo;
    const ech = taille / HAUTEUR_LOGO;
    const base = logo >= 1
      ? LOGO
      : logo <= 0
        ? orienter(pose)
        : depuisQuaternion(interpoler(versQuaternion(orienter(pose)), Q_LOGO, logo));
    const epaule = (pose.epaule ?? 0) * vol;
    const coude = (pose.coude ?? 0) * vol;
    const torsion = (pose.torsion ?? 0) * vol;
    const repli = (pose.repli ?? 0) * vol;
    const persp = (pose.perspective ?? 1 / 3400) * vol;
    const p = profil(epaule, coude);

    /* Le corps est rond : vu par la tranche, il garde son épaisseur. */
    const long = Math.hypot(base.f[0], base.f[1]) || 1, nx = -base.f[1] / long, ny = base.f[0] / long;
    const large = base.s[0] * nx + base.s[1] * ny, manque = Math.abs(large) < 0.6 ? (large < 0 ? -0.6 : 0.6) - large : 0;
    const projeter = (px, py, pz, e = 0) => {
      const X = px * base.f[0] + py * (base.s[0] + nx * e) + pz * base.u[0];
      const Y = px * base.f[1] + py * (base.s[1] + ny * e) + pz * base.u[1];
      const Z = px * base.f[2] + py * base.s[2] + pz * base.u[2];
      const k = ech / (1 - Z * persp);
      return [x + X * k, y - Y * k, Z];
    };
    const point = (u, s, cote, corps) => {
      const d = Math.abs(s) - EMPLANTURE;
      if (d <= 0) return projeter(u * LONGUEUR, s * ENVERGURE, 0, corps ? manque : 0);
      const f = Math.min(PAS - 0.001, (d / PORTEE) * PAS), i = f | 0, r = f - i;
      const py = EMPLANTURE + melange(p.y[i], p.y[i + 1], r);
      let pz = melange(p.z[i], p.z[i + 1], r);
      const part = d / PORTEE;
      pz -= (u - 25) * Math.sin(torsion * part);
      const recul = repli * lisse(0.25, 1, part) * 150;
      return projeter((u - recul) * LONGUEUR, cote * (py - recul * 0.35) * ENVERGURE, pz * ENVERGURE);
    };

    const couleur = style.couleur || [240, 18, 45];
    const ombre = style.ombre || [150, 6, 26];
    const lumiere = style.lumiere || [255, 70, 84];
    const relief = (style.relief ?? 1) * vol;
    const dessus = base.u[2] >= 0 ? 1 : -1;
    const eclairer = (angle, cote) => {
      const c = Math.cos(angle), s = Math.sin(angle) * cote;
      const n = [0, 1, 2].map((i) => (base.u[i] * c - base.s[i] * s) * dessus);
      const l = produit(n, [-0.28, 0.82, 0.5]);
      return l > 0.86
        ? nuance(couleur, lumiere, borne((l - 0.86) * 3, 0, 0.6) * relief)
        : nuance(couleur, ombre, borne((0.86 - l) * 0.85, 0, 1) * relief);
    };

    const pieces = [];
    for (const nom of ['droite', 'corps', 'gauche']) {
      const cote = nom === 'gauche' ? -1 : 1;
      const brut = PIECES[nom];
      const pts = new Array(brut.length / 2);
      let z = 0;
      for (let i = 0; i < brut.length; i += 2) {
        const q = point(brut[i], brut[i + 1], cote, nom === 'corps');
        pts[i / 2] = q;
        z += q[2];
      }
      pieces.push({ nom, cote, pts, z: z / pts.length });
    }
    pieces.sort((a, b) => a.z - b.z);

    ctx.save();
    ctx.globalAlpha *= style.alpha ?? 1;
    for (const { nom, cote, pts } of pieces) {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      if (relief < 0.02) {
        ctx.fillStyle = css(couleur);
      } else if (nom === 'corps') {
        ctx.fillStyle = css(eclairer(0, 1));
      } else {
        const a = point(25, cote * EMPLANTURE, cote);
        const b = point(25, cote * 520, cote);
        const gr = ctx.createLinearGradient(a[0], a[1], b[0], b[1]);
        for (const [ou, q] of style.pli ? [[0, 6], [0.42, 6], [0.42, 36], [1, 36]] : [[0, 0], [0.35, 14], [0.75, 34], [1, PAS]]) gr.addColorStop(ou, css(eclairer(p.a[q], cote)));
        ctx.fillStyle = gr;
      }
      ctx.fill();
    }
    ctx.restore();
  }

  /* Pilotage : la mouette rejoint sa cible, bat des ailes quand elle monte
     ou accélère, plane le reste du temps et s'incline dans les virages.
     Le logo la dessine vers la gauche, tête en haut. Vers la droite elle volerait donc sur le dos :
     en changeant de côté elle se retourne, d'un demi-tonneau dans le sens du virage, et devient son miroir. */
  class Vol {
    constructor({ x = 0, y = 0, cap = Math.PI - 0.55, vue = 0.8, vivacite = 1, plan = 'cote' } = {}) {
      Object.assign(this, { x, y, vue, vivacite, plan });
      this.tourner(cap);
      this.vx = 0; this.vy = 0;
      this.cx = x; this.cy = y;
      this.phase = 0; this.effort = 0.4; this.roulis = 0; this.tangage = 0; this.temps = Math.random() * 40;
      this.logo = 0;
    }
    viser(x, y) { this.cx = x; this.cy = y; }
    /* Cap imposé, sans virage. */
    tourner(cap) {
      this.cap = cap; this.droite = Math.cos(cap) > 0;
      this.tonneau = this.retourne = this.droite ? Math.PI : 0;
      this.vt = 0; this.creux = 1;
      return this;
    }
    placer(x, y) { this.x = this.cx = x; this.y = this.cy = y; this.vx = this.vy = 0; }
    avancer(dt) {
      dt = Math.min(dt, 0.05);
      this.temps += dt;
      const k = 3.2 * this.vivacite, c = 2.9 * Math.sqrt(this.vivacite);
      const ax = (this.cx - this.x) * k - this.vx * c;
      const ay = (this.cy - this.y) * k - this.vy * c;
      this.vx += ax * dt; this.vy += ay * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      const v = Math.hypot(this.vx, this.vy);

      let voulu = this.cap;
      if (this.plan === 'dessus') {
        if (v > 14) voulu = Math.atan2(this.vy, this.vx);
      } else if (Math.abs(this.vx) > 26) {
        voulu = this.vx > 0 ? 0.55 : Math.PI - 0.55;
      }
      let ecart = voulu - this.cap;
      if (this.plan === 'dessus') ecart = Math.atan2(Math.sin(ecart), Math.cos(ecart));
      const tour = borne(ecart * 4.2, -3.4, 3.4);
      this.cap += tour * dt;
      const vers = Math.cos(this.cap + tour * 0.12) * (this.droite ? 1 : -1);
      if (vers < -0.16) { this.droite = !this.droite; this.creux = Math.cos(this.tonneau) < 0 ? -1 : 1; this.retourne += tour < 0 ? -Math.PI : Math.PI; }
      this.vt += ((this.retourne - this.tonneau) * 110 - this.vt * 21) * dt;
      this.tonneau += this.vt * dt;
      const lent = 1 - Math.exp(-dt * 5);
      this.roulis += (borne(tour * 0.32, -0.95, 0.95) - this.roulis) * lent;
      const montee = this.plan === 'dessus' ? 0 : Math.atan2(-this.vy, Math.abs(this.vx) + 160);
      this.tangage += (borne(montee * 0.75, -0.6, 0.6) - this.tangage) * lent;

      const respiration = 0.5 + 0.5 * Math.sin(this.temps * 0.55) * Math.sin(this.temps * 0.23 + 1.3);
      const besoin = this.plan === 'dessus'
        ? borne(v / 520 + Math.max(0, respiration - 0.72) * 1.6, 0.05, 1)
        : borne(-this.vy / 260 + Math.abs(ax) / 2600 + Math.max(0, respiration - 0.66) * 1.9, 0.04, 1);
      this.effort += (besoin - this.effort) * (1 - Math.exp(-dt * (besoin > this.effort ? 6 : 1.8)));
      this.phase += dt * Math.PI * 2 * (0.9 + this.effort * 1.15);
      return this;
    }
    pose() {
      const e = this.effort, ph = this.phase + 0.28 * Math.sin(this.phase);
      const endroit = Math.cos(this.tonneau), profil = this.creux * 0.55 * Math.abs(Math.sin(this.tonneau));
      return {
        cap: this.cap,
        tangage: this.tangage,
        roulis: this.roulis + this.tonneau + 0.05 * Math.sin(this.temps * 0.8),
        vue: this.vue,
        epaule: (melange(0.2, 0.12, e) + e * 0.58 * Math.sin(ph)) * endroit + profil,
        coude: (melange(-0.42, -0.2, e) + e * 0.5 * Math.sin(ph - 1.05)) * endroit,
        torsion: e * 0.3 * Math.cos(ph) * endroit,
        repli: e * 0.4 * Math.max(0, Math.cos(ph - 0.35)),
        logo: this.logo,
      };
    }
    dessiner(ctx, taille, style) { dessiner(ctx, this.x, this.y, taille, this.pose(), style); }
  }

  g.Mouette = { dessiner, Vol, HAUTEUR_LOGO };
})(window);
