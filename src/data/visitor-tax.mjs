// Zentrale Tarifversionen: gültig ab einschließlich, bis ausschließlich; null = offen.
// Neue Satzungen als neue Version ergänzen; historische Werte nicht überschreiben.
export const taxSource = 'https://www.buesum.de/urlaub-planen/buesumer-gaestekarte';
export const taxStatute = 'https://www.buesum.de/fileadmin/Mediendatenbank/PDF/Dokumente/251114-Kurabgabesatzung-2026-webKA01.pdf';
// Inklusive Abreisetag. Die Fortschreibung ist kein Nachweis einer neuen Satzung.
export const taxThrough = '2027-12-31';
export const taxNotice = 'Für 2027 rechnen wir mit den bisherigen Büsumer Sätzen. Maßgeblich sind die zum Zeitpunkt des Aufenthalts geltenden Tarife und Bestimmungen.';
export const separateTax = 'Die Kurabgabe wird separat abgerechnet und ist nicht im Unterkunftspreis enthalten.';
export const unknownTariff = 'Für diesen Reisezeitraum sind die aktuellen Kurabgaben noch nicht vollständig hinterlegt. Bitte beachte die jeweils gültigen Angaben der Gemeinde Büsum.';
export const taxRules = {
  adultAge: 16,
  childMaxAge: 15,
  reducedGdb: 80,
  mobilityGdb: 50,
  mobilityMarks: ['G', 'aG'],
  exemptMarks: ['BL', 'H'],
};
const rates2026 = {
  high: { regular: 400, reduced: 280 },
  low: { regular: 280, reduced: 200 },
  annual: { regular: 11200, reduced: 7840 },
  highPeriods: [[101, 107], [401, 1031], [1225, 1231]],
};
export const taxTariffs = [
  { id: 'buesum-2026-01-01', validFrom: '2026-01-01', validUntil: '2027-01-01', ...rates2026 },
  { id: 'buesum-2027-fortschreibung', validFrom: '2027-01-01', validUntil: null, ...rates2026 },
];
// A past version must never fill a gap after a more recent one has expired.
export function tariffForDate(date, tariffs = taxTariffs) {
  const active = tariffs.filter(t => t.validFrom <= date)
    .sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0];
  return active && (!active.validUntil || date < active.validUntil) ? active : undefined;
}
export function taxSeason(tariff, date) {
  const mmdd = (date.getUTCMonth() + 1) * 100 + date.getUTCDate();
  return tariff.highPeriods.some(([from, to]) => mmdd >= from && mmdd <= to) ? 'high' : 'low';
}
export const taxCategories = [
  { id: 'regular', label: 'Keine Ermäßigung / Befreiung', tariff: 'regular', result: 'regulär' },
  { id: 'gdb80', label: `GdB ${taxRules.reducedGdb} oder höher`, tariff: 'reduced', result: 'ermäßigt (GdB 80+)' },
  { id: 'mobility', label: `GdB mindestens ${taxRules.mobilityGdb} + Merkzeichen G oder aG`, tariff: 'reduced', result: 'ermäßigt (GdB 50+ und G/aG)' },
  { id: 'blind-help', label: 'Merkzeichen BL oder H', tariff: 'exempt', result: 'befreit (BL/H)' },
  { id: 'companion-reduced', label: 'Begleitperson einer berechtigten Person mit Merkzeichen B', tariff: 'reduced', result: 'ermäßigte Begleitperson' },
  { id: 'companion-exempt', label: 'Eine Begleitperson einer Person mit BL oder H', tariff: 'exempt', result: 'befreite Begleitperson' },
];
