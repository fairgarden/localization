-brand = FairGarden

plain = Welcome back
variable = Welcome back, { $name }
term = Sign in to { -brand }
attribute =
    .title = Open the settings
plural =
    { $count ->
        [one] You have one new message
       *[other] You have { $count } new messages
    }
number = Storage used: { NUMBER($size, maximumFractionDigits: 1) } GB
date = Last signed in { DATETIME($when, dateStyle: "medium") }
