# Crawler's Codex

An unofficial, fan-made, spoiler-locked tracker for the *Dungeon Crawler Carl* book series by Matt Dinniman.
It's a static site (plain HTML, CSS and JavaScript, no build step), so it runs anywhere that serves files, including GitHub Pages.

## What's in it

- **Search everything:** the magnifier in the top bar searches characters, spells, skills, gear, achievements, loot boxes, floors and rooms across every unlocked book (locked books are never searched). Tap a result to jump to it.
- **Dashboard:** every book on one scrolling page. Book cards tilt and settle as you scroll down the "shaft".
- **Spoiler locks:** every book starts locked. You can't see or open anything in a book until you tick "I agree to see spoilers" for that book. Unlocks are saved only in your browser, and you can lock books again.
- **Per book:**
  - a summary and a timeline of key moments
  - every featured character with an original 128×128 pixel badge drawn for that book (race changes and described colouring are applied book by book), their role, status at the end of the book, and the chapters they appear in (with a chapter strip)
  - for the main party: level, stats (where the wiki gives them), spells, skills and gear at the end of each book; other characters show gear seen with them
  - all achievements the wiki lists for that book's floors, with what each is for and its reward
  - a reading-progress slider that can hide characters you haven't reached yet
  - **Loot Boxes:** the boxes opened in that book, each an original animated drawing styled by tier. Boxes the books describe get their own shape (clockwork Legendary chests, a goblin box of silver scraps, a footlocker pet box, and boxes shaped like a skull, a turkey, a goat's head or a snake's head). Tap a box to open it and its contents pop out as cards; tap a card to open that item in the Gear tab (or a search when no Gear entry matches); tap the box again to close it. Includes a guide to the tiers
  - **Gear:** notable items from that book with original pixel pictures drawn from each item's type and described colours, what they do and who owns them
  - long descriptions fold to a few lines with a Show more / Show less toggle
- **3D floor maps:** a full-screen, interactive model of every floor (rotate, pinch to zoom, pan), laid out from the wiki's written descriptions: the grid of squares with four neighborhoods each on Floors 1 and 2, the ruined city with walled villages on Floor 3, the knot of subway lines and the Abyss on Floor 4, the egg-carton of domes on Floor 5, the jungle with Zockau in the north and the white cube in the southeast on Floor 6, the corkscrew of pods on Floor 7, a round Earth replica on Floor 8, the wagon wheel on Floor 9, seven themed tracks on Floor 10 and the parade route on Floor 11. Trains, floats, ghosts and racers move. Tap a glowing beacon to fly to a featured room and step through rooms with Prev/Next.
- **Street view:** press 🚶 on any floor map, click or tap a spot to place your figure, pick a figure (crawler, cat, goblin, knight, mage or robot; generic types, not characters from the books), then click the figure or Start walking. W A S D or arrow keys walk, Shift runs, drag looks, Space jumps, F toggles flying (Space up, C down), V switches between behind-the-figure and first-person views; touch screens get a stick and buttons. Walk up to a beacon and press Walk in (or Enter) to step into that room, then walk out of its open side or press Leave the room. Every room map has its own 🚶 button too.
- **Map detail:** world-mapped textures (brick, stone, wood, grass, sand and more), shadows, and thousands of small pieces at street level: grass and weeds, rubble, puddles, crates, lamp posts, benches, parked cars, cones and fences.
- **3D room maps:** every featured room has its own hand-written scene: open-air places get sky and ground with no walls, others are caves, tunnels, rail cars, station platforms, glass pods, fighting pits or walled rooms, and each boss room has its own layout. Tapping a room in any list opens it.

| Book | Title | Floors | Characters | Achievements | Rooms | Boxes | Gear |
|---|---|---|---|---|---|---|---|
| 1 | Dungeon Crawler Carl | 1, 2 | 39 | 57 | 17 | 10 | 16 |
| 2 | Carl's Doomsday Scenario | 3 | 52 | 13 | 12 | 9 | 10 |
| 3 | The Dungeon Anarchist's Cookbook | 4 | 54 | 17 | 12 | 11 | 12 |
| 4 | The Gate of the Feral Gods | 5 | 63 | 21 | 10 | 18 | 16 |
| 5 | The Butcher's Masquerade | 6, 7 | 66 | 19 | 15 | 16 | 12 |
| 6 | The Eye of the Bedlam Bride | 8 | 79 | 34 | 10 | 15 | 12 |
| 7 | This Inevitable Ruin | 9 | 96 | 11 | 10 | 10 | 11 |
| 8 | A Parade of Horribles | 10, 11 | 104 | 9 | 15 | 6 | 11 |

