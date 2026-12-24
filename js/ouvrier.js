/* L'ouvrier : il découpe la carte et les vagues à côté de la page, qui reste fluide pendant ce temps. */
importScripts('iles.js', 'vagues.js');
const A = globalThis.Archipel;
onmessage = async ({ data: { cle, iles, cadre, densite } }) => {
  if (densite) {
    const carreaux = [];
    for await (const c of A.vagues(densite)) carreaux.push(c);
    postMessage({ cle, carreaux });
    return;
  }
  const travail = A.relever(iles, cadre);
  let pas;
  do pas = travail.next(); while (!pas.done);
  const releve = cadre.fixe ? pas.value : A.emballer(pas.value), grain = A.papier().slice();
  postMessage({ cle, releve, grain }, [grain, ...Object.values(releve)].filter((v) => v.buffer).map((v) => v.buffer));
};
