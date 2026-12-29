# Valentine’s Day theme

Open **Admin → Themes** to manage the storefront theme.

- **Preview Valentine’s privately** opens the storefront with the theme in your browser. The preview strip lets you stop it. Customers continue to see the live theme.
- **Activate Valentine’s now** switches the public storefront to Valentine’s Day. The manual selection remains active until another manual choice is made or schedules are resumed.
- **Use native now** switches the public storefront to the everyday GiftPing theme. This is also a manual choice.
- **Resume schedules** returns control to saved schedules. The panel identifies the theme currently selected by the schedule. If no schedule is live, the native theme is used.
- **Schedule a theme** creates a date window. Dates use India time and the end date is inclusive. An overlap warning identifies other active windows. Among live windows, the most recently started wins, with creation time breaking ties. A manual choice takes precedence until schedules are resumed.
- The **Valentine’s Day motion** switches control letter arrival, drifting petals and the wax-seal glint independently. Save the switches to apply them. Reduced-motion preferences suppress these effects.

The theme uses the registered `valentines` ID, the shared design tokens and code-drawn CSS/SVG decoration. Theme resolution gives priority to an admin’s private preview, then the manual storefront choice, then the schedule, and finally native. A missing manual choice uses the schedule. The settings use the existing `platform_settings` table and the existing schedule uses `site_themes`.

The manual theme and schedule are cached for up to 60 seconds. Admin changes invalidate their cache. Existing pages already open in a visitor’s browser may continue to show their previously rendered theme until navigation or refresh.
