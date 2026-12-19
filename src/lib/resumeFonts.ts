/**
 * Self-hosted fonts used ONLY by the resume feature ("Template default" stack:
 * Poppins headings, Inter / Noto Sans Devanagari body).
 *
 * Never import this file statically — load it through `loadResumeBaseFonts()`
 * in ./cvFonts so Vite splits it into its own on-demand CSS chunk and the main
 * site bundle does not grow.
 */
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
// Latin glyphs of Noto Sans Devanagari (the site bundle only ships its Devanagari subset);
// the resume body stack starts with Noto Sans Devanagari, as it did with Google Fonts.
import '@fontsource/noto-sans-devanagari/latin-400.css';
import '@fontsource/noto-sans-devanagari/latin-600.css';

export const RESUME_FONTS_LOADED = true;