## Run it locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000. (Opening `index.html` straight from disk won't work, because the browser blocks loading the data files that way.)

## Project layout

- `index.html`, `css/app.css`
- `js/main.js`: routing, dashboard, spoiler locks, book pages
- `js/sprites.js`: generates the pixel badges in the browser
- `js/floor3d.js`: the 3D floor maps (uses three.js)
- `js/floorgen.js`: the builders for each floor's model
- `js/room3d.js`: the 3D room viewer
- `js/scenes.js`: one scene description per featured room
- `js/walk.js`: the first-person walking controls
- `js/surface.js`: the generated surface textures
- `js/props.js`: the library of original set pieces used by rooms and floors
- `data/books.json`: the book list
- `data/bookN.json`: one file per book (summary, key moments, characters, achievements, floors and rooms). Add a book by adding a file and an entry in `books.json`.
- `vendor/`: three.js r170 and its OrbitControls (MIT license, see `vendor/THREE-LICENSE`)

## About the content

- Summaries, character notes, achievement explanations and room descriptions are written in our own words. Achievement titles are given as the wiki lists them.
- No cover art, wiki images or book text are copied or linked. The book "covers" are original cover-style tiles (title, number, colours and a simple emblem), not the publishers' covers.
- Character badges are original pixel art built from generic parts picked by each character's species, kind and role. Where the books describe a character's skin, hair or eye colour, the badge uses it; where they don't, humans get one neutral skin tone (skin tone is never guessed from where someone comes from). Signature outfits and props are left out on purpose. The badges aren't meant to be drawings of the characters.
- Gear pictures and loot boxes are original pixel art and SVG drawings of generic objects; item and box names are given as the wiki lists them.
- The 3D maps are stylized models based on the wiki's descriptions of each floor's layout, not copies of any map.
- Anything uncertain is marked with "?" in the data.

### Known gaps

- The wiki's ninth-floor achievement table is empty, so Book 7's 11 achievements come from the wiki's individual achievement pages. Achievements earned on one floor but announced in the next book are listed under the book that announces them.
- Stats are only partly known: the wiki gives full stat lines for some books and characters and none for others.
- Chapter lists come from the wiki's chapter summaries, so minor characters may appear in more chapters than listed. A few characters have no chapters listed.
- "Earned by" for most achievements is a best guess from the plot, because the wiki's tables don't say who earned them.
- Species, class and first-appearance details for some minor characters are marked "?".
- Book 5's exact publication date wasn't confirmed.

## Sources

- Dungeon Crawler Carl Wiki (fandom), including each floor's page, the "Floor N Achievements" tables and the "Book N Chapter Summaries" pages
- Book 1: https://dungeon-crawler-carl.fandom.com/wiki/Dungeon_Crawler_Carl_(Book)
- Book 2: https://dungeon-crawler-carl.fandom.com/wiki/Carl%27s_Doomsday_Scenario_(Book)
- Book 3: https://dungeon-crawler-carl.fandom.com/wiki/Dungeon_Anarchist%27s_Cookbook_(Book)
- Book 4: https://dungeon-crawler-carl.fandom.com/wiki/The_Gate_of_the_Feral_Gods_(Book)
- Book 5: https://dungeon-crawler-carl.fandom.com/wiki/The_Butcher%27s_Masquerade_(Book)
- Book 6: https://dungeon-crawler-carl.fandom.com/wiki/The_Eye_of_the_Bedlam_Bride_(Book)
- Book 7: https://dungeon-crawler-carl.fandom.com/wiki/This_Inevitable_Ruin_(Book)
- Book 8: https://dungeon-crawler-carl.fandom.com/wiki/A_Parade_of_Horribles_(Book)
- Wikipedia and Penguin Random House for the list of books

Not affiliated with Matt Dinniman, Dandy House, Ace or Penguin Random House.
