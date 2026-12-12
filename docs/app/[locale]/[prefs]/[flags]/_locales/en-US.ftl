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

## The words of the design system's parts, which bring none of their own.

# The link past the header, for keyboards and screen readers.
skip-link = Skip to main content
home = FairGarden Localization home
menu = Menu
# The name of the row above the header, for screen readers.
utility = Utility
close = Close
# The sidebar's name, for screen readers.
documentation = Documentation
# After a link to another site, for screen readers.
external-site = (external site)

search = Search
search-close = Close search
# Variables:
#   $query (String) - What the reader typed.
search-empty = No results for ‘{ $query }’
# Variables:
#   $count (Number) - How many results there are.
#   $elapsed (String) - How long they took, with its unit.
search-status = Found { $count } in { $elapsed }
# The shortcut's keys, as a keyboard in this language prints them.
key-control = Ctrl
key-escape = esc

notifications = Notifications
# Variables:
#   $position (Number) - The toast in view.
#   $total (Number) - How many are waiting, with it.
notifications-queue = { $position } of { $total }
status-info = Information
status-success = Success
status-warning = Warning
status-danger = Error

## Code blocks and demos. In each, $file (String) is the file's name.

code-files = Files
code-variant = Variant
code-transform = Transpile to JavaScript
# Variables:
#   $target (String) - The language it is switching to.
code-switching = Switching to { $target }…
code-more = More actions
code-copy = Copy code
code-copy-file = Copy { $file } source
code-copy-link = Copy link
code-copy-file-link = Copy { $file } link
code-view-source = View source
code-view-file-source = View { $file } source
code-copy-markdown = Copy all files as Markdown
code-reset = Reset edits
code-show-all = Show all lines
# Variables:
#   $lines (Number) - How many lines the file has.
code-show-all-lines = Show all { $lines } lines
code-show-fewer = Show fewer lines
code-copied = Code copied
code-copied-file = { $file } copied
code-copied-link = Link copied
code-copied-markdown = Markdown copied
code-copy-failed = Couldn’t copy the code
code-copy-failed-file = Couldn’t copy { $file }
code-copy-failed-link = Couldn’t copy the link
code-copy-failed-markdown = Couldn’t copy the Markdown
code-copy-failed-reason = The browser didn’t allow access to the clipboard.

## The API tables.

types-prop = Prop
types-data-attribute = Data attribute
types-css-variable = CSS variable
types-property = Property
types-parameter = Parameter
types-type = Type
types-description = Description
types-default = Default:
types-returns = Returns
