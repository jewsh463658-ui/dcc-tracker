# Crawler's Codex

An unofficial, fan-made, spoiler-locked tracker for the *Dungeon Crawler Carl* book series by Matt Dinniman.
It's a static site (plain HTML, CSS and JavaScript, no build step), so it runs anywhere that serves files, including GitHub Pages.

## What's in it

- **Dashboard:** every book on one scrolling page. Book cards tilt and settle as you scroll down the "shaft".
- **Spoiler locks:** every book starts locked. You can't see or open anything in a book until you tick "I agree to see spoilers" for that book. Unlocks are saved only in your browser, and you can lock books again.
- **Per book:**
  - a summary and a timeline of key moments
  - every featured character with an original 64×64 pixel badge, their role, status at the end of the book, and the chapters they appear in (with a chapter strip)
  - all achievements the wiki lists for that book's floors, with what each is for and its reward
  - a reading-progress slider that can hide characters you haven't reached yet
- **3D floor maps:** a full-screen, interactive model of every floor (rotate, pinch to zoom, pan). Tap a glowing beacon to fly to a featured room and step through rooms with Prev/Next.
- **3D room maps:** every featured room also has its own, more detailed full-screen map (brick walls, flickering torches, shadows, furniture and props chosen from the room's kind and description). Tapping a room in any list opens it.

| Book | Title | Floors | Characters | Achievements | Rooms |
|---|---|---|---|---|---|
| 1 | Dungeon Crawler Carl | 1, 2 | 37 | 57 | 17 |
| 2 | Carl's Doomsday Scenario | 3 | 49 | 12 | 12 |
| 3 | The Dungeon Anarchist's Cookbook | 4 | 50 | 16 | 12 |
| 4 | The Gate of the Feral Gods | 5 | 52 | 15 | 10 |
| 5 | The Butcher's Masquerade | 6, 7 | 59 | 19 | 15 |
| 6 | The Eye of the Bedlam Bride | 8 | 70 | 33 | 10 |
| 7 | This Inevitable Ruin | 9 | 64 | 2 | 10 |
| 8 | A Parade of Horribles | 10, 11 | 70 | 6 | 15 |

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
- `js/room3d.js`: the detailed 3D room maps
- `data/books.json`: the book list
- `data/bookN.json`: one file per book (summary, key moments, characters, achievements, floors and rooms). Add a book by adding a file and an entry in `books.json`.
- `vendor/`: three.js r170 and its OrbitControls (MIT license, see `vendor/THREE-LICENSE`)

## About the content

- Summaries, character notes, achievement explanations and room descriptions are written in our own words. Achievement titles are given as the wiki lists them.
- No cover art, wiki images or book text are copied or linked. The book "covers" are original cover-style tiles (title, number, colours and a simple emblem), not the publishers' covers.
- Character badges are original pixel art built from each character's species, kind and role with a name-seeded generator. They are not drawings of the characters and aren't meant to look like any specific one.
- The 3D maps are stylized models based on the wiki's descriptions of each floor's layout, not copies of any map.
- Anything uncertain is marked with "?" in the data.

### Known gaps

- The wiki has no achievement table for the ninth floor, so Book 7 only lists two unnamed achievements its chapter summaries mention. Several achievements earned on the eighth floor and opened in Book 7 are listed under Book 6.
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
