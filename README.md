# SietchGuard

Water tanker delivery that counts only when the community confirms it.

## Architecture
- Static HTML, CSS and JavaScript modules
- Clerk: email login and roles
- Firestore: live shared data
- Leaflet, OpenStreetMap and OSRM: map and road routes. Open-Meteo: temperature
- Web Crypto: SHA-256 linked delivery records

## Flow
Admin sends a tanker. Three residents record the tank level before and after filling. A resident shares a code with the driver, who confirms the delivery. Differences are flagged to the admin.

## Demo and live mode
Demo: use the accounts on the login page (password water123). Data stays in the browser.
Live: add your keys in js/config.js and log in with a Clerk account.

## Priority formula
Urgency (up to 70) from hours of water left within 24 hours, plus people (up to 30) relative to the largest colony.

## Known limitations and next steps
- Checks run in the browser and the database rules do not verify roles. Next: server-side verification and role based rules.
- GPS and codes can be misused by colluding users. Next: server generated codes and random audits.
- The public OSRM server is for light testing only.