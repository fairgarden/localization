## The site's own chrome, translated as an app's would be.

site-name = FairGarden Localization

# The site's description, for search engines and link previews.
site-description = Fluent translations for React: compiled at build time, typed from the source locale, formatted on the server.

# The link to the page in the other locale, in that locale's language.
other-locale = Lire en français

## The banner that offers the page in the reader's own language, written in
## that language: this one is for an English browser on a French page.

language-banner-title = This page is in English too.
language-banner-message = Your browser asks for English. Read the site in it from now on?
language-banner-switch = Switch to English
# Variables:
#   $language (String) - The page's locale, which the reader may keep instead.
language-banner-stay =
    { $language ->
        [fr] Stay in French
       *[other] Stay in this language
    }
# The status glyph's accessible name.
language-banner-status = Note
