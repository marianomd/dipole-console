# Dipole Console

The companion application for [Dipole](https://github.com/marianomd/dipole), a customizable layer on Ferrite
for the Radtel RT-950 Pro. Based on [Ferrite Console](https://github.com/FerriteFW/console), with support for
Dipole's shortcuts, Watch modes and receiver preferences.

## Download and use

### Console online

**[Open Dipole Console in your browser](https://marianomd.github.io/dipole-console/)**

Use desktop **Chrome or Edge** to connect by programming cable or Bluetooth.
The online Console follows the latest **development build**. The downloads below include the exact
firmware for the published release.

Cable audio needs **Live View → High speed**, then **Listen**.

### Release downloads

**Dipole Console 1.3.0** includes **Dipole firmware 1.3.0**. Firmware and Console share one release version.

**Windows:** download [Dipole Console 1.3.0 — portable x64](https://github.com/marianomd/dipole/releases/download/dipole-v1.3.0/dipole-console-1.3.0-windows-x64.exe)
from the firmware release and run it. Verify it with the matching `SHA256SUMS-windows.txt`.

The [HTML ZIP](https://github.com/marianomd/dipole/releases/download/dipole-v1.3.0/dipole-console-1.3.0-html.zip)
is available as a browser alternative: extract it and open `dipole-console.html` in desktop Chrome or Edge.
Both distributions include the matching signed Dipole firmware, backup reader and restorer. The HTML ZIP
also includes the complete offline user guide. Downloads are mirrored in [Console releases](https://github.com/marianomd/dipole-console/releases).

Automatic firmware and application update offers are disabled; use the bundled firmware or an explicitly
selected Dipole `.ffw`. Dipole's release key and application identity are separate from Ferrite's.
Follow the guided backup/install procedure and keep the cable connected until verification finishes.

## Dipole additions

- **Offline HF station catalogue:** import a seasonal EiBi `sked-*.csv` in Radio Settings, then update the
  catalogue over the programming cable. The radio's HF station list shows local times and countdowns,
  and the HF receiver shows the name of a scheduled station at the tuned frequency. Source schedules stay
  in UTC; displays use the radio's existing time zone. Catalogue updates keep the firmware, memories and settings; the radio
  restarts after verification. A listed schedule does not confirm that a station can be received.

- **HF signal history in Live View:** show the same RF history as the radio beside the tuned frequency,
  including over Bluetooth, with the radio's display palette. Requires supporting firmware.

- **Zone after RX: Return / Stay:** choose whether a completed Zone Watch reception restores the reference channel or keeps the heard memory selected. The choice is saved in custom backups/codeplugs and verified after writing.


Choose the Ultraviolet Colour palette or **0 7 3 5, Airband 8.33** (ICAO name/Frequency) in Radio Settings.
**0 7 3 4, Colour** keeps its existing path. Use the matching firmware for the current settings format.

- **AM scan Normal/Fast and HF AC filter:** edit the optional saved receive
  preferences on supporting firmware. Controls appear only when the radio supports them; custom
  backup v5 includes both, with older backup formats still accepted. Manual BFO remains in the radio's HF memory.

- **HF scope:** edit saved SI4732 scope bars, point spacing and extra settling on supporting firmware.
  Backup v7 carries these optional fields and preserves reserved bytes; v1–v6 remain readable. Unsupported
  targets are detected before restore writes begin. Editing these preferences never transmits.

- **Pager names:** read, edit and back up up to 16 capcode/name pairs on supporting firmware. Pager settings
  and decoded pages are grouped under Decoders. The new optional list is kept in custom codeplugs.
- **Colour palette:** the additional monochrome theme and its saved colour appear with Radio Settings.
  Existing Dipole theme IDs, LP assignments and receiver preferences are preserved.

- **Unified Squelch method:** Chip, Calibrated and Adaptive share one selector; parameters are disabled outside Adaptive. New method backups require supporting firmware and are verified after writing.
- **Adaptive software squelch:** edit the learned-noise-floor profile, RSSI margin, noise gates and timing controls in Dipole settings on supporting firmware. Preferences travel with custom backups and codeplugs; learned floors stay in the radio’s RAM.

- **14 radio display themes**, including the original four and Colour, eight additional colour/LCD palettes,
  and Olive LCD. The matching firmware provides the same choices in MENU 0 7 1.
- **Radio Settings > 0 1 6 6, Channel SQL:** Ignore uses the slot's SQL on all memories; Use enables saved
  channel overrides. The control appears on supporting firmware.
- **Software squelch by default:** the firmware applies Software to older settings once;
  **0 9 5** can still select Chip and retain that choice. An explicit Chip choice is retained.
- Dipole identity and firmware release-key verification, with package product matching.
- **Settings > Dipole settings:** edit all ten LP assignments and all five Watch modes. Supporting firmware
  also exposes saved HF arrow-repeat (30–1000ms, default 150ms) and AM dwell (10–200ms, default 50ms) intervals.
  Enter full menu paths such as **033** for HF mode or **0167** for Skip toggle on Home, quick settings **1-9**,
  or blank for the factory action.
  Assign **072** to cycle the Home layouts directly from the chosen long press.
  Writing first saves a custom-state backup, then reads the result back for verification.
- Versioned **`.dipole` codeplugs**, including custom LP/Watch and available timing settings when read in the Settings page.
  Existing Ferrite `.ferrite` v1/v2 codeplugs can be imported; new exports use `dipole-codeplug` v1.
- Correct version comparison for beta/release-candidate versions and final releases.
- Channel/zone writes report readback failures instead of indicating unverified success.

The base tools include channels/zones, settings, APRS, remote screen/keys, cable audio, full SPI backup,
firmware installation and restoration. Console never keys the transmitter or writes calibration.

## Back up and return to Ferrite

Before installation, keep the complete firmware `.ffw` for the version currently installed. Read and export
all desired settings/lists, and save a **fresh full SPI backup**, completing saved-file verification.
Codeplugs include only the parts read or loaded into Console, including unwritten edits. Visit Settings
and read **Dipole settings** before saving if custom LP/Watch values must be included.

A full SPI backup contains the saved custom state but **does not contain the running MCU firmware**.
Keep both the firmware package and the verified full backup. This release retains SPI layout3 and the current
settings/DPLE/DPLW schemas; renumbering the product does not reset configuration.

Use the matching original Ferrite Console and the saved official complete Ferrite `.ffw` for an intentional
return to Ferrite. Restore reviewed configuration/backups when necessary; older writers may discard Dipole
extensions. **Back to stock** restores the manufacturer's firmware, not Ferrite.

## Build and validation

Clone this checkout beside the firmware checkout named `ferrite`. `firmware-revision` pins the firmware/core
commit used for this release. Check out that revision before building; use the toolchains in each repository.
See [DEVELOPING.md](DEVELOPING.md) for dependencies and build commands. `npm run build:single` creates the
standalone distribution; `npm run build:app` prepares the native frontend. Normal firmware builds use `tx`,
not the diagnostic `tx-bench` variant.

Each release states **Up to date with Ferrite X.Y.Z** and lists any included post-release improvements.
Generate that block with `python tools/upstream-notes.py` in the firmware checkout at `firmware-revision`;
the firmware release also carries the verified block as `UPSTREAM.md`.

Bugs and ideas: [Dipole Console issues](https://github.com/marianomd/dipole-console/issues).

## Attribution and licence

Derived from Ferrite Console. The original [PolyForm Noncommercial 1.0.0 licence](LICENSE.md) and third-party
notices apply. This is an independent derivative, not an official FerriteFW release.

The original Ferrite work is credited to Alex Harvey. Additional Dipole customizations are credited to
their respective contributors, as recorded in the project history. The upstream notice below is retained
as required by Ferrite's licence.

Required Notice: Copyright 2026 Alex Harvey (https://ferritefw.dev)

## Compatibility

The complete [Dipole user guide](https://marianomd.github.io/dipole/manual/) has a dedicated Changes from
Ferrite view and marked Dipole topics. A self-contained offline copy is included in the HTML ZIP.

Packages that include `airlines.bin` require the matching Console build. It validates the table's
own FAIR header, version, row count and CRC before writing only its existing reserved SPI region. This adds no
settings migration and preserves channel, squelch, shortcut and Watch preferences. Earlier Console builds may
reject packages containing this optional part; earlier published downloads remain unchanged.

Console supports Dipole's optional ACARS frequency list in Radio Settings. These eight
frequencies travel with settings backups and codeplugs; firmware without the record shows them as unavailable.
The source pin follows the reviewed Ferrite baseline in the firmware release notes, retaining Dipole shortcuts, Watch,
software squelch and saved HF/AM timing controls. Earlier published downloads remain unchanged.

### Current development compatibility

The current source integrates Console 0.9.14 (`6885d95`) and matches the firmware integration
through Ferrite 0.9.14 (`a399b6da`), retaining Dipole settings, signing and live HF/scope views.
Channel copying, Find, multiple selection and range-preset preservation are included. Radio Settings includes Dim, PTT B and the FM audio filters; APRS Settings includes
SmartBeacon presets and 70 cm frequencies. Channel sorting, zone/channel deletion, pre-write recovery,
long link streams, picture slots and radio-palette Live View follow the integrated firmware.
Second-slot SSTV uploads require Dipole's read-only capability response; independent product version
numbers are never used to authorise writing over an older radio's received-picture slot.

## GitHub Pages deployment

The public site is built from the Console revision and its exact `firmware-revision` pin. With the matching
signed firmware bundle already prepared, set `VITE_BASE_PATH=/dipole-console/` and run `npm run build:app`.
Publish only the resulting `dist/` files on `gh-pages`, with `.nojekyll` and no `CNAME`. Pages serves that branch's
root. Keep development harnesses disabled. The web build carries the signed firmware matching its Console;
it does not modify previously published release downloads.
