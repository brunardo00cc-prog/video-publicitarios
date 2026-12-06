// Baja voces y efectos de ElevenLabs a public/sfx (los links vencen el 6/12 a las 18:00 hora de Argentina).
import fs from 'fs';
const B = 'https://elevenlabsusercontent.com/database/workspace/eb87b26ca9914ab697f9ecfbacebdc56/content_generation';
const Q = 'Expires=1796590800&KeyName=assets-cdn-key-1&Signature=';
const A = {
  v_calor: '6auCg6qastTyHarKPPlp/W1jmmjEfxI0JW0F2PFYM/content.mp3?' + Q + '1zZz_iCWNzCnUarj5WOm7GIzfzM=',
  v_qcalor: 'kTpdAvXlSPt0FQGFv9xo/gQg3vM4AasOXigsDF6Fu/content.mp3?' + Q + 'm6lJSGsQpgGHHSOE59Isd5K1tJI=',
  v_esto: '1PU4vHVGqm0X0EbFNjKi/spNTX2rnpBdJtu4R2CIc/content.mp3?' + Q + '0tVkwPiwxaJ9n7wd6K0BPFrHW28=',
  v_fria: 'ZFzSePGRTHlSm2jkYW1c/Rr5DCrF5Gef53TBOgeOP/content.mp3?' + Q + 'zlXaLBoCi-gZEPZyH-qAUsgGOd4=',
  v_polo: 'D0a2WEpJq0S1TTpZT86y/FwREF94DYdGPGfA1hfkm/content.mp3?' + Q + '74r8fP4HQf3VA8bnYlqvO9nn8-c=',
  wind: 'wxKdF6srvgoA1PlzSm1o/i6Z7ExcZ8pBS7JReYIqu/content.mp3?' + Q + 'eqPDLYED41Rv4cDrbYvaQHtSl5k=',
  steps: 'B03eb6nvzZITe2ULvAMZ/eosZkbp3kZW3GlQxUJvx/content.mp3?' + Q + 'VvOj3GF9Dr_FansLI77yJh3K2RI=',
  clank: 'cqQCCgrXzavHFHnsyOx4/5sQIBvPJmmnaxLupQF1U/content.mp3?' + Q + 'C4zf5CRJalAJUjSuXaJAsJaTqeY=',
  open: 'BpyaQpBVgRJM8TJtYdJ9/5kRLU9U8J4v1Mz5fsOrd/content.mp3?' + Q + 'DVvVLC_iXEEjsH6k46HfukRAthU=',
  gulp: 'e4upFgnNlw4q57CRvSCO/y9DVu7IDGX4hoBL8DwdS/content.mp3?' + Q + '5Yr8nJ0llNtc3Nvz9TS7R2WaUuU=',
  freeze: '2Ei0AuDDnIEizmxYHISi/txvgcCfPDpi5YXqbe7YR/content.mp3?' + Q + '2btmArZKTP4sLDGEER6jHE20VYU=',
  whoosh: 'nZvvcROmMIcGHPLRCtHy/yN0nnaj2BRERRSfzOMNR/content.mp3?' + Q + 'JVR63nBL2jtA6A4iwPGl8ymKngY=',
  boom: '4UuKEIZs9HzQoJy3PlKn/kRiHnMZ5cm495GuFQPDR/content.mp3?' + Q + 'k0neYnpB5iMVkX2x5VaW-suIPNY=',
};
fs.mkdirSync('public/sfx', {recursive: true});
for (const [k, u] of Object.entries(A)) {
  const r = await fetch(B + '/' + u);
  if (!r.ok) { console.error('FALLÓ', k, r.status); process.exitCode = 1; continue; }
  fs.writeFileSync('public/sfx/' + k + '.mp3', Buffer.from(await r.arrayBuffer()));
  console.log('ok', k);
}
