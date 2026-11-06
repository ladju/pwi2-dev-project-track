# PT Parkland World Indonesia 2 (Plant 04 Serang)
## Footwear Development Project Track & Commercialization ERP

An enterprise commercialization and production tracking system built for footwear manufacturing operations at PT Parkland World Indonesia 2. Manages 540+ footwear development styles across 8 development stages (GTM 1 through XTR) and 6 shop-floor workstations with real-time multi-device local network synchronization.

---

## Key Features

1. **6-Process Shop Floor Workstation Tracking**:
   * Sequential and branched hand-offs: Material Setting -> Cutting -> Subcontracting (2nd Process HF Welding / Emboss) -> Preparation -> Sewing -> Assembling.
   * Progressive hand-offs with 0.5 half-pair precision and "Close Station with Shortfall" support.
   * Live WIP buffers, hourly run-rates, defect tracking, and station cycle time monitoring against SLA targets.

2. **8-Stage Footwear Development Board**:
   * Tracks styles through GTM 1, GTM 2, Line Confirm, Reline Confirm, Salesman Sample, Production Confirm, FSC, and XTR.
   * Mandatory FST (Factory Standards Test) compliance gates with bond strength, flex endurance, and seam burst validation.

3. **Material Sourcing & Light Booth Inspection**:
   * BOM component tracking with yield cost calculation, supplier country origin, and lead-time monitoring.
   * Interactive Light Booth simulator testing Lab Dip swatches under D65 Daylight, CWF Cool White, and TL84 Store lighting.

4. **Multi-Device Real-Time LAN Synchronization**:
   * Live local network synchronization across factory Wi-Fi without sending confidential data to public cloud servers.
   * Central host storage in `local_data/factory-erp-db.json` with atomic disk writes and debounced change pushes.
   * Background polling using lightweight HTTP 304 caching to maintain real-time cross-device updates with zero bandwidth overhead.

5. **Confidentiality & Read-Only Auditor Access**:
   * Dedicated URL parameter `?mode=readonly` that bypasses PIN and locks the role switcher to **Auditor (`AUD-001`)**.
   * Completely locks out station hand-offs, stage dropdowns, Excel imports, and photo modifications.
   * Dedicated ink-saving A4 Print and PDF audit report generation without UI chrome.
   * GitHub repository privacy with public GitHub Pages disabled (404 Not Found).

---

## Network Architecture & URLs

The server runs on all local network interfaces (`0.0.0.0:3000`).

| Access Mode | Target URL | Permissions & Behavior |
| :--- | :--- | :--- |
| **Super Admin (Host)** | `http://localhost:3000/` | Full access: PIN `1234`. Import line sheets, modify BOM, advance stages, and assign PICs. |
| **Workshop Stations (LAN)** | `http://10.102.33.68:3000/` | Station PIC access: Execute station hand-offs and manage line queues across factory tablets. |
| **Auditor / Management** | `http://10.102.33.68:3000/?mode=readonly` | View-only: Passwordless login, write actions locked, live auto-refreshing dashboard, PDF audit export. |

---

## Windows 1-Click Operations Toolkit

Five standalone Windows batch scripts are provided in the repository root for non-technical factory operators:

* **`start-erp.bat`**: Automatically resolves the active LAN/Wi-Fi IPv4 address, displays shareable links, opens the default browser, and launches Vite on `0.0.0.0:3000`.
* **`stop-erp.bat`**: Terminates any running ERP process on port 3000 without requiring Task Manager.
* **`backup-erp.bat`**: Creates an instant timestamped backup of the factory database into `backups/factory-db-backup-YYYYMMDD_HHMMSS.json`.
* **`restore-seed-db.bat`**: Re-seeds the database from the original 544-style master line sheet after taking an automatic safety backup.
* **`setup-autostart.bat`**: Registers a shortcut in the Windows Startup directory (`shell:startup`) so the ERP boots automatically when the host computer powers on.

---

## Development & Verification

### Prerequisites
* Node.js 18+ (tested with Node.js v20+)
* Local network / Wi-Fi connection for multi-device access

### Installation
```bash
npm install
```

### Running the Development Server
```bash
npm run dev
# Server starts on 0.0.0.0:3000
```

### Running Unit Tests
```bash
npx tsx --test src/utils/footwearErpLogic.test.ts
# 20/20 unit tests verifying process handoffs, FST gates, BOM calculations, and viewer security
```

### Compiling Production Build
```bash
npm run build
```

---

## Confidentiality Notice

This software and its bundled footwear line sheets contain proprietary development data for PT Parkland World Indonesia 2. All data must remain on internal factory premises. Do not make this repository public or deploy to unauthenticated public cloud hosting.
