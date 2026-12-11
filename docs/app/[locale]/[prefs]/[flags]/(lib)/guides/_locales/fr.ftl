-brand = FairGarden

greeting = Bonjour, { $name } !

seed-count =
    { $count ->
        [0] Aucune graine semée
        [one] Une graine semée
       *[other] { $count } graines semées
    }

rendered-on = Rendu pour le { DATETIME($day, dateStyle: "long") }

plant-seed = Semer une graine
    .title =
        { $count ->
            [0] Semer la première graine
            [one] Semer une deuxième graine
           *[other] Semer une graine de plus, après { $count }
        }

whose-garden =
    { $gardener ->
        [female] Son jardin à elle
        [male] Son jardin à lui
       *[other] Leur jardin
    }

harvest = La récolte pesait { NUMBER($kilograms, maximumFractionDigits: 1) } kg.

tagline = { -brand } grandit avec sa communauté.

seed-packet = Sachet de graines
    .title = Un sachet de graines de tomates anciennes

# Variables:
#   $gender (String) - Who signed in: "female", "male", or anything else.
signed-in =
    { $gender ->
        [female] { $name } est connectée.
        [male] { $name } est connecté.
       *[other] { $name } est connecté·e.
    }

explorer-count = Graines
explorer-gender = Genre
explorer-language = Langue
gender-female = Féminin
gender-male = Masculin
gender-other = Autre

seed-price = Un sachet coûte { $price }.
planted-at = Semées le { DATETIME($at, weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "numeric", timeZoneName: "short") }

formatting-weight = Récolte, en kilogrammes
formatting-price = Prix d’un sachet
formatting-currency = Devise
formatting-time-zone = Fuseau horaire

zone-in-server = Dans un composant serveur
zone-in-client = Dans un composant client
zone-auto = Là où vous êtes
