-- #319: the photo of an event is the id of an app's cover or a WebP data URL of
-- at most 2 MB (base64: 2796227 characters with the prefix). The API checks the
-- same; this is the last line of defence.
ALTER TABLE "event" ADD CONSTRAINT "event_image_url_length" CHECK ("imageUrl" IS NULL OR char_length("imageUrl") <= 2796227);
