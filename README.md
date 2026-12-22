# Xenaris App

Leere Hülle ohne Kampagneninhalte: Karte und Notizen lädt sie erst nach der Anmeldung aus privaten Repos.

- `/` Karte: `karte.html` (Oberfläche), `sw.js` (beantwortet Anfragen lokal), `sync.js` (Abgleich mit GitHub), `bridge.js` (Status), `db.js` (Speicher)
- `/elfisch/` Übersetzer für Thal'anore

Nach Änderungen an der Karte `VERSION` in `sw.js` erhöhen. Bibliotheken: Leaflet, marked. Schriften: SIL Open Font License.
