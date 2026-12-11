-brand = FairGarden

hello = Bonjour, { $name } !
funds-due = Vous devez { NUMBER($total, minimumFractionDigits: 2) } plus { $tax } de taxe.
emails =
    { $count ->
        [one] Un nouveau courriel
       *[other] { $count } nouveaux courriels
    }
welcome = { hello } Bienvenue sur { -brand }.
search =
    .placeholder = Rechercher dans { -brand }
    .aria-label = Rechercher { $query }
