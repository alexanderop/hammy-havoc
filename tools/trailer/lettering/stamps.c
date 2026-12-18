// Optional source for the antialiased title masks. The film only needs the baked PNG.
#include <ft2build.h>
#include FT_FREETYPE_H
#include <stdio.h>
#include <stdlib.h>

int main(void) {
  FT_Library library;
  FT_Face face;
  if (FT_Init_FreeType(&library) ||
      FT_New_Face(
          library,
          "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff",
          0, &face))
    return EXIT_FAILURE;
  const char *titles[] = {"11 ARENAS",    "8 PLAYERS",        "SLIPSTREAM",
                          "23 POWER-UPS", "CAPTURE THE FLAG", "MAP WORKSHOP",
                          "PHOTO FINISH", "0.027 SEC",        "PLAY FREE IN YOUR BROWSER"};
  for (size_t n = 0; n < sizeof titles / sizeof *titles; n++) {
    if (FT_Set_Pixel_Sizes(face, 0, n == 8 ? 102 : 144))
      return EXIT_FAILURE;
    unsigned char mask[128][1280] = {0};
    int left = 18;
    for (const char *p = titles[n]; *p; p++) {
      if (FT_Load_Char(face, *p, FT_LOAD_RENDER))
        return EXIT_FAILURE;
      FT_GlyphSlot glyph = face->glyph;
      FT_Bitmap bitmap = glyph->bitmap;
      for (unsigned j = 0; j < bitmap.rows; j++)
        for (unsigned i = 0; i < bitmap.width; i++) {
          int x = left + glyph->bitmap_left + (int)i, y = 114 - glyph->bitmap_top + (int)j;
          if (x < 0 || x >= 1280 || y < 0 || y >= 128)
            return EXIT_FAILURE;
          mask[y][x] = bitmap.buffer[j * bitmap.pitch + i];
        }
      left += glyph->advance.x / 64;
    }
    fprintf(stderr, "%s %d\n", titles[n], left);
    if (fwrite(mask, 1, sizeof mask, stdout) != sizeof mask)
      return EXIT_FAILURE;
  }
  FT_Done_Face(face);
  FT_Done_FreeType(library);
}
