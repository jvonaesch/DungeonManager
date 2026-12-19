<!-- release-notes-base: v0.5.1-beta -->
<!--
  Notes of the NEXT release. The tag above is the latest release these notes were started after. Claude sessions: read
  CLAUDE.md ("Release notes") before touching this file. Everything from the line "## Notes

### App

- Game systems: each campaign has one. D&D 5e stays the default (and is what every existing campaign uses); it can be switched off per campaign in Settings → Play → Game system, where the default for new campaigns is set too. The *Create a campaign* form lets you pick the system.
- Extensions: import extensions (`.dmext` files) under Settings → App → Extensions, switch them on and off, update and remove them. An extension can bring its own game system, sheet sections and example campaign. Importing is the opt-in: an imported extension needs no experimental switch. Extensions can bring creature sources: the Draw Steel extension searches the Steel Compendium (From Steel Compendium… in initiatives and parties), with settings for where and how its files are read and a way to import downloaded files.
- Desktop: saving the global libraries no longer crashes the app with an error dialog when Windows refuses to replace the file.
- Experimental: Draw Steel is now an extension to import from its own repository (github.com/jvonaesch/dungeon-manager-draw-steel): characteristics, stamina and recoveries, skills, power-roll abilities with tiers, Edge and Bane common rolls, the respite and a Draw Steel example campaign.
- The Futuristic theme is now called LoFi and cyberpunk: neon pink and cyan on violet-black, new fonts, and a text size that matches the other themes. Two new themes: the bold Cyber and the monochrome SciFi.
- Phones: the Back button closes menus and popups and goes back in the tab history instead of leaving the app
