
## Inputs:

Asset data:
    - Wind output
    - Solar output
    Q: Hoe weten we hoeveel capaciteit niet verkocht is door asset?
Market data:
    - EPEX
    - Inbalance
    - FCR
    - aFFR
    - mFFRda
Weather data:
    - Windvoorspelling
    - Zonvoorspelling?
    - Temperatuur?

Q: Uit Code_Bonne: wat is Congestion data?


## Functionele eisen:

Neem 7 dagen forecast van beschikbare marktdata. Optimaliseer revenues voor komende zeven dagen met beschikbare capaciteit.

Trigger is (aanloop naar) elk beslismoment. Als er met niet-toegezegde capaciteit meer winst te behalen is dan uitgangspunt (laatste plan) dan wisselen we van strategie. 

Drempelwaarde voor handelen is: opbrengst/cycle >= investering/cycle * factor


## Code structuur

BMSM: Battery Management System Module
    - Houdt SoC bij
    - Deelt batterij op in delen die gereserveerd zijn tot moment t
    - Bijhouden of reservering onherroepelijk is
    - Berekent beschikbare capaciteit op gevraagd moment
    
ROM: Revenue Optimization Module 
    - Feasiblity check op voorgestelde scenario's o.b.v. SoC
    - Mogelijke stageopdracht?
    - Optimaliseert opbrengsten voor bekende marktdata, n dagen in toekomst
    

Wanneer laden? Onderdeel van ROM of BMSM? 

DLM: Data Logging Module
    - Keeping track of SoC
    - Charging and discharging over time

