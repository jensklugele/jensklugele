'use strict';
/* Papierkontor – in welcher Sprache ist das geschrieben, und ist es überhaupt Text?
   Gezählt werden kleine Wörter, die in jedem Brief vorkommen. Fotos ergeben beim Lesen nur Buchstabensalat, darin kommen sie nicht vor. */
const W = (s) => new Set(s.split(' '));
const ES = W('del los las por para con una que como más está este esta sus nos muy sin sobre entre desde hasta también cuando donde usted ustedes fecha importe cuenta señor señora calle número factura recibo propietario propietarios comunidad vivienda pago pagar pagos cliente dirección gracias estimado estimada saludos euros presente ley artículo según deberá podrá así año años día días mes meses contrato junta acta presupuesto obras garaje edificio administrador ayuntamiento provincia servicio servicios plazo sede datos correo teléfono');
const DE = W('der die das und ist nicht mit für von den dem ein eine einen auf wir sie ihre ihr bitte wird werden sind oder bei nach zum zur vom aus als auch kann haben unter über durch wenn diese dieser sehr geehrte datum betrag rechnung herr frau straße');
function sprache(text) {
  const e = new Set(), d = new Set(); let ne = 0, nd = 0; for (const w of String(text || '').slice(0, 12000).match(/\p{L}{3,}/gu) || []) { const x = w.toLowerCase(); if (w !== x && w.length < 4 && !/^\p{Lu}\p{Ll}/u.test(w)) continue; if (ES.has(x)) { e.add(x); ne++; } if (DE.has(x)) { d.add(x); nd++; } }
  return { es: e.size >= 5 && e.size > d.size && ne > nd * 1.5, lesbar: e.size + d.size >= 4 };
}
module.exports = { sprache };
