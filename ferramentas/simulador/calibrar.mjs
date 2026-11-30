const S = await import("./sim.mjs");
const out = [];
for (let n = 1; n <= 50; n++) {
  S.usarModelo("antigo"); const ka = S.calibrar(n, 0.8);
  S.usarModelo("novo"); const kn = S.calibrar(n, 0.8);
  out.push({ n, antigo: +ka.toFixed(3), novo: +kn.toFixed(3), razao: +(kn / ka).toFixed(3) });
}
console.log(JSON.stringify(out));
