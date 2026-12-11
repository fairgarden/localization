-brand = FairGarden

## Greetings

# Greets someone by name.
# Variables:
#   $name (String) - Who is signed in.
hello = Hello, { $name }!

# What is owed.
funds-due = You owe { NUMBER($total, minimumFractionDigits: 2) } plus { $tax } tax.

emails =
    { $count ->
        [one] One new email
       *[other] { $count } new emails
    }

welcome = { hello } Welcome to { -brand }.

search =
    .placeholder = Search { -brand }
    .aria-label = Search for { $query }

only-english = Only in English
