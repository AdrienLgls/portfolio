/* La carte en papier découpé : un seul passage par image.
   Six étages de feuilles, de la mer aux îles. Chacune porte une ombre de contact, une ombre portée et une tranche éclairée ;
   plus elle est haute, plus elle bouge avec le regard. Le texte se pose sur trois feuilles au bord ondulé.
   Sans WebGL2, la même carte est dessinée une fois en 2D, puis seulement déplacée. */
(function () {
  'use strict';
  const A = window.Archipel, { T } = A;
  const { abs, min, max, sin, cos, sqrt, round, ceil, floor, PI } = Math;
  const borne = (v, a, b) => min(b, max(a, v));

  /* Écart de grandeur entre deux étages : c'est lui qui donne la profondeur. Les étiquettes et les photos suivent la même règle. */
  const ETAGE = 0.0055;
  const NIVEAUX = [1, 2, 3, 4, 5.4]; // hauteur des quatre feuilles de la mer, puis des îles

  const SOMMETS = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

  /* Les feuilles sont posées de la plus haute à la plus basse : dès qu'un point est couvert, tout ce qui est dessous est laissé.
     Loin d'un bord, une seule lecture suffit ; les ombres et la tranche ne sont calculées qu'à côté. */
  const FRAGMENTS = `#version 300 es
precision highp float;
uniform vec2 uVue, uTexel, uMaille; /* maille des côtes, maille des feuilles : deux fois plus lâche */
uniform vec3 uCam;             /* centre de la vue, pixels par unité */
uniform vec3 uFibres;          /* échelle de la trame, part de l'octave suivante, sa force */
uniform vec4 uGrille;          /* origine et étendue de la découpe */
uniform vec4 uRond;            /* île du contact : centre, rayon */
uniform vec4 uHoule;           /* pixels vers grille, puis pas de la grille */
uniform vec4 uCouches[5];      /* chaque étage : de l'écran vers la carte, grandeur et rotation, puis décalage */
uniform vec3 uPoses[5];        /* chaque étage : pixels par unité, opacité, hauteur au-dessus de sa place */
uniform vec3 uGauche, uDroite; /* bords des trois feuilles du texte, de chaque côté */
uniform float uRes, uTemps, uRide, uBord;
uniform highp sampler2D uFeuilles, uCotes, uOnde;
uniform sampler2D uLoin, uLoinT, uInfluence, uGrain;
out vec4 sortie;

const vec3 ROUGE = vec3(.941, .071, .176), TERRE = vec3(1., .639, .69), OMBRE = vec3(.761, .102, .208);
const vec2 PRES = vec2(1.6, 2.2), LOIN = vec2(6., 9.), LUMIERE = vec2(.8, 1.);

vec3 encre = vec3(0.), reste = vec3(1.); /* ce qui est déjà posé, et ce que les feuilles laissent encore voir */

float couvre(float e) { return clamp(.5 - e, 0., 1.); }
/* m : part couverte ; b : tranche éclairée ; ombre : ce qu'elle jette sur ce qui est dessous. */
void poser(float m, float b, float ombre, vec3 teinte) {
  vec3 t = reste * (1. - b);
  encre += reste * b + t * m * teinte;
  reste = t * (1. - m) * (1. - ombre * (1. - OMBRE));
}
float tranche(float m, float e) { return clamp(m - couvre(e), 0., 1.) * .8; }
vec2 viser(int j, vec2 o) { vec4 c = uCouches[j]; return vec2(o.x * c.x - o.y * c.y, o.x * c.y + o.y * c.x) + c.zw; }
/* Lecture bicubique : les bords restent ronds même de très près. */
vec4 arrondir(highp sampler2D t, vec2 texel, vec2 uv) {
  vec2 s = uv / texel - .5, i = floor(s), f = s - i, g = 1. - f;
  vec2 w0 = g * g * g / 6., w3 = f * f * f / 6.;
  vec2 w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w2 = 1. - w0 - w1 - w3;
  vec2 a = (i - .5 + w1 / (w0 + w1)) * texel, b = (i + 1.5 + w3 / (w2 + w3)) * texel;
  vec2 k = w0 + w1;
  return mix(mix(textureLod(t, b, 0.), textureLod(t, vec2(a.x, b.y), 0.), k.x), mix(textureLod(t, vec2(b.x, a.y), 0.), textureLod(t, a, 0.), k.x), k.y);
}
vec2 cotes(vec2 uv) { return arrondir(uCotes, uTexel, uv).rg; }
/* Ombre de contact d'une feuille posée, lue dans la distance à son bord. */
float contact(float d) { return 1. - smoothstep(-3.4, 3.4, d); }
/* Fibres du papier : la même finesse à tous les zooms. */
float fibres(vec2 p) {
  vec2 u = p * uFibres.x;
  return (mix(texture(uGrain, u).r, texture(uGrain, u * 2.).r, uFibres.y) - .5) * uFibres.z
    + (texture(uGrain, mat2(.51, .38, -.38, .51) * p / 128.).g + texture(uGrain, p / 1500.).g - 1.) * .32;
}
/* Ombre d'un bord calculé, à plat : proche, puis portée. */
float ombreDe(float pres, float loin, float r) { return .34 * (1. - smoothstep(-3.4 * r, 3.4 * r, pres)) + .3 * (1. - smoothstep(-17. * r, 17. * r, loin)); }
/* Bord ondulé d'une feuille de texte. */
float rive(float y, float n) { return 13. * sin(y * .0112 + n * 2.3 + uTemps * .3) + 6. * sin(y * .0255 - n * 1.4 - uTemps * .22); }
/* Rosace du contact : le bord d'un anneau ondule et tourne doucement. */
float rosace(vec2 q, float rayon, float n) {
  return length(q) - rayon - (6. - n * .7) * sin(atan(q.y, q.x) * (16. - n * 2.) + (mod(n, 2.) * 2. - 1.) * uTemps * .16);
}

/* Les feuilles du texte arrivent de côté, comme trois vagues. s : 1 à gauche, -1 à droite. */
void border(vec2 px, vec3 bords, float s, float rang) {
  const vec3 VAGUES[3] = vec3[3](vec3(1., .8, .83), vec3(1., .914, .925), vec3(1.));
  for (int j = 2; j >= 0; j--) {
    float n = float(j) + rang, x = px.x - bords[j], e = s * x - rive(px.y, n);
    if (e > 40.) continue;
    if (e < -2.) { poser(1., 0., 0., VAGUES[j]); return; }
    float m = couvre(e * uRes);
    poser(m, tranche(m, (s * (x - LUMIERE.x) - rive(px.y - LUMIERE.y, n)) * uRes),
      ombreDe(s * (x - 2.4) - rive(px.y - 3.3, n), s * (x - 9.) - rive(px.y - 13., n), 1.3), VAGUES[j]);
  }
}

/* Le contact : l'île ronde du portrait, sur quatre feuilles qui tournent. */
void fleurir(vec2 o) {
  float k = uPoses[4].x, u = uRes / k;
  vec2 q = viser(4, o) - uRond.xy;
  float d = length(q) - uRond.z, m = couvre(d * k);
  poser(m, tranche(m, (length(q - LUMIERE * u) - uRond.z) * k), ombreDe(length(q - PRES) - uRond.z, length(q - LOIN) - uRond.z, 1.), ROUGE);
  const vec4 RAYONS = vec4(118., 82., 50., 24.);
  const vec3 TEINTES[4] = vec3[4](vec3(1., .965, .969), vec3(1., .914, .925), vec3(1., .835, .859), vec3(1., .737, .776));
  for (int j = 3; j >= 0; j--) {
    if (reste.r < .004) return;
    q = viser(j, o) - uRond.xy;
    float n = float(j), r = uRond.z + RAYONS[j], e = length(q) - r;
    if (e > 42.) continue;
    if (e < -9.) { poser(1., 0., 0., TEINTES[j]); return; }
    m = couvre(rosace(q, r, n) * k);
    poser(m, tranche(m, rosace(q - LUMIERE * u, r, n) * k), ombreDe(rosace(q - PRES, r, n), rosace(q - LOIN, r, n), 1.), TEINTES[j]);
  }
}

/* Les terres : une rouge pour chaque projet, une rose pour celles sans nom. L'île survolée se soulève. */
void echouer(vec2 o) {
  vec3 pose = uPoses[4];
  vec2 p = viser(4, o), uv = (p - uGrille.xy) / uGrille.zw, dans = clamp(uv, uTexel * 2., 1. - uTexel * 2.);
  float hors = length((uv - dans) * uGrille.zw), present = clamp(1. - hors / 24., 0., 1.) / sqrt(pose.z) * pose.y;
  vec2 t = textureLod(uCotes, dans, 0.).rg + hors, lum = LUMIERE * uRes / pose.x / uGrille.zw;
  if (t.x < 44. * pose.z) {
    float f = textureLod(uInfluence, dans, 0.).r * 2., leve = max(f - 1., 0.), loin = pose.z * (1. + 1.4 * leve), m = t.x < 0. ? 1. : 0., b = 0., ombre = 0.;
    if (leve > 0. || abs(t.x) * pose.x < 4.) {
      vec2 la = dans + vec2(2.6, 4.2) * leve / uGrille.zw;
      m = couvre((cotes(la).x + hors) * pose.x); b = tranche(m, (cotes(la - lum).x + hors) * pose.x);
    }
    if (m < 1.) ombre = (.36 * contact(textureLod(uCotes, dans - PRES * loin / uGrille.zw, 0.).r) + .32 * textureLod(uLoinT, dans - LOIN * loin / uGrille.zw, 0.).r) * present;
    poser(m * pose.y, b * pose.y, ombre, mix(TERRE, ROUGE, min(f, 1.)));
  }
  if (t.y < 34. * pose.z && reste.r > .004) {
    float m = t.y < 0. ? 1. : 0., b = 0., ombre = 0.;
    if (abs(t.y) * pose.x < 4.) { m = couvre((cotes(dans).y + hors) * pose.x); b = tranche(m, (cotes(dans - lum).y + hors) * pose.x); }
    if (m < 1.) ombre = (.34 * contact(textureLod(uCotes, dans - PRES * .8 * pose.z / uGrille.zw, 0.).g) + .3 * textureLod(uLoinT, dans - LOIN * .8 * pose.z / uGrille.zw, 0.).g) * present;
    poser(m * pose.y, b * pose.y, ombre, TERRE);
  }
}

/* La mer : quatre feuilles. Elle respire, chacune se balance un peu, l'une après l'autre. */
void couler(vec2 o) {
  const vec3 TEINTES[4] = vec3[4](vec3(1., .965, .969), vec3(1., .914, .925), vec3(1., .835, .859), vec3(1., .737, .776));
  for (int j = 3; j >= 0; j--) {
    if (reste.r < .004) return;
    vec3 pose = uPoses[j];
    float n = float(j);
    vec2 p = viser(j, o);
    p += vec2(sin(p.y * .021 + uTemps * .5 + n * 1.7), sin(p.x * .017 - uTemps * .42 + n * 2.6)) * 2.2;
    vec2 uv = (p - uGrille.xy) / uGrille.zw, dans = clamp(uv, uTexel * 2., 1. - uTexel * 2.);
    float hors = length((uv - dans) * uGrille.zw), e = textureLod(uFeuilles, dans, 0.)[j] + hors;
    if (e > 29.7 && pose.z < 1.01) continue;
    float k = pose.x, m = e < 0. ? 1. : 0., b = 0., ombre = 0.;
    if (abs(e) * k < 5.) {
      m = couvre((arrondir(uFeuilles, uMaille, dans)[j] + hors) * k);
      b = tranche(m, (arrondir(uFeuilles, uMaille, dans - LUMIERE * uRes / k / uGrille.zw)[j] + hors) * k);
    }
    if (m < 1.) {
      vec2 u1 = dans - PRES * pose.z / uGrille.zw, u2 = dans - LOIN * pose.z / uGrille.zw;
      ombre = (.34 * contact(textureLod(uFeuilles, u1, 0.)[j]) + .3 * textureLod(uLoin, u2, 0.)[j]) * clamp(1. - hors / 24., 0., 1.) / sqrt(pose.z) * pose.y;
    }
    poser(m * pose.y, b * pose.y, ombre, TEINTES[j]);
  }
}

void main() {
  vec2 px = vec2(gl_FragCoord.x / uRes, uVue.y - gl_FragCoord.y / uRes), o = px - uVue * .5;
  float grain = 1. + fibres(uCam.xy + o / uCam.z) * .095;
  /* Sur téléphone, la carte est une feuille au bas ondulé, posée sur la page : dessous, il ne reste que son ombre. */
  float bas = px.y - uBord - 5. * sin(px.x * .031 + uTemps * .5) - 3. * sin(px.x * .067 - uTemps * .36);
  vec4 dessous = bas > -2. ? vec4(.66, .04, .125, 1.) * ombreDe(bas - 2.5, bas - 7., .8) * .62 : vec4(0.);
  if (bas > 1.5) { sortie = dessous; return; }

  if (px.x < max(uGauche.x, uGauche.z) + 62.) border(px, uGauche, 1., 0.);
  if (px.x > min(uDroite.x, uDroite.z) - 62.) border(px, uDroite, -1., 3.);
  if (reste.r > .004) {
    /* La houle du pointeur déplace un peu les bords et creuse le papier. */
    if (uRide > 0.) {
      vec2 u = px * uHoule.xy + uHoule.zw * .5;
      float h = textureLod(uOnde, u, 0.).r;
      vec2 g = vec2(textureLod(uOnde, u + vec2(uHoule.z, 0.), 0.).r, textureLod(uOnde, u + vec2(0., uHoule.w), 0.).r) - h;
      o += g * 13.;
      reste *= 1. - clamp(g.x + g.y, -.5, .5) * .5;
    }
    if (o.y * uCouches[4].x + uCouches[4].w > uRond.y - 330.) fleurir(o);
    else { echouer(o); couler(o); }
  }
  sortie = mix(dessous, vec4((encre + reste) * grain, 1.), couvre(bas * uRes));
}`;

  /* Compilé et lié sans lire le résultat : le navigateur travaille à côté, la page reste libre. */
  function programme(gl) {
    const pr = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, SOMMETS], [gl.FRAGMENT_SHADER, FRAGMENTS]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    return pr;
  }

  const TEXTURES = ['uFeuilles', 'uCotes', 'uLoin', 'uLoinT', 'uInfluence', 'uGrain', 'uOnde'];
  class Carte {
    constructor(toile, decoupe) {
      this.toile = toile; this.decoupe = decoupe;
      const gl = toile.getContext('webgl2', { alpha: decoupe, antialias: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('WebGL2 absent');
      this.gl = gl;
      this.chrono = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.demandes = []; this.duree = 0;
      gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      this.pr = programme(gl);
      gl.bindVertexArray(gl.createVertexArray());
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      TEXTURES.forEach((nom, unite) => {
        gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        const mode = nom === 'uGrain' ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nom === 'uGrain' ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mode);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mode);
      });
      this.envoyer('uOnde', gl.R16F, 1, 1, gl.RED, gl.FLOAT, new Float32Array(1));
      Object.assign(this, { temps: 0, bord: 1e5, rond: [0, 9999, 1, 0], gauche: [-200, -200, -200], droite: [1e5, 1e5, 1e5], regard: [0, 0], trame: 1, couches: new Float32Array(20), etages: new Float32Array(15) });
      this.poser(1);
    }
    /* Attend la fin de la compilation avant de lire quoi que ce soit du programme. */
    async pret() {
      const { gl, pr } = this, ext = gl.getExtension('KHR_parallel_shader_compile');
      while (ext && !gl.isContextLost() && !gl.getProgramParameter(pr, ext.COMPLETION_STATUS_KHR)) await new Promise((f) => setTimeout(f, 16));
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
        throw new Error([gl.getProgramInfoLog(pr), ...(gl.getAttachedShaders(pr) || []).map((x) => gl.getShaderInfoLog(x))].join('\n'));
      }
      gl.useProgram(pr);
      this.u = {};
      for (let i = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
        const { name } = gl.getActiveUniform(pr, i);
        this.u[name.replace('[0]', '')] = gl.getUniformLocation(pr, name);
      }
      TEXTURES.forEach((nom, unite) => gl.uniform1i(this.u[nom], unite));
    }
    envoyer(nom, interne, l, h, format, type, donnees) {
      const { gl } = this;
      gl.activeTexture(gl.TEXTURE0 + TEXTURES.indexOf(nom));
      gl.texImage2D(gl.TEXTURE_2D, 0, interne, l, h, 0, format, type, donnees);
    }
    /* Un envoi par image : aucun ne se remarque. */
    async charger(releve, grain, souffler) {
      const { gl } = this, { feuilles, cotes, loin, loinT, mx, my, nx, ny } = releve;
      this.influence = new Uint8Array(releve.gx * releve.gy);
      for (const envoi of [
        ['uGrain', gl.RG8, T, T, gl.RG, gl.UNSIGNED_BYTE, grain],
        ['uFeuilles', gl.RGBA16F, mx, my, gl.RGBA, gl.HALF_FLOAT, feuilles],
        ['uCotes', gl.RG16F, nx, ny, gl.RG, gl.HALF_FLOAT, cotes],
        ['uLoin', gl.RGBA8, mx, my, gl.RGBA, gl.UNSIGNED_BYTE, loin],
        ['uLoinT', gl.RG8, mx, my, gl.RG, gl.UNSIGNED_BYTE, loinT],
      ]) {
        this.envoyer(...envoi);
        if (envoi[0] === 'uGrain') gl.generateMipmap(gl.TEXTURE_2D);
        await souffler();
      }
      this.releve = releve;
    }
    /* Force de chaque île (0 effacée, 1 pleine, au-delà elle se soulève), fondue entre voisines. */
    forces(valeurs) {
      const { quelle, gx, gy } = this.releve, o = this.influence;
      for (let j = 0, k = 0; j < gy; j++) for (let i = 0; i < gx; i++, k++) {
        const d = i + 1 < gx ? k + 1 : k, b = j + 1 < gy ? k + gx : k, g = i ? k - 1 : k, h = j ? k - gx : k;
        o[k] = (valeurs[quelle[k]] * 2 + valeurs[quelle[d]] + valeurs[quelle[b]] + valeurs[quelle[g]] + valeurs[quelle[h]]) * 21.25;
      }
      this.envoyer('uInfluence', this.gl.R8, gx, gy, this.gl.RED, this.gl.UNSIGNED_BYTE, o);
    }
    dimensionner(l, h, res) {
      this.l = l; this.h = h; this.res = res;
      this.toile.width = round(l * res); this.toile.height = round(h * res);
      this.gl.viewport(0, 0, this.toile.width, this.toile.height);
      this.gl.disable(this.gl.SCISSOR_TEST); this.gl.clear(this.gl.COLOR_BUFFER_BIT);
    }
    /* Pose des feuilles : à 0 aucune n'est là, à 1 toutes sont à plat. Elles tombent l'une après l'autre. */
    poser(t) {
      this.poses = NIVEAUX.map((_, n) => {
        const u = borne((t * 1.62 - n * 0.155), 0, 1), e = 1 - (1 - u) ** 3;
        return [1 + 0.42 * (1 - e), borne(u * 4, 0, 1), 1 + 5 * (1 - e), (n % 2 ? 0.07 : -0.07) * (1 - e)];
      });
    }
    houle(eau) {
      const { gl } = this;
      this.eau = eau;
      if (eau.eveil) this.envoyer('uOnde', gl.R16F, eau.nx, eau.ny, gl.RED, gl.FLOAT, eau.a);
    }
    peindre(cam, bas) {
      const { gl, u, eau } = this, { x0, y0, pas, nx, ny, mx, my } = this.releve;
      gl.uniform2f(u.uTexel, 1 / nx, 1 / ny);
      gl.uniform2f(u.uMaille, 1 / mx, 1 / my);
      gl.uniform4f(u.uGrille, x0 - pas / 2, y0 - pas / 2, nx * pas, ny * pas);
      gl.uniform2f(u.uVue, this.l, this.h);
      gl.uniform1f(u.uRes, this.res);
      gl.uniform1f(u.uTemps, this.temps);
      gl.uniform3f(u.uCam, cam.x, cam.y, cam.z);
      gl.uniform4fv(u.uRond, this.rond);
      /* La trame change d'octave en fondu quand on s'approche. */
      const oct = Math.log2(cam.z * this.trame), f = oct - floor(oct);
      gl.uniform3f(u.uFibres, 2 ** floor(oct) / 128, f, 1 / Math.hypot(f, 1 - f));
      /* Une feuille plus haute paraît un peu plus grande, et glisse avec le regard. */
      const [rx, ry] = this.regard;
      this.poses.forEach(([taille, opacite, hauteur, angle], n) => {
        const h = NIVEAUX[n], z = cam.z * (1 + ETAGE * h) * taille, a = 1 / z, b = angle / z;
        this.couches.set([a, b, cam.x + (rx * a - ry * b) * h, cam.y + (rx * b + ry * a) * h], n * 4);
        this.etages.set([z * this.res, opacite, hauteur], n * 3);
      });
      gl.uniform4fv(u.uCouches, this.couches);
      gl.uniform3fv(u.uPoses, this.etages);
      gl.uniform3fv(u.uGauche, this.gauche);
      gl.uniform3fv(u.uDroite, this.droite);
      gl.uniform1f(u.uBord, this.bord);
      gl.uniform1f(u.uRide, eau && eau.eveil ? 1 : 0);
      if (eau) gl.uniform4f(u.uHoule, 1 / (eau.nx * eau.pas), 1 / (eau.ny * eau.pas), 1 / eau.nx, 1 / eau.ny);
      /* Sur téléphone, seule la bande visible est calculée. */
      if (bas < this.h) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, floor((this.h - bas) * this.res), this.toile.width, ceil(bas * this.res) + 1);
      } else gl.disable(gl.SCISSOR_TEST);
      const demande = this.chrono && this.demandes.length < 4 ? gl.createQuery() : null;
      if (demande) gl.beginQuery(this.chrono.TIME_ELAPSED_EXT, demande);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (demande) { gl.endQuery(this.chrono.TIME_ELAPSED_EXT); this.demandes.push(demande); }
      this.chronometrer();
    }
    /* Temps que la carte prend à la puce graphique, en millisecondes par image, lissé. La réponse arrive quelques images plus tard. */
    chronometrer() {
      const { gl, demandes } = this;
      while (demandes.length && gl.getQueryParameter(demandes[0], gl.QUERY_RESULT_AVAILABLE)) {
        const d = demandes.shift();
        if (!gl.getParameter(this.chrono.GPU_DISJOINT_EXT)) {
          const ms = gl.getQueryParameter(d, gl.QUERY_RESULT) / 1e6;
          this.duree = this.duree ? this.duree + (ms - this.duree) * 0.08 : ms;
        }
        gl.deleteQuery(d);
      }
    }
  }

  /* Secours sans WebGL2 : les mêmes feuilles, posées une fois point par point, puis recadrées. */
  const TEINTES = [[255, 246, 247], [255, 233, 236], [255, 213, 219], [255, 188, 198]], PALE = [255, 163, 176], VIF = [240, 18, 45], NOIR = [194, 26, 53];
  class CarteFixe {
    constructor(toile) {
      this.fixe = true; this.toile = toile; this.cx = toile.getContext('2d');
      Object.assign(this, { rond: [0, 9999, 1, 0], bord: 1e5, gauche: [-200, -200, -200], droite: [1e5, 1e5, 1e5], regard: [0, 0] });
    }
    async charger(releve) {
      const { feuilles, noms, terres, loin, loinT, nx, ny, mx, my, x0, y0, pas } = releve;
      const dessin = document.createElement('canvas');
      dessin.width = nx; dessin.height = ny;
      const c = dessin.getContext('2d'), img = c.createImageData(nx, ny), o = img.data, p1 = 1.6 / pas, q1 = 2.2 / pas, p2 = 6 / pas, q2 = 9 / pas;
      /* i, j : cases de la grille fine. Les feuilles et leurs ombres portées sont sur la grille lâche, les côtes sur la fine. */
      const lache = (t, canaux, n, i, j) => {
        const u = borne((i - 0.5) / 2, 0, mx - 1.001), v = borne((j - 0.5) / 2, 0, my - 1.001), q = floor(u), r = floor(v), a = u - q, b = v - r, k = (r * mx + q) * canaux + n, s = mx * canaux;
        return (t[k] * (1 - a) + t[k + canaux] * a) * (1 - b) + (t[k + s] * (1 - a) + t[k + s + canaux] * a) * b;
      };
      const fine = (t, i, j) => t[borne(round(j), 0, ny - 1) * nx + borne(round(i), 0, nx - 1)];
      const contact = (d) => { const u = borne((d + 3.4) / 6.8, 0, 1); return 1 - u * u * (3 - 2 * u); };
      for (let j = 0, k = 0; j < ny; j++) for (let i = 0; i < nx; i++, k++) {
        const t = [255, 255, 255];
        const poser = (d, a, b, teinte) => {
          const s = 0.34 * a + 0.3 * b / 255, m = borne(0.5 - d / pas, 0, 1);
          for (let v = 0; v < 3; v++) { const w = t[v] * (1 - s * (1 - NOIR[v] / 255)); t[v] = w + (teinte[v] - w) * m; }
        };
        for (let n = 0; n < 4; n++) poser(lache(feuilles, 4, n, i, j), contact(lache(feuilles, 4, n, i - p1, j - q1)), lache(loin, 4, n, i - p2, j - q2), TEINTES[n]);
        poser(terres[k], contact(fine(terres, i - p1, j - q1)), lache(loinT, 2, 1, i - p2, j - q2), PALE);
        poser(noms[k], contact(fine(noms, i - p1, j - q1)), lache(loinT, 2, 0, i - p2, j - q2), VIF);
        o[k * 4] = t[0]; o[k * 4 + 1] = t[1]; o[k * 4 + 2] = t[2]; o[k * 4 + 3] = 255;
      }
      c.putImageData(img, 0, 0);
      Object.assign(this, { dessin, releve, x0, y0, pas });
    }
    async pret() {}
    forces() {}
    houle() {}
    poser() {}
    dimensionner(l, h, res) { this.l = l; this.h = h; this.res = res; this.toile.width = l * res; this.toile.height = h * res; }
    peindre(cam) {
      const { cx, res, releve, dessin, rond } = this, e = cam.z * res;
      cx.setTransform(1, 0, 0, 1, 0, 0);
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, this.toile.width, this.toile.height);
      cx.setTransform(e, 0, 0, e, (this.l / 2 - cam.x * cam.z) * res, (this.h / 2 - cam.y * cam.z) * res);
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(dessin, releve.x0, releve.y0, dessin.width * releve.pas, dessin.height * releve.pas);
      const ombrer = (oui) => { cx.shadowColor = oui ? 'rgba(168, 10, 32, .34)' : 'transparent'; cx.shadowBlur = 12 * e; cx.shadowOffsetX = 5 * e; cx.shadowOffsetY = 7 * e; };
      if (rond[3] > 0) [[118, 16, 6, '#fff6f7'], [82, 14, 5.3, '#ffe9ec'], [50, 12, 4.6, '#ffd5db'], [24, 10, 3.9, '#ffbcc6'], [0, 1, 0, '#f0122d']].forEach(([m, dents, ampleur, t]) => {
        cx.fillStyle = t; cx.beginPath();
        for (let a = 0; a <= 2 * PI; a += 0.02) { const r = rond[2] + m + ampleur * sin(a * dents); cx.lineTo(rond[0] + r * cos(a), rond[1] + r * sin(a)); }
        ombrer(true); cx.fill(); ombrer(false);
      });
      cx.setTransform(res, 0, 0, res, 0, 0);
      const rive = (y, n) => 13 * sin(y * 0.0112 + n * 2.3) + 6 * sin(y * 0.0255 - n * 1.4), e2 = res;
      [[this.gauche, 0, 0], [this.droite, 3, this.l]].forEach(([bords, d, mur]) => bords.forEach((x, n) => {
        if (d ? x > this.l + 60 : x < -60) return;
        cx.fillStyle = ['#ffccd4', '#ffe9ec', '#fff'][n]; cx.beginPath(); cx.moveTo(mur, -20);
        for (let y = -20; y <= this.h + 20; y += 8) cx.lineTo(d ? x - rive(y, n + 3) : x + rive(y, n), y);
        cx.lineTo(mur, this.h + 20);
        cx.shadowColor = 'rgba(168, 10, 32, .3)'; cx.shadowBlur = 16 * e2; cx.shadowOffsetX = 6 * e2; cx.shadowOffsetY = 8 * e2; cx.fill(); cx.shadowColor = 'transparent';
      }));
      if (this.bord < this.h) cx.clearRect(0, this.bord, this.l, this.h);
    }
  }

  /* Houle du pointeur : une petite nappe d'eau en pixels d'écran, que les îles arrêtent et renvoient. */
  class Houle {
    dimensionner(l, h) {
      this.pas = 6;
      this.nx = Math.ceil(l / 6) + 2; this.ny = Math.ceil(h / 6) + 2;
      this.a = new Float32Array(this.nx * this.ny); this.v = new Float32Array(this.nx * this.ny);
      this.b = new Float32Array(this.nx * this.ny); this.libre = new Uint8Array(this.nx * this.ny).fill(1);
      this.eveil = false; this.reste = 0;
    }
    choc(x, y, force, rayon) {
      const { nx, ny, a, libre } = this, cx = x / 6, cy = y / 6, R = Math.ceil(rayon * 2.4);
      for (let j = Math.max(1, Math.round(cy) - R); j <= Math.min(ny - 2, Math.round(cy) + R); j++) {
        for (let i = Math.max(1, Math.round(cx) - R); i <= Math.min(nx - 2, Math.round(cx) + R); i++) {
          const e = ((i - cx) ** 2 + (j - cy) ** 2) / (rayon * rayon), k = j * nx + i;
          if (libre[k]) a[k] += force * (1 - e) * Math.exp(-e);
        }
      }
      this.eveil = true;
    }
    /* La caméra bouge : la nappe reste collée à la carte, et les côtes sont relues. */
    suivre(releve, de, vers, l, h) {
      const { nx, ny, a, b, libre } = this;
      const { champ, x0, y0, pas } = releve;
      const e = de.z / vers.z, dx = ((vers.x - de.x) * de.z + l / 2 * (1 - e)) / 6, dy = ((vers.y - de.y) * de.z + h / 2 * (1 - e)) / 6;
      const bouge = Math.abs(dx) + Math.abs(dy) + Math.abs(e - 1) * nx > 0.02;
      for (let j = 0, k = 0; j < ny; j++) {
        const wy = Math.round((vers.y + (j * 6 - h / 2) / vers.z - y0) / pas), sy = j * e + dy, jy = Math.floor(sy), fy = sy - jy;
        for (let i = 0; i < nx; i++, k++) {
          const wx = Math.round((vers.x + (i * 6 - l / 2) / vers.z - x0) / pas);
          libre[k] = wx < 0 || wy < 0 || wx >= releve.nx || wy >= releve.ny || champ[wy * releve.nx + wx] > 0 ? 1 : 0;
          if (!bouge) continue;
          const sx = i * e + dx, ix = Math.floor(sx), fx = sx - ix, q = jy * nx + ix;
          b[k] = ix < 0 || jy < 0 || ix >= nx - 1 || jy >= ny - 1 ? 0
            : (a[q] * (1 - fx) + a[q + 1] * fx) * (1 - fy) + (a[q + nx] * (1 - fx) + a[q + nx + 1] * fx) * fy;
        }
      }
      if (bouge) { this.a = b; this.b = a; this.v.fill(0); }
    }
    avancer(dt) {
      if (!this.eveil) return;
      this.reste = Math.min(this.reste + dt * 110, 5);
      const { nx, ny, a, v, libre } = this;
      let vie = 0;
      for (; this.reste >= 1; this.reste--) {
        for (let j = 1; j < ny - 1; j++) for (let k = j * nx + 1, f = k + nx - 2; k < f; k++) {
          if (libre[k]) v[k] = (v[k] + (a[k - 1] + a[k + 1] + a[k - nx] + a[k + nx] - 4 * a[k]) * 0.2) * 0.984;
        }
        vie = 0;
        for (let k = 0; k < a.length; k++) { a[k] = (a[k] + v[k]) * 0.997; vie += a[k] * a[k]; }
      }
      if (vie > 0 && vie < 0.02) { this.eveil = false; a.fill(0); v.fill(0); }
    }
  }

  Object.assign(A, { Carte, CarteFixe, Houle, ETAGE, NIVEAUX });
})();
