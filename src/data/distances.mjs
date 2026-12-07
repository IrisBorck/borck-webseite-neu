// Ausgangspunkt: Haus Aquamarin. Von Iris geprüft am 25.–27.11.2026.
// Meter und Minuten sind Näherungswerte. null bedeutet: keine geprüfte Angabe.
const entry = (id, label, walkMeters, walkMinutes, driveMeters = null, driveMinutes = null, home = false) =>
  ({ id, label, walk: { meters: walkMeters, minutes: walkMinutes }, drive: { meters: driveMeters, minutes: driveMinutes }, home });
export const distances = [
  entry('baeckerwagen','Bäckerwagen (saisonal)',270,4,null,null,true),
  entry('deichperle','Restaurant Deichperle',300,4,null,null,true),
  entry('deich','Deich',350,5,null,null,true),
  entry('lagune','Familienlagune Perlebucht (Zugang)',400,5,null,null,true),
  entry('adventure-golf','Adventure Golf',500,7),
  entry('wassersportschule','Wassersportschule Büsum',800,11),
  entry('360-grad-bar','360 Grad Bar',850,12),
  entry('hundestrand','Hundestrand Nord',900,12,null,null,true),
  entry('edeka-nordseestrasse','EDEKA, Nordseestraße',950,13,null,null,true),
  entry('piratennest','Piratennest Kletterpark',1000,14),
  entry('kurpark','Wohlfühlgarten / Kurpark',1100,15),
  entry('gesundheitszentrum','Gesundheitszentrum',1400,19,1500,4),
  entry('zentrum','Zentrum / Alleestraße',1700,23,2200,6,true),
  entry('bahnhof','Bahnhof Büsum',1900,26,null,null,true),
  entry('edeka-heider-strasse','EDEKA, Heider Straße',2400,32,2500,6), // Von Iris geprüft am 30.11.2026.
  entry('flugplatz','Flugplatz Heide/Büsum',4300,58,4500,6),
  entry('golfplatz','Golfplatz Warwerort',null,null,8500,10),
  entry('flughafen','Flughafen Hamburg',null,null,121000,79),
];
export function formatDistance(meters) {
  if (meters == null) return null;
  return meters < 1000 ? meters+' m' : (meters/1000).toLocaleString('de-DE')+' km';
}
