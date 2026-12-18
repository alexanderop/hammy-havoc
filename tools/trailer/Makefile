# Run from the repository root. Keep failed renders away from the last good export.
SHELL := /bin/bash
CFLAGS := -std=c17 -O3 -ffast-math -Wall -Wextra -Wpedantic -pthread
SOURCES := $(wildcard tools/trailer/*.c)
RAW := -f rawvideo -pix_fmt rgb24 -s 1920x804 -framerate 30 -i -
VIDEO := -vf scale=out_color_matrix=bt709 -pix_fmt yuv420p -colorspace bt709 \
         -color_trc bt709 -color_primaries bt709 -c:v libx264 -preset medium -crf 19

.PHONY: trailer
trailer:
	@set -eo pipefail; \
	work=$$(mktemp -d); trap 'rm -rf "$$work"' EXIT; \
	$(CC) $(CFLAGS) $(SOURCES) -lm -o "$$work/film"; \
	"$$work/film" cover | ffmpeg -v error $(RAW) -frames:v 1 -q:v 2 "$$work/cover.jpg"; \
	"$$work/film" sound > "$$work/audio.f32"; \
	"$$work/film" picture | ffmpeg -v error $(RAW) -f f32le -ar 48000 -ac 2 -i "$$work/audio.f32" \
	  $(VIDEO) -c:a aac -b:a 256k -movflags +faststart -metadata title="Hammy Havoc | Bring Them Home" \
	  "$$work/trailer.mp4"; \
	test "$$(ffprobe -v error -select_streams v -show_entries stream=nb_frames -of csv=p=0 "$$work/trailer.mp4")" = 2115; \
	mv "$$work/cover.jpg" Hammy-Havoc-Trailer.jpg; \
	mv "$$work/trailer.mp4" Hammy-Havoc-Trailer.mp4

.PHONY: reveal
reveal:
	@set -eo pipefail; \
	work=$$(mktemp -d); trap 'rm -rf "$$work"' EXIT; \
	$(CC) $(CFLAGS) $(SOURCES) -lm -o "$$work/film"; \
	"$$work/film" captions > "$$work/English.srt"; \
	"$$work/film" voices > "$$work/audio.f32"; \
	"$$work/film" reveal | ffmpeg -v error -f rawvideo -pix_fmt rgb24 -s 1280x720 -framerate 30 -i - \
	  -f f32le -ar 48000 -ac 2 -i "$$work/audio.f32" -i "$$work/English.srt" \
	  $(VIDEO) -maxrate 5000k -bufsize 7500k -c:a aac -b:a 256k -c:s mov_text \
	  -metadata:s:s:0 language=eng -metadata:s:a:0 language=eng -disposition:s:0 0 \
	  -movflags +faststart -metadata title="Hammy Havoc | Multiplayer Reveal" "$$work/reveal.mp4"; \
	test "$$(ffprobe -v error -select_streams v -show_entries stream=nb_frames -of csv=p=0 "$$work/reveal.mp4")" = 3060; \
	mv "$$work/English.srt" Hammy-Havoc-Official-Trailer.srt; \
	mv "$$work/reveal.mp4" Hammy-Havoc-Official-Trailer.mp4

# Keep one selectable browser caption track. Preserve the compressed video and sound.
.PHONY: web
web: reveal
	@set -eo pipefail; \
	work=$$(mktemp -d); trap 'rm -rf "$$work"' EXIT; \
	ffmpeg -v error -i Hammy-Havoc-Official-Trailer.mp4 -map 0:v -map 0:a -c copy -movflags +faststart "$$work/reveal.mp4"; \
	ffmpeg -v error -i Hammy-Havoc-Official-Trailer.srt "$$work/en.vtt"; \
	mv "$$work/reveal.mp4" "$$work/en.vtt" public/trailer/

.PHONY: titles
titles:
	@set -eo pipefail; \
	work=$$(mktemp -d); trap 'rm -rf "$$work"' EXIT; \
	$(CC) $(CFLAGS) tools/trailer/lettering/stamps.c $$(pkg-config --cflags --libs freetype2) -o "$$work/stamps"; \
	"$$work/stamps" | ffmpeg -v error -f rawvideo -pix_fmt gray -s 1280x1152 -i - -frames:v 1 "$$work/titles.png"; \
	mv "$$work/titles.png" tools/trailer/reveal/
