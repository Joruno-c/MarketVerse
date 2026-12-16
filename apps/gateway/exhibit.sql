CREATE TABLE gallery (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE CHECK(length(id) = 32),
  published INTEGER NOT NULL,
  design TEXT NOT NULL CHECK(length(design) <= 512),
  removal TEXT NOT NULL CHECK(length(removal) = 64)
);
--> statement-breakpoint
CREATE INDEX gallery_window ON gallery(published);
