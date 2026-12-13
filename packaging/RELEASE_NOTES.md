Snap Forge builds, rates and improves Marvel Snap decks on your own computer, with an emphasis on creative decks that still work. These downloads include their own Node.js, so there is nothing else to install.

**New in 0.2**
- Collection browser: the Collection page now shows every released card. Click a card to mark it owned (unowned art is grey), search names and abilities, filter by ownership, energy and series, and sort by name, cost, power or series. Import and per-series marking are still there below the grid.

**Downloads**
- macOS Apple Silicon (M1 and later): `SnapForge-<version>-macos-arm64.zip`
- macOS Intel: `SnapForge-<version>-macos-x64.zip`
- Windows 10/11 (x64): `SnapForge-<version>-windows-x64.zip`

**First run**
1. Unzip and double-click `Snap Forge.command` (macOS) or `Snap Forge.bat` (Windows).
2. The app opens on its Data page. Press **Sync everything**: card data, meta lists and about 600 card images, one image per second (about 10-15 minutes). No card data or images are included in the download.
3. The builds are not signed. macOS may say the developer is unidentified: right-click the file, choose Open, then Open again. Windows SmartScreen: More info, then Run anyway.

A macOS Apple Silicon bundle built the same way was unzipped, started, synced and used to brew decks on a Mac before release. The macOS Intel and Windows builds are built and unit-tested by CI only; they were not run on an Intel Mac or a Windows machine. The builds are unsigned.

Your data is kept in the `data` folder inside the unzipped folder. To update, download the new zip and move the `data` folder across. See `READ ME FIRST.txt` in the zip.

Data comes from Untapped.gg, whose terms allow personal, non-commercial use only; you run the sync yourself. Unofficial fan project, not affiliated with or endorsed by Marvel or Second Dinner.
