## The guides' demos. Each section of an app keeps its messages beside it,
## in a _locales/ folder like this one: these load with the guides only.

-brand = FairGarden

# Greets the reader by name.
# Variables:
#   $name (String) - Who is reading.
greeting = Hello, { $name }!

# How many seeds are in the packet.
# Variables:
#   $count (Number) - How many seeds.
seed-count =
    { $count ->
        [0] No seeds planted yet
        [one] One seed planted
       *[other] { $count } seeds planted
    }

# The day the page was rendered for.
# Variables:
#   $day (Date) - The day.
rendered-on = Rendered for { DATETIME($day, dateStyle: "long") }

# The counter's button, and its title, which useText gives as a string.
# Variables:
#   $count (Number) - How many seeds are planted so far.
plant-seed = Plant a seed
    .title =
        { $count ->
            [0] Plant the first seed
            [one] Plant a second seed
           *[other] Plant one more, after { $count }
        }

# Variables:
#   $gardener (String) - Whose garden: "female", "male", or anything else.
whose-garden =
    { $gardener ->
        [female] Her garden
        [male] His garden
       *[other] Their garden
    }

# Variables:
#   $kilograms (Number) - The harvest's weight.
harvest = The harvest weighed { NUMBER($kilograms, maximumFractionDigits: 1) } kg.

# A term, { -brand }, used inside a message.
tagline = { -brand } grows with its community.

# An attribute is its own component: SeedPacket.Title.
seed-packet = Seed packet
    .title = A packet of heirloom tomato seeds

# Not translated yet: it shows in English on the French page.
not-translated = This sentence has not been translated yet.

## Gender. English needs none here; French agrees the participle with who
## signed in, so its message takes $gender, and so every caller passes it.

# Variables:
#   $name (String) - Who signed in.
signed-in = { $name } is signed in.

## The explorer and the formatting demo's controls.

explorer-count = Seeds
explorer-gender = Gender
explorer-language = Language
gender-female = Female
gender-male = Male
gender-other = Other

# Variables:
#   $price (Number) - What a packet costs, in the currency the code chooses.
seed-price = A packet costs { $price }.

# Written out with its time zone: the zone may be a guess, from where the
# request comes from, and a reader should see which it is.
# Variables:
#   $at (Date) - When the seeds went in.
planted-at = Planted { DATETIME($at, weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "numeric", timeZoneName: "short") }

formatting-weight = Harvest, in kilograms
formatting-price = Price of a packet
formatting-currency = Currency
formatting-time-zone = Time zone

## The time zone demo. The zone itself is the app's, from localization.ts.

zone-in-server = In a server component
zone-in-client = In a client component
# The picker's first choice: no preference, so the zone the request's IP address is in.
zone-auto = Where you are
