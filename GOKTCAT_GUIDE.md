# Go'ktcat World Page - Quick Guide

## Adding Timeline Entries

Each age in the timeline is a card in a horizontal scrollable section.

### Add a New Age

Find the `.timeline` section in `dnd-world.html` and add a new article:

```html
<article class="age-entry">
    <div class="age-marker"></div>
    <div class="age-content">
        <h3>Your Age Name</h3>
        <p class="age-period">Age 1951 - 2000</p>
        <p class="age-text">
            Description of this historical period goes here. Keep it to 2-3 sentences 
            so it fits nicely in the card.
        </p>
    </div>
</article>
```

The marker dot and horizontal scrolling are automatic.

---

## Adding Region Events

Each region has a "Recent Events" section with blog-like entries.

### Add a New Event to a Region

Find your region (U'Unbar, Duns, Dunsirvet, Eroyos, or Fefnir) and locate its `region-updates` div. Add:

```html
<div class="news-entry">
    <p class="news-date">Year, Season</p>
    <p class="news-title">Event Title</p>
    <p class="news-text">
        Brief description of what happened in the world. This can be a campaign 
        event, political development, or discovery.
    </p>
</div>
```

Add as many events as you want - they stack automatically.

---

## Adding Region Maps

Replace the `?` placeholder with an image.

### Update a Region Map

Find the region's `.region-map` div:

```html
<div class="region-map">
    <div class="map-placeholder">?</div>
</div>
```

Replace it with:

```html
<div class="region-map">
    <img src="Media/Pieces/GoKtcat/U_Unbar_Map.png" alt="U'Unbar Map" 
         style="width: 100%; height: 100%; object-fit: cover;">
</div>
```

---

## Customizing Region Details

Each region has sections for:
- **Overview:** One paragraph description
- **Key Locations:** List of important places
- **Notable Factions:** List of groups/organizations
- **Current Ruler:** Who's in charge

Just edit the text directly in the HTML. Structure is automatic.

---

## Deploying Changes

```bash
git add dnd-world.html
git commit -m "Update Go'ktcat world"
git push origin main
```

Page updates on GitHub Pages within 1-2 minutes.

---

## That's It

No CSS to touch. No build steps. Just HTML text editing. The page handles the rest.
