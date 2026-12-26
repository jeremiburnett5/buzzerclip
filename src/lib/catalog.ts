import { regionOf, type Division, type Tier } from "./programs";

// Every school in the matcher, one per line: id | name | division | conference | state | academic tier | athletics site | teams (m, w) | men's page | women's page | staff page.
// Names, divisions, conferences and states come from Wikipedia's NCAA, NAIA and NJCAA member lists (December 2026). A school is listed only if its athletics site is linked
// from its own pages or was opened and showed a basketball team. A page is left blank when it's at the usual address, and "+" marks the usual staff directory.
// There are no coaches here on purpose. scripts/import-coaches.mjs reads those from each school's site. Tiers are rough guesses for ranking, not admission requirements.
const LIST = `
abilene-christian|Abilene Christian|D1|UAC|TX|Standard|https://acusports.com/|mw|||
alabama-a-m|Alabama A&M|D1|SWAC|AL|Standard|https://aamusports.com/|mw|||+
alabama-state|Alabama State|D1|SWAC|AL|Standard|https://bamastatesports.com/|mw|||+
alcorn-state|Alcorn State|D1|SWAC|MS|Standard|https://alcornsports.com/|mw|||+
american|American|D1|Patriot League|DC|Strong|https://aueagles.com/|mw|||+
appalachian-state|Appalachian State|D1|Sun Belt|NC|Standard|https://appstatesports.com/|mw|||+
arizona-state|Arizona State|D1|Big 12|AZ|Standard|https://thesundevils.com/|mw|||/staff-directory?view=table
arkansas-state|Arkansas State|D1|Sun Belt|AR|Standard|https://astateredwolves.com/|mw|||+
auburn|Auburn|D1|SEC|AL|Strong|https://auburntigers.com/|mw|||+
austin-peay|Austin Peay|D1|UAC|TN|Standard|https://letsgopeay.com/|mw|||/staff.aspx
ball-state|Ball State|D1|MAC|IN|Standard|https://ballstatesports.com/|mw|||+
baylor|Baylor|D1|Big 12|TX|Strong|https://baylorbears.com/|mw|||+
bellarmine|Bellarmine|D1|ASUN|KY|Standard|https://athletics.bellarmine.edu/|mw|||+
belmont|Belmont|D1|Missouri Valley|TN|Strong|https://belmontbruins.com/|mw|||+
bethune-cookman|Bethune–Cookman|D1|SWAC|FL|Standard|https://bcuathletics.com/|mw|||+
binghamton|Binghamton|D1|America East|NY|Strong|https://binghamtonbearcats.com/|mw|||/staff.aspx
boise-state|Boise State|D1|Pac-12|ID|Standard|https://broncosports.com/|mw|||+
boston-college|Boston College|D1|ACC|MA|Elite|https://bceagles.com/|mw|||+
boston-university|Boston University|D1|Patriot League|MA|Elite|https://goterriers.com/|mw|||+
bowling-green|Bowling Green|D1|MAC|OH|Standard|https://bgsufalcons.com/|mw|||+
bradley|Bradley|D1|Missouri Valley|IL|Standard|https://bradleybraves.com/|mw|||+
byu|BYU|D1|Big 12|UT|Standard|https://byucougars.com/|mw|||/staff-directory/
brown|Brown|D1|Ivy League|RI|Elite|https://brownbears.com/|mw|||+
bryant|Bryant|D1|America East|RI|Standard|https://bryantbulldogs.com/|mw|/sports/mbball|/sports/wbball|
bucknell|Bucknell|D1|Patriot League|PA|Elite|https://bucknellbison.com/|mw|||+
butler|Butler|D1|Big East|IN|Strong|https://butlersports.com/|mw|||+
cal-baptist|Cal Baptist|D1|Big West|CA|Standard|https://cbulancers.com/|mw|||+
cal-poly|Cal Poly|D1|Big West|CA|Strong|https://gopoly.com/|mw|||+
bakersfield|Bakersfield|D1|Big West|CA|Standard|https://gorunners.com/|mw|||+
fresno-state|Fresno State|D1|Pac-12|CA|Standard|https://gobulldogs.com/|mw|||+
cal-state-fullerton|Cal State Fullerton|D1|Big West|CA|Standard|https://fullertontitans.com/|mw|||+
long-beach-state|Long Beach State|D1|Big West|CA|Strong|https://longbeachstate.com/|mw|||+
cal-state-northridge|Cal State Northridge|D1|Big West|CA|Standard|https://gomatadors.com/|mw|||+
sacramento-state|Sacramento State|D1|Big West|CA|Standard|https://hornetsports.com/|mw|||+
campbell|Campbell|D1|CAA|NC|Standard|https://gocamels.com/|mw|/sports/mbball||+
canisius|Canisius|D1|MAAC|NY|Standard|https://gogriffs.com/|mw|||+
central-connecticut|Central Connecticut|D1|NEC|CT|Standard|https://www.ccsubluedevils.com/|mw|/sports/mbkb|/sports/wbkb|
central-michigan|Central Michigan|D1|MAC|MI|Standard|https://cmuchippewas.com/|mw|||+
charleston-southern|Charleston Southern|D1|Big South|SC|Standard|https://csusports.com/|mw|||+
chicago-state|Chicago State|D1|NEC|IL|Strong|https://www.gocsucougars.com/|mw|||+
clemson|Clemson|D1|ACC|SC|Strong|https://clemsontigers.com/|mw||/sports/w-basketball|+
cleveland-state|Cleveland State|D1|Horizon League|OH|Standard|https://csuvikings.com/|mw|/sports/mbball||+
coastal-carolina|Coastal Carolina|D1|Sun Belt|SC|Standard|https://goccusports.com/|mw|||+
colgate|Colgate|D1|Patriot League|NY|Elite|https://colgateathletics.com/|mw|||/staff.aspx
charleston|Charleston|D1|CAA|SC|Standard|https://cofcsports.com/|mw|||+
william-mary|William & Mary|D1|CAA|VA|Elite|https://tribeathletics.com/|mw|||+
holy-cross|Holy Cross|D1|Patriot League|MA|Elite|https://goholycross.com/|mw|||+
colorado-state|Colorado State|D1|Pac-12|CO|Standard|https://csurams.com/|mw|||+
columbia|Columbia|D1|Ivy League|NY|Elite|https://gocolumbialions.com/|mw|||+
coppin-state|Coppin State|D1|MEAC|MD|Standard|https://coppinstatesports.com/|mw|||+
cornell|Cornell|D1|Ivy League|NY|Elite|https://cornellbigred.com/|mw|||+
creighton|Creighton|D1|Big East|NE|Standard|https://gocreighton.com/|mw|||+
dartmouth|Dartmouth|D1|Ivy League|NH|Elite|https://dartmouthsports.com/|mw|||+
davidson|Davidson|D1|A-10|NC|Elite|https://davidsonwildcats.com/|mw|||+
delaware-state|Delaware State|D1|MEAC|DE|Standard|https://dsuhornets.com/|mw|||+
depaul|DePaul|D1|Big East|IL|Strong|https://depaulbluedemons.com/|mw|||+
drake|Drake|D1|Missouri Valley|IA|Strong|https://godrakebulldogs.com/|mw|||+
drexel|Drexel|D1|CAA|PA|Strong|https://drexeldragons.com/|mw|||+
duke|Duke|D1|ACC|NC|Elite|https://goduke.com/|mw|||+
duquesne|Duquesne|D1|A-10|PA|Strong|https://goduquesne.com/|mw|||+
east-carolina|East Carolina|D1|American|NC|Standard|https://ecupirates.com/|mw|||+
eastern-illinois|Eastern Illinois|D1|Ohio Valley|IL|Standard|https://eiupanthers.com/|mw|||/staff.aspx
eastern-kentucky|Eastern Kentucky|D1|UAC|KY|Standard|https://ekusports.com/|mw|||+
eastern-michigan|Eastern Michigan|D1|MAC|MI|Standard|https://emueagles.com/|mw|||+
eastern-washington|Eastern Washington|D1|Big Sky|WA|Standard|https://goeags.com/|mw|||+
east-tennessee-state|East Tennessee State|D1|Southern|TN|Standard|https://etsubucs.com/|mw|||/staff-directory?path=inatl
east-texas-a-m|East Texas A&M|D1|Southland|TX|Strong|https://lionathletics.com/|mw|||+
elon|Elon|D1|CAA|NC|Strong|https://elonphoenix.com/|mw|||+
fairfield|Fairfield|D1|MAAC|CT|Strong|https://fairfieldstags.com/|mw|||+
fairleigh-dickinson|Fairleigh Dickinson|D1|NEC|NJ|Standard|https://fduknights.com/|mw|||+
florida-a-m|Florida A&M|D1|SWAC|FL|Strong|https://famuathletics.com/|mw|||/staff.aspx
florida-atlantic|Florida Atlantic|D1|American|FL|Standard|https://fausports.com/|mw|||+
fgcu|FGCU|D1|ASUN|FL|Standard|https://fgcuathletics.com/|mw|||+
fiu|FIU|D1|Conference USA|FL|Strong|https://fiusports.com/|mw|||+
florida-state|Florida State|D1|ACC|FL|Strong|https://seminoles.com/|mw|||+
fordham|Fordham|D1|A-10|NY|Strong|https://fordhamsports.com/|mw|||/staff.aspx
furman|Furman|D1|Southern|SC|Strong|https://furmanpaladins.com/|mw|||+
gardner-webb|Gardner–Webb|D1|Big South|NC|Standard|https://gwusports.com/|mw|||+
george-mason|George Mason|D1|A-10|VA|Strong|https://gomason.com/|mw|||+
george-washington|George Washington|D1|A-10|DC|Elite|https://gwsports.com/|mw|||+
georgetown|Georgetown|D1|Big East|DC|Elite|https://guhoyas.com/|mw|||/staff.aspx
georgia-tech|Georgia Tech|D1|ACC|GA|Elite|https://ramblinwreck.com/|mw|/sports/m-baskbl|/sports/w-baskbl|/staff-directory/
georgia-southern|Georgia Southern|D1|Sun Belt|GA|Standard|https://gseagles.com/|mw|||+
georgia-state|Georgia State|D1|Sun Belt|GA|Standard|https://georgiastatesports.com/|mw|||+
gonzaga|Gonzaga|D1|Pac-12|WA|Strong|https://gozags.com/|mw|||+
grambling-state|Grambling State|D1|SWAC|LA|Standard|https://gsutigers.com/|mw|||+
grand-canyon|Grand Canyon|D1|Mountain West|AZ|Standard|https://gculopes.com/|mw|||+
hampton|Hampton|D1|CAA|VA|Standard|https://hamptonpirates.com/|mw|||+
harvard|Harvard|D1|Ivy League|MA|Elite|https://gocrimson.com/|mw|||
high-point|High Point|D1|Big South|NC|Standard|https://highpointpanthers.com/|mw|||+
hofstra|Hofstra|D1|CAA|NY|Strong|https://gohofstra.com/|mw|||+
houston-christian|Houston Christian|D1|Southland|TX|Standard|https://hcuhuskies.com/|mw|||+
howard|Howard|D1|MEAC|DC|Strong|https://hubison.com/|mw|||+
idaho-state|Idaho State|D1|Big Sky|ID|Standard|https://isubengals.com/|mw||/sports/wbball|+
illinois-state|Illinois State|D1|Missouri Valley|IL|Standard|https://goredbirds.com/|mw|||/staff-directory?path=general
indiana-state|Indiana State|D1|Missouri Valley|IN|Standard|https://gosycamores.com/|mw|||+
indiana|Indiana|D1|Big Ten|IN|Strong|https://iuhoosiers.com/|mw|||+
iu-indy|IU Indy|D1|Horizon League|IN|Standard|https://iuindyjags.com/|mw|||+
iona|Iona|D1|MAAC|NY|Standard|https://ionagaels.com/|mw|||+
iowa-state|Iowa State|D1|Big 12|IA|Standard|https://cyclones.com/|mw|||+
jackson-state|Jackson State|D1|SWAC|MS|Standard|https://gojsutigers.com/|mw|||+
jax-state|Jax State|D1|Conference USA|AL|Standard|https://jaxstatesports.com/|mw|||+
jacksonville|Jacksonville|D1|ASUN|FL|Strong|https://judolphins.com/|mw|/sports/mbball||+
james-madison|James Madison|D1|Sun Belt|VA|Strong|https://jmusports.com/|mw|||/staff-directory?path=administration
kansas-state|Kansas State|D1|Big 12|KS|Standard|https://www.kstatesports.com/|mw|||+
kennesaw-state|Kennesaw State|D1|Conference USA|GA|Standard|https://ksuowls.com/|mw|||+
kent-state|Kent State|D1|MAC|OH|Standard|https://kentstatesports.com/|mw|||+
lafayette|Lafayette|D1|Patriot League|PA|Elite|https://goleopards.com/|mw|||+
lamar|Lamar|D1|Southland|TX|Standard|https://lamarcardinals.com/|mw|||+
la-salle|La Salle|D1|A-10|PA|Standard|https://goexplorers.com/|mw|||+
lehigh|Lehigh|D1|Patriot League|PA|Elite|https://lehighsports.com/|mw|||+
le-moyne|Le Moyne|D1|NEC|NY|Standard|https://lemoynedolphins.com/|mw|||/staff.aspx
liberty|Liberty|D1|Conference USA|VA|Strong|https://www.libertyflames.com/|mw|||https://libertyflames.com/staff-directory
lindenwood|Lindenwood|D1|Ohio Valley|MO|Strong|https://lindenwoodlions.com/|mw|||+
lipscomb|Lipscomb|D1|ASUN|TN|Standard|https://lipscombsports.com/|mw|/sports/mbball|/sports/wbball|+
liu|LIU|D1|NEC|NY|Standard|https://www.liuathletics.com/|mw|||/staff.aspx
longwood|Longwood|D1|Big South|VA|Standard|https://longwoodlancers.com/|mw|||+
lsu|LSU|D1|SEC|LA|Standard|https://lsusports.net/|mw||/sports/wbball|/staff-directory/
lsu-new-orleans|LSU New Orleans|D1|Southland|LA|Standard|https://privateersports.com/|mw|||+
louisiana-tech|Louisiana Tech|D1|Sun Belt|LA|Standard|https://latechsports.com/|mw|||+
loyola-marymount|Loyola Marymount|D1|West Coast|CA|Strong|https://lmulions.com/|mw|||+
loyola-chicago|Loyola Chicago|D1|A-10|IL|Strong|https://loyolaramblers.com/|mw|||+
loyola|Loyola|D1|Patriot League|MD|Strong|https://loyolagreyhounds.com/|mw|||+
manhattan|Manhattan|D1|MAAC|NY|Standard|https://gojaspers.com/|mw|||/staff.aspx
marist|Marist|D1|MAAC|NY|Strong|https://goredfoxes.com/|mw|||+
marquette|Marquette|D1|Big East|WI|Strong|https://gomarquette.com/|mw|||+
marshall|Marshall|D1|Sun Belt|WV|Standard|https://herdzone.com/|mw|||+
mcneese|McNeese|D1|Southland|LA|Standard|https://mcneesesports.com/|mw|||+
mercer|Mercer|D1|Southern|GA|Strong|https://mercerbears.com/|mw|||+
merrimack|Merrimack|D1|MAAC|MA|Standard|https://merrimackathletics.com/|mw|||+
miami|Miami (OH)|D1|MAC|OH|Strong|https://miamiredhawks.com/|mw|||+
michigan-state|Michigan State|D1|Big Ten|MI|Strong|https://msuspartans.com/|mw|||+
middle-tennessee|Middle Tennessee|D1|Conference USA|TN|Standard|https://goblueraiders.com/|mw|||
mississippi-state|Mississippi State|D1|SEC|MS|Standard|https://hailstate.com/|mw|||+
mississippi-valley-state|Mississippi Valley State|D1|SWAC|MS|Standard|https://mvsusports.com/|mw|||+
missouri-state|Missouri State|D1|Conference USA|MO|Standard|https://missouristatebears.com/|mw|||+
monmouth|Monmouth|D1|CAA|NJ|Standard|https://monmouthhawks.com/|mw|||+
montana-state|Montana State|D1|Big Sky|MT|Standard|https://msubobcats.com/|mw|||+
morehead-state|Morehead State|D1|Ohio Valley|KY|Standard|https://msueagles.com/|mw|||+
morgan-state|Morgan State|D1|MEAC|MD|Standard|https://morganstatebears.com/|mw|||+
mount-st-mary-s|Mount St. Mary's|D1|MAAC|MD|Standard|https://mountathletics.com/|mw|||+
murray-state|Murray State|D1|Missouri Valley|KY|Standard|https://goracers.com/|mw|||+
njit|NJIT|D1|America East|NJ|Standard|https://njithighlanders.com/|mw|||+
new-mexico-state|New Mexico State|D1|Conference USA|NM|Standard|https://nmstatesports.com/|mw|||+
niagara|Niagara|D1|MAAC|NY|Standard|https://purpleeagles.com/|mw|||+
nicholls|Nicholls|D1|Southland|LA|Standard|https://geauxcolonels.com/|mw|||/staff-directory?path=gen
norfolk-state|Norfolk State|D1|MEAC|VA|Standard|https://nsuspartans.com/|mw|||+
north-carolina-a-t|North Carolina A&T|D1|CAA|NC|Standard|https://ncataggies.com/|mw|||/staff.aspx
north-carolina-central|North Carolina Central|D1|MEAC|NC|Standard|https://nccueaglepride.com/|mw|||+
nc-state|NC State|D1|ACC|NC|Strong|https://gopack.com/|mw|||+
north-dakota-state|North Dakota State|D1|The Summit|ND|Standard|https://gobison.com/|mw|||+
northeastern|Northeastern|D1|CAA|MA|Elite|https://nuhuskies.com/|mw|||+
northern-arizona|Northern Arizona|D1|Big Sky|AZ|Standard|https://nauathletics.com/|mw|||+
northern-illinois|Northern Illinois|D1|Horizon League|IL|Standard|https://niuhuskies.com/|mw|||+
northern-kentucky|Northern Kentucky|D1|Horizon League|KY|Standard|https://nkunorse.com/|mw|||+
northwestern-state|Northwestern State|D1|Southland|LA|Standard|https://nsudemons.com/|mw|||+
northwestern|Northwestern|D1|Big Ten|IL|Elite|https://nusports.com/|mw|||+
oakland|Oakland|D1|Horizon League|MI|Standard|https://goldengrizzlies.com/|mw|||+
ohio|Ohio|D1|MAC|OH|Standard|https://ohiobobcats.com/|mw|/sports/mbball|/sports/wbball|+
ohio-state|Ohio State|D1|Big Ten|OH|Strong|https://ohiostatebuckeyes.com/|mw|||+
oklahoma-state|Oklahoma State|D1|Big 12|OK|Standard|https://okstate.com/|mw|||+
old-dominion|Old Dominion|D1|Sun Belt|VA|Standard|https://odusports.com/|mw|||+
oral-roberts|Oral Roberts|D1|The Summit|OK|Standard|https://oruathletics.com/|mw|/sports/mbball|/sports/wbball|+
oregon-state|Oregon State|D1|Pac-12|OR|Standard|https://osubeavers.com/|mw|||+
penn-state|Penn State|D1|Big Ten|PA|Strong|https://gopsusports.com/|mw|||+
pepperdine|Pepperdine|D1|West Coast|CA|Strong|https://pepperdinewaves.com/|mw|||+
portland-state|Portland State|D1|Big Sky|OR|Standard|https://goviks.com/|mw|||+
prairie-view-a-m|Prairie View A&M|D1|SWAC|TX|Standard|https://pvpanthers.com/|mw|||/staff.aspx
presbyterian|Presbyterian|D1|Big South|SC|Standard|https://gobluehose.com/|mw|||+
princeton|Princeton|D1|Ivy League|NJ|Elite|https://goprincetontigers.com/|mw|||+
providence|Providence|D1|Big East|RI|Strong|https://friars.com/|mw|||+
purdue|Purdue|D1|Big Ten|IN|Strong|https://purduesports.com/|mw|||+
purdue-fort-wayne|Purdue Fort Wayne|D1|Horizon League|IN|Standard|https://gomastodons.com/|mw|||+
queens-nc|Queens (NC)|D1|ASUN|NC|Standard|https://queensathletics.com/|mw|||+
quinnipiac|Quinnipiac|D1|MAAC|CT|Standard|https://gobobcats.com/|mw|||+
radford|Radford|D1|Big South|VA|Standard|https://radfordathletics.com/|mw|||/staff.aspx
rice|Rice|D1|American|TX|Elite|https://riceowls.com/|mw|||+
rider|Rider|D1|MAAC|NJ|Standard|https://gobroncs.com/|mw|||+
robert-morris|Robert Morris|D1|Horizon League|PA|Standard|https://rmuclubsports.com/|mw|||+
rutgers|Rutgers|D1|Big Ten|NJ|Strong|https://scarletknights.com/|mw|||+
sacred-heart|Sacred Heart|D1|MAAC|CT|Standard|https://sacredheartpioneers.com/|mw|||+
st-bonaventure|St. Bonaventure|D1|A-10|NY|Standard|https://gobonnies.com/|mw|||+
st-john-s|St. John's|D1|Big East|NY|Standard|https://redstormsports.com/|mw|||+
saint-joseph-s|Saint Joseph's|D1|A-10|PA|Strong|https://sjuhawks.com/|mw|||+
saint-louis|Saint Louis|D1|A-10|MO|Strong|https://slubillikens.com/|mw|||/staff.aspx
saint-mary-s|Saint Mary's|D1|West Coast|CA|Standard|https://smcgaels.com/|mw|||+
saint-peter-s|Saint Peter's|D1|MAAC|NJ|Standard|https://saintpeterspeacocks.com/|mw|||+
sam-houston|Sam Houston|D1|Conference USA|TX|Standard|https://gobearkats.com/|mw|||+
samford|Samford|D1|Southern|AL|Standard|https://samfordsports.com/|mw|||+
san-diego-state|San Diego State|D1|Pac-12|CA|Strong|https://goaztecs.com/|mw|||+
san-jose-state|San Jose State|D1|Mountain West|CA|Standard|https://sjsuspartans.com/|mw|||/staff-directory/
santa-clara|Santa Clara|D1|West Coast|CA|Elite|https://santaclarabroncos.com/|mw|/sports/mbball|/sports/wbball|+
seattle|Seattle|D1|West Coast|WA|Standard|https://goseattleu.com/|mw|||+
seton-hall|Seton Hall|D1|Big East|NJ|Strong|https://shupirates.com/|mw|||+
siena|Siena|D1|MAAC|NY|Standard|https://sienasaints.com/|mw|||+
south-carolina-state|South Carolina State|D1|MEAC|SC|Standard|https://www.scsuathletics.com/|mw|||+
south-dakota-state|South Dakota State|D1|The Summit|SD|Standard|https://gojacks.com/|mw|||+
semo|SEMO|D1|Ohio Valley|MO|Standard|https://semoredhawks.com/|mw|||/staff.aspx
southeastern-louisiana|Southeastern Louisiana|D1|Southland|LA|Standard|https://lionsports.net/|mw|||+
southern|Southern|D1|SWAC|LA|Standard|https://gojagsports.com/|mw|||/staff.aspx
southern-illinois|Southern Illinois|D1|Missouri Valley|IL|Standard|https://siusalukis.com/|mw|||+
siue|SIUE|D1|Ohio Valley|IL|Standard|https://siuecougars.com/|mw|/sports/mbball|/sports/wbball|+
smu|SMU|D1|ACC|TX|Strong|https://smumustangs.com/|mw|||/staff-directory?category=development
southern-utah|Southern Utah|D1|Big Sky|UT|Standard|https://suutbirds.com/|mw|||+
stanford|Stanford|D1|ACC|CA|Elite|https://gostanford.com/|mw|||+
stephen-f-austin|Stephen F. Austin|D1|Southland|TX|Standard|https://sfajacks.com/|mw|||+
stetson|Stetson|D1|ASUN|FL|Standard|https://gohatters.com/|mw|||+
stonehill|Stonehill|D1|NEC|MA|Standard|https://stonehillskyhawks.com/|mw|||+
stony-brook|Stony Brook|D1|CAA|NY|Strong|https://stonybrookathletics.com/|mw|||+
syracuse|Syracuse|D1|ACC|NY|Strong|https://cuse.com/|mw|||+
tarleton-state|Tarleton State|D1|UAC|TX|Standard|https://tarletonsports.com/|mw|||+
temple|Temple|D1|American|PA|Strong|https://owlsports.com/|mw|||+
tennessee-state|Tennessee State|D1|Ohio Valley|TN|Standard|https://tsutigers.com/|mw|||+
tennessee-tech|Tennessee Tech|D1|Southern|TN|Standard|https://ttusports.com/|mw|||+
texas-a-m|Texas A&M|D1|SEC|TX|Strong|https://12thman.com/|mw|||+
texas-a-m-corpus-christi|Texas A&M–Corpus Christi|D1|Southland|TX|Strong|https://goislanders.com/|mw|||+
tcu|TCU|D1|Big 12|TX|Strong|https://gofrogs.com/|mw|||+
texas-southern|Texas Southern|D1|SWAC|TX|Standard|https://tsusports.com/|mw|||+
texas-state|Texas State|D1|Pac-12|TX|Standard|https://txst.com/|mw|||+
texas-tech|Texas Tech|D1|Big 12|TX|Standard|https://texastech.com/|mw|||+
the-citadel|The Citadel|D1|Southern|SC|Standard|https://citadelsports.com/|m|||+
towson|Towson|D1|CAA|MD|Standard|https://towsontigers.com/|mw|||+
troy|Troy|D1|Sun Belt|AL|Standard|https://troytrojans.com/|mw|||+
tulane|Tulane|D1|American|LA|Elite|https://tulanegreenwave.com/|mw|||+
air-force|Air Force|D1|Mountain West|CO|Elite|https://goairforcefalcons.com/|mw|||
army|Army|D1|Patriot League|NY|Elite|https://goarmywestpoint.com/|mw|||+
navy|Navy|D1|Patriot League|MD|Elite|https://navysports.com/|mw|||+
albany|Albany|D1|America East|NY|Standard|https://ualbanysports.com/|mw|||+
buffalo|Buffalo|D1|MAC|NY|Strong|https://ubbulls.com/|mw|||+
akron|Akron|D1|MAC|OH|Standard|https://gozips.com/|mw|||+
alabama|Alabama|D1|SEC|AL|Strong|https://rolltide.com/|mw|||+
uab|UAB|D1|American|AL|Strong|https://uabsports.com/|mw|||+
arizona|Arizona|D1|Big 12|AZ|Standard|https://arizonawildcats.com/|mw|||
arkansas|Arkansas|D1|SEC|AR|Standard|https://arkansasrazorbacks.com/|mw|/sports/m-baskbl|/sports/w-baskbl|+
arkansas-pine-bluff|Arkansas–Pine Bluff|D1|SWAC|AR|Standard|https://uapblionsroar.com/|mw|||+
california|California|D1|ACC|CA|Elite|https://calbears.com/|mw|||+
uc-davis|UC Davis|D1|Mountain West|CA|Strong|https://ucdavisaggies.com/|mw|||/staff.aspx
uc-irvine|UC Irvine|D1|Big West|CA|Elite|https://ucirvinesports.com/|mw|||+
ucla|UCLA|D1|Big Ten|CA|Elite|https://uclabruins.com/|mw|||+
uc-riverside|UC Riverside|D1|Big West|CA|Standard|https://gohighlanders.com/|mw|||+
uc-san-diego|UC San Diego|D1|Big West|CA|Strong|https://ucsdtritons.com/|mw|||+
uc-santa-barbara|UC Santa Barbara|D1|Big West|CA|Strong|https://ucsbgauchos.com/|mw|||+
central-arkansas|Central Arkansas|D1|UAC|AR|Standard|https://ucasports.com/|mw|||+
ucf|UCF|D1|Big 12|FL|Strong|https://ucfknights.com/|mw|||+
cincinnati|Cincinnati|D1|Big 12|OH|Standard|https://gobearcats.com/|mw|||+
colorado|Colorado|D1|Big 12|CO|Strong|https://cubuffs.com/|mw|||+
uconn|UConn|D1|Big East|CT|Strong|https://uconnhuskies.com/|mw|||
dayton|Dayton|D1|A-10|OH|Strong|https://daytonflyers.com/|mw|||/staff.aspx
delaware|Delaware|D1|Conference USA|DE|Strong|https://bluehens.com/|mw|||+
denver|Denver|D1|West Coast|CO|Strong|https://denverpioneers.com/|mw|||/staff.aspx
detroit-mercy|Detroit Mercy|D1|Horizon League|MI|Standard|https://detroittitans.com/|mw|||+
evansville|Evansville|D1|Missouri Valley|IN|Standard|https://gopurpleaces.com/|mw|||+
florida|Florida|D1|SEC|FL|Elite|https://floridagators.com/|mw|||+
georgia|Georgia|D1|SEC|GA|Strong|https://georgiadogs.com/|mw|||
hawai-i|Hawaiʻi|D1|Mountain West|HI|Standard|https://hawaiiathletics.com/|mw|||+
houston|Houston|D1|Big 12|TX|Standard|https://uhcougars.com/|mw|||+
idaho|Idaho|D1|Big Sky|ID|Standard|https://govandals.com/|mw|||+
uic|UIC|D1|Missouri Valley|IL|Strong|https://uicflames.com/|mw|||+
illinois|Illinois|D1|Big Ten|IL|Elite|https://fightingillini.com/|mw|||+
iowa|Iowa|D1|Big Ten|IA|Standard|https://hawkeyesports.com/|mw|/sports/mbball|/sports/wbball|/staff-directory/
kansas|Kansas|D1|Big 12|KS|Standard|https://kuathletics.com/|mw|||+
kentucky|Kentucky|D1|SEC|KY|Standard|https://ukathletics.com/|mw|/sports/mbball|/sports/wbball|/staff-directory/
louisiana|Louisiana|D1|Sun Belt|LA|Standard|https://ragincajuns.com/|mw|||+
ulm|ULM|D1|Sun Belt|LA|Standard|https://ulmwarhawks.com/|mw|||+
louisville|Louisville|D1|ACC|KY|Standard|https://gocards.com/|mw|||+
maine|Maine|D1|America East|ME|Standard|https://goblackbears.com/|mw|||+
umbc|UMBC|D1|America East|MD|Strong|https://umbcretrievers.com/|mw|||+
maryland|Maryland|D1|Big Ten|MD|Elite|https://umterps.com/|mw|||
maryland-eastern-shore|Maryland Eastern Shore|D1|MEAC|MD|Standard|https://umeshawksports.com/|mw|||+
umass|UMass|D1|MAC|MA|Elite|https://umassathletics.com/|mw|||+
umass-lowell|UMass Lowell|D1|America East|MA|Strong|https://goriverhawks.com/|mw|||+
memphis|Memphis|D1|American|TN|Standard|https://gotigersgo.com/|mw|||+
miami-fl|Miami (FL)|D1|ACC|FL|Elite|https://miamihurricanes.com/|mw|/sports/mbball|/sports/wbball|/staff-directory/
michigan|Michigan|D1|Big Ten|MI|Standard|https://mgoblue.com/|mw|||
minnesota|Minnesota|D1|Big Ten|MN|Standard|https://gophersports.com/|mw|||+
ole-miss|Ole Miss|D1|SEC|MS|Standard|https://olemisssports.com/|mw|||+
missouri|Missouri|D1|SEC|MO|Standard|https://mutigers.com/|mw|||+
kansas-city|Kansas City|D1|The Summit|MO|Standard|https://kcroos.com/|mw|||+
montana|Montana|D1|Big Sky|MT|Standard|https://gogriz.com/|mw|||+
nebraska|Nebraska|D1|Big Ten|NE|Standard|https://huskers.com/|mw|||/staff-directory/
omaha|Omaha|D1|The Summit|NE|Standard|https://omahamavs.com/|mw|||+
unlv|UNLV|D1|Mountain West|NV|Standard|https://unlvrebels.com/|mw|||+
nevada|Nevada|D1|Mountain West|NV|Standard|https://nevadawolfpack.com/|mw|||+
new-hampshire|New Hampshire|D1|America East|NH|Strong|https://unhwildcats.com/|mw|||+
new-mexico|New Mexico|D1|Mountain West|NM|Standard|https://golobos.com/|mw|/sports/mbball|/sports/wbball|/staff-directory/
north-alabama|North Alabama|D1|UAC|AL|Standard|https://roarlions.com/|mw|||+
unc-asheville|UNC Asheville|D1|Big South|NC|Standard|https://uncabulldogs.com/|mw|||+
north-carolina|North Carolina|D1|ACC|NC|Elite|https://goheels.com/|mw|||+
charlotte|Charlotte|D1|American|NC|Standard|https://charlotte49ers.com/|mw|||+
unc-greensboro|UNC Greensboro|D1|Southern|NC|Standard|https://uncgspartans.com/|mw|||+
unc-wilmington|UNC Wilmington|D1|CAA|NC|Strong|https://uncwsports.com/|mw|||+
north-dakota|North Dakota|D1|The Summit|ND|Standard|https://fightinghawks.com/|mw|||+
northern-colorado|Northern Colorado|D1|Big Sky|CO|Standard|https://uncbears.com/|mw|||+
northern-iowa|Northern Iowa|D1|Missouri Valley|IA|Standard|https://unipanthers.com/|mw|||+
north-florida|North Florida|D1|ASUN|FL|Strong|https://unfospreys.com/|mw|||+
north-texas|North Texas|D1|American|TX|Standard|https://meangreensports.com/|mw|||+
notre-dame|Notre Dame|D1|ACC|IN|Elite|https://fightingirish.com/|mw|/sports/mbball|/sports/wbball|/staff-directory/
oklahoma|Oklahoma|D1|SEC|OK|Standard|https://soonersports.com/|mw|||+
oregon|Oregon|D1|Big Ten|OR|Strong|https://goducks.com/|mw|||+
penn|Penn|D1|Ivy League|PA|Elite|https://pennathletics.com/|mw|||+
pittsburgh|Pittsburgh|D1|ACC|PA|Strong|https://pittsburghpanthers.com/|mw|||
portland|Portland|D1|West Coast|OR|Strong|https://portlandpilots.com/|mw|||+
rhode-island|Rhode Island|D1|A-10|RI|Standard|https://gorhody.com/|mw|||+
richmond|Richmond|D1|A-10|VA|Elite|https://richmondspiders.com/|mw|||+
st-thomas|St. Thomas|D1|The Summit|MN|Strong|https://tommiesports.com/|mw|/sports/mbball|/sports/wbball|+
san-diego|San Diego|D1|West Coast|CA|Strong|https://usdtoreros.com/|mw|||+
san-francisco|San Francisco|D1|West Coast|CA|Strong|https://usfdons.com/|mw|||+
south-alabama|South Alabama|D1|Sun Belt|AL|Standard|https://usajaguars.com/|mw|||+
south-carolina|South Carolina|D1|SEC|SC|Standard|https://gamecocksonline.com/|mw|/sports/mbball|/sports/wbball|/staff-directory/
usc-upstate|USC Upstate|D1|Big South|SC|Standard|https://upstatespartans.com/|mw|||+
south-dakota|South Dakota|D1|The Summit|SD|Standard|https://goyotes.com/|mw|||+
usc|USC|D1|Big Ten|CA|Elite|https://usctrojans.com/|mw|||+
southern-indiana|Southern Indiana|D1|Ohio Valley|IN|Standard|https://usiscreamingeagles.com/|mw|||/staff-directory?path=general
southern-miss|Southern Miss|D1|Sun Belt|MS|Standard|https://southernmiss.com/|mw|||+
south-florida|South Florida|D1|American|FL|Strong|https://gousfbulls.com/|mw|||+
incarnate-word|Incarnate Word|D1|Southland|TX|Standard|https://uiwcardinals.com/|mw|||+
pacific|Pacific|D1|West Coast|CA|Strong|https://pacifictigers.com/|mw|||+
chattanooga|Chattanooga|D1|Southern|TN|Standard|https://gomocs.com/|mw|||+
ut-martin|UT Martin|D1|Ohio Valley|TN|Standard|https://utmsports.com/|mw|||+
tennessee|Tennessee|D1|SEC|TN|Strong|https://utsports.com/|mw|||+
ut-arlington|UT Arlington|D1|UAC|TX|Standard|https://utamavs.com/|mw|||+
texas|Texas|D1|SEC|TX|Strong|https://texaslonghorns.com/|mw|||/staff-directory?path=general
utep|UTEP|D1|Mountain West|TX|Standard|https://utepminers.com/|mw|||+
utrgv|UTRGV|D1|Southland|TX|Standard|https://goutrgv.com/|mw|||+
utsa|UTSA|D1|American|TX|Standard|https://goutsa.com/|mw|||+
toledo|Toledo|D1|MAC|OH|Standard|https://utrockets.com/|mw|||+
tulsa|Tulsa|D1|American|OK|Standard|https://tulsahurricane.com/|mw|||+
utah|Utah|D1|Big 12|UT|Standard|https://utahutes.com/|mw|||+
vermont|Vermont|D1|America East|VT|Strong|https://uvmathletics.com/|mw|||+
virginia|Virginia|D1|ACC|VA|Elite|https://virginiasports.com/|mw|/sports/mbball|/sports/wbball|+
washington|Washington|D1|Big Ten|WA|Strong|https://gohuskies.com/|mw|||+
green-bay|Green Bay|D1|Horizon League|WI|Standard|https://greenbayphoenix.com/|mw|||+
wisconsin|Wisconsin|D1|Big Ten|WI|Strong|https://uwbadgers.com/|mw|||+
milwaukee|Milwaukee|D1|Horizon League|WI|Standard|https://mkepanthers.com/|mw|||+
wyoming|Wyoming|D1|Mountain West|WY|Standard|https://gowyo.com/|mw|||+
utah-state|Utah State|D1|Pac-12|UT|Standard|https://utahstateaggies.com/|mw|||+
utah-tech|Utah Tech|D1|Big Sky|UT|Standard|https://utahtechtrailblazers.com/|mw|||+
utah-valley|Utah Valley|D1|Big West|UT|Standard|https://gouvu.com/|mw|||+
valparaiso|Valparaiso|D1|Missouri Valley|IN|Standard|https://valpoathletics.com/|mw|||+
vanderbilt|Vanderbilt|D1|SEC|TN|Elite|https://vucommodores.com/|mw|/sports/mbball|/sports/wbball|/staff-directory/
villanova|Villanova|D1|Big East|PA|Elite|https://villanova.com/|mw|||+
vcu|VCU|D1|A-10|VA|Standard|https://vcuathletics.com/|mw|||+
vmi|VMI|D1|Southern|VA|Standard|https://vmikeydets.com/|m|||/staff.aspx
virginia-tech|Virginia Tech|D1|ACC|VA|Strong|https://hokiesports.com/|mw|||+
wagner|Wagner|D1|NEC|NY|Standard|https://wagnerathletics.com/|mw|||+
wake-forest|Wake Forest|D1|ACC|NC|Elite|https://godeacs.com/|mw|||
washington-state|Washington State|D1|Pac-12|WA|Standard|https://wsucougars.com/|mw|||/staff-directory/
weber-state|Weber State|D1|Big Sky|UT|Standard|https://weberstatesports.com/|mw|||+
western-carolina|Western Carolina|D1|Southern|NC|Standard|https://catamountsports.com/|mw|||+
western-illinois|Western Illinois|D1|Ohio Valley|IL|Standard|https://goleathernecks.com/|mw|||+
western-kentucky|Western Kentucky|D1|Conference USA|KY|Standard|https://wkusports.com/|mw|||+
western-michigan|Western Michigan|D1|MAC|MI|Standard|https://wmubroncos.com/|mw|||+
west-virginia|West Virginia|D1|Big 12|WV|Standard|https://wvusports.com/|mw|||+
wichita-state|Wichita State|D1|American|KS|Standard|https://goshockers.com/|mw|||+
winthrop|Winthrop|D1|Big South|SC|Standard|https://winthropeagles.com/|mw|||+
wofford|Wofford|D1|Southern|SC|Strong|https://woffordterriers.com/|mw|||+
wright-state|Wright State|D1|Horizon League|OH|Standard|https://wsuraiders.com/|mw|||+
xavier|Xavier|D1|Big East|OH|Standard|https://goxavier.com/|mw|||+
yale|Yale|D1|Ivy League|CT|Elite|https://yalebulldogs.com/|mw|||+
youngstown-state|Youngstown State|D1|Horizon League|OH|Standard|https://ysusports.com/|mw|||+
adams-state-university|Adams State University|D2|Rocky Mountain Athletic Conference|CO|Standard|https://asugrizzlies.com/|mw|||+
adelphi-university|Adelphi University|D2|Northeast-10 Conference|NY|Standard|https://aupanthers.com/|mw|||+
university-of-alabama-in-huntsville|University of Alabama in Huntsville|D2|Gulf South Conference|AL|Strong|https://uahchargers.com/|mw|||+
university-of-alaska-anchorage|University of Alaska Anchorage|D2|Great Northwest Athletic Conference|AK|Standard|https://goseawolves.com/|mw|||+
university-of-alaska-fairbanks|University of Alaska Fairbanks|D2|Great Northwest Athletic Conference|AK|Standard|https://alaskananooks.com/|mw|||+
albany-state-university|Albany State University|D2|Southern Intercollegiate Athletic Conference|GA|Standard|https://asugoldenrams.com/|mw|||+
allen-university|Allen University|D2|Southern Intercollegiate Athletic Conference|SC|Standard|https://auyellowjackets.com/|mw|||+
american-international-college|American International College|D2|Northeast-10 Conference|MA|Standard|https://aicyellowjackets.com/|mw|/sports/mbball|/sports/wbball|+
anderson-university|Anderson University (SC)|D2|South Atlantic Conference|SC|Standard|https://autrojans.com/|mw|/sports/mbball|/sports/wbball|+
angelo-state-university|Angelo State University|D2|Lone Star Conference|TX|Standard|https://angelosports.com/|mw|||+
arkansas-tech-university|Arkansas Tech University|D2|Great American Conference|AR|Standard|https://arkansastechsports.com/|mw|||+
university-of-arkansas-fort-smith|University of Arkansas–Fort Smith|D2|Mid-America Intercollegiate Athletics Association|AR|Standard|https://uafortsmithlions.com/|mw|||+
university-of-arkansas-at-monticello|University of Arkansas at Monticello|D2|Great American Conference|AR|Standard|https://www.uamsports.com/|mw|||+
ashland-university|Ashland University|D2|Great Midwest Athletic Conference|OH|Standard|https://goashlandeagles.com/|mw|||+
assumption-university|Assumption University|D2|Northeast-10 Conference|MA|Standard|https://assumptiongreyhounds.com/|mw|/sports/mbball|/sports/wbball|+
auburn-university-at-montgomery|Auburn University at Montgomery|D2|Gulf South Conference|AL|Standard|https://aumathletics.com/|mw|||+
augusta|Augusta|D2|Peach Belt Conference|GA|Standard|https://augustajags.com/|mw|||+
augustana-university|Augustana University|D2|Northern Sun Intercollegiate Conference|SD|Standard|https://goaugie.com/|mw|||+
barry-university|Barry University|D2|Sunshine State Conference|FL|Standard|https://gobarrybucs.com/|mw|||+
barton-college|Barton College|D2|Conference Carolinas|NC|Standard|https://bartonbulldogs.com/|mw|/sports/mbball|/sports/wbball|+
belmont-abbey-college|Belmont Abbey College|D2|Conference Carolinas|NC|Standard|https://abbeyathletics.com/|mw|/sports/mbball|/sports/wbball|+
bemidji-state-university|Bemidji State University|D2|Northern Sun Intercollegiate Conference|MN|Standard|https://bsubeavers.com/|mw|||+
benedict-college|Benedict College|D2|Southern Intercollegiate Athletic Conference|SC|Standard|https://benedicttigers.com/|mw|||+
bentley-university|Bentley University|D2|Northeast-10 Conference|MA|Strong|https://bentleyfalcons.com/|mw|||+
biola-university|Biola University|D2|Pacific West Conference|CA|Strong|https://athletics.biola.edu/|mw|||+
black-hills-state-university|Black Hills State University|D2|Rocky Mountain Athletic Conference|SD|Standard|https://bhsuathletics.com/|mw|||+
bluefield-state-university|Bluefield State University|D2|Central Intercollegiate Athletic Association|WV|Standard|https://gobstate.com/|mw|/sports/mbball|/sports/wbball|+
bowie-state-university|Bowie State University|D2|Central Intercollegiate Athletic Association|MD|Standard|https://bsubulldogs.com/|mw|||+
university-of-bridgeport|University of Bridgeport|D2|Central Atlantic Collegiate Conference|CT|Standard|https://www.ubknights.com/|mw|/sports/mbkb|/sports/wbkb|
caldwell-university|Caldwell University|D2|Central Atlantic Collegiate Conference|NJ|Standard|https://caldwellathletics.com/|mw|||+
pennwest-california|PennWest California|D2|Pennsylvania State Athletic Conference|PA|Standard|https://calvulcans.com/|mw|||+
california-state-polytechnic-university-humboldt|California State Polytechnic University, Humboldt|D2|California Collegiate Athletic Association|CA|Standard|https://humboldtathletics.com/|mw|||+
california-state-polytechnic-university-pomona|California State Polytechnic University, Pomona|D2|California Collegiate Athletic Association|CA|Standard|https://broncoathletics.com/|mw|||+
california-state-university-chico|California State University, Chico|D2|California Collegiate Athletic Association|CA|Standard|https://chicowildcats.com/|mw|||+
california-state-university-dominguez-hills|California State University, Dominguez Hills|D2|California Collegiate Athletic Association|CA|Standard|https://gotoros.com/|mw|||+
california-state-university-east-bay|California State University, East Bay|D2|California Collegiate Athletic Association|CA|Standard|https://eastbaypioneers.com/|mw|||+
california-state-university-los-angeles|California State University, Los Angeles|D2|California Collegiate Athletic Association|CA|Standard|https://lagoldeneagles.com/|mw|||+
california-state-university-monterey-bay|California State University, Monterey Bay|D2|California Collegiate Athletic Association|CA|Standard|https://otterathletics.com/|mw|||+
cal-state-san-bernardino|Cal State San Bernardino|D2|California Collegiate Athletic Association|CA|Standard|https://csusbathletics.com/|mw|||/staff.aspx
california-state-university-san-marcos|California State University, San Marcos|D2|California Collegiate Athletic Association|CA|Standard|https://csusmcougars.com/|mw|||/staff-directory?path=general
california-state-university-stanislaus|California State University, Stanislaus|D2|California Collegiate Athletic Association|CA|Standard|https://warriorathletics.com/|mw|||+
cameron-university|Cameron University|D2|Lone Star Conference|OK|Standard|https://cameronaggies.com/|mw|||+
carson-newman-university|Carson–Newman University|D2|South Atlantic Conference|TN|Standard|https://cneagles.com/|mw|/sports/mbkb|/sports/wbkb|
catawba-college|Catawba College|D2|South Atlantic Conference|NC|Standard|https://catawbaathletics.com/|mw|/sports/mbball|/sports/wbball|+
cedarville-university|Cedarville University|D2|Great Midwest Athletic Conference|OH|Standard|https://yellowjackets.cedarville.edu/|mw|||+
university-of-central-missouri|University of Central Missouri|D2|Mid-America Intercollegiate Athletics Association|MO|Standard|https://ucmathletics.com/|mw|||+
university-of-central-oklahoma|University of Central Oklahoma|D2|Mid-America Intercollegiate Athletics Association|OK|Standard|https://bronchosports.com/|mw|||+
central-state-university|Central State University|D2|Southern Intercollegiate Athletic Conference|OH|Standard|https://maraudersports.com/|mw|||+
central-washington-university|Central Washington University|D2|Great Northwest Athletic Conference|WA|Standard|https://wildcatsports.com/|mw|||+
chadron-state-college|Chadron State College|D2|Rocky Mountain Athletic Conference|NE|Standard|https://chadroneagles.com/|mw|||+
chaminade-university-of-honolulu|Chaminade University of Honolulu|D2|Pacific West Conference|HI|Standard|https://goswords.com/|mw|||+
university-of-charleston|University of Charleston|D2|Mountain East Conference|WV|Standard|https://ucgoldeneagles.com/|mw|||+
chestnut-hill-college|Chestnut Hill College|D2|Central Atlantic Collegiate Conference|PA|Standard|https://griffinathletics.com/|mw|||+
chowan-university|Chowan University|D2|Conference Carolinas|NC|Standard|https://gocuhawks.com/|mw|||+
christian-brothers-university|Christian Brothers University|D2|Gulf South Conference|TN|Standard|https://cbubucs.com/|mw|||+
pennwest-clarion|PennWest Clarion|D2|Pennsylvania State Athletic Conference|PA|Standard|https://clariongoldeneagles.com/|mw|||+
clark-atlanta-university|Clark Atlanta University|D2|Southern Intercollegiate Athletic Conference|GA|Standard|https://clarkatlantasports.com/|mw|||+
clayton-state-university|Clayton State University|D2|Peach Belt Conference|GA|Standard|https://claytonstatesports.com/|mw|/sports/mbball|/sports/wbball|+
coker-university|Coker University|D2|South Atlantic Conference|SC|Standard|https://www.cokercobras.com/|mw|/sports/mbkb|/sports/wbkb|
colorado-christian-university|Colorado Christian University|D2|Rocky Mountain Athletic Conference|CO|Standard|https://ccucougars.com/|mw|||+
colorado-mesa-university|Colorado Mesa University|D2|Rocky Mountain Athletic Conference|CO|Standard|https://cmumavericks.com/|mw|||+
colorado-school-of-mines|Colorado School of Mines|D2|Rocky Mountain Athletic Conference|CO|Elite|https://minesathletics.com/|mw|||+
colorado-state-university-pueblo|Colorado State University–Pueblo|D2|Rocky Mountain Athletic Conference|CO|Standard|https://gothunderwolves.com/|mw|||+
university-of-colorado-colorado-springs|University of Colorado Colorado Springs|D2|Rocky Mountain Athletic Conference|CO|Standard|https://gomountainlions.com/|mw|||+
columbus-state-university|Columbus State University|D2|Peach Belt Conference|GA|Standard|https://csucougars.com/|mw|||+
commonwealth-university-bloomsburg|Commonwealth University-Bloomsburg|D2|Pennsylvania State Athletic Conference|PA|Standard|https://bloomsburgathletics.com/|mw|||+
commonwealth-university-lock-haven|Commonwealth University-Lock Haven|D2|Pennsylvania State Athletic Conference|PA|Standard|https://www.lockhavenathletics.com/|mw|||+
commonwealth-university-mansfield|Commonwealth University-Mansfield|D2|Pennsylvania State Athletic Conference|PA|Standard|https://gomounties.com/|mw|||+
concord-university|Concord University|D2|Mountain East Conference|WV|Standard|https://cumountainlions.com/|mw|||+
concordia-university-irvine|Concordia University–Irvine|D2|Pacific West Conference|CA|Standard|https://cuigoldeneagles.com/|mw|||+
concordia-university-st-paul|Concordia University–St. Paul|D2|Northern Sun Intercollegiate Conference|MN|Standard|https://cspbears.com/|mw|||/staff-directory?path=general
daemen-university|Daemen University|D2|East Coast Conference|NY|Standard|https://daemenwildcats.com/|mw|||+
dallas-baptist|Dallas Baptist|D2|Lone Star Conference|TX|Standard|https://dbupatriots.com/|mw|||+
davenport-university|Davenport University|D2|Great Lakes Intercollegiate Athletic Conference|MI|Standard|https://dupanthers.com/|mw|||+
davis-elkins-college|Davis & Elkins College|D2|Mountain East Conference|WV|Standard|https://senatornation.com/|mw|||+
delta-state-university|Delta State University|D2|Gulf South Conference|MS|Standard|https://gostatesmen.com/|mw|||+
university-of-the-district-of-columbia|University of the District of Columbia|D2|East Coast Conference|DC|Standard|https://www.udcfirebirds.com/|mw|/sports/mbkb|/sports/wbkb|
dominican-university-of-california|Dominican University of California|D2|Pacific West Conference|CA|Strong|https://dominicanathletics.com/|mw|||+
dominican-university-new-york|Dominican University New York|D2|Central Atlantic Collegiate Conference|NY|Standard|https://www.chargerathletics.com/|mw|/sports/mbkb|/sports/wbkb|
drury-university|Drury University|D2|Great Lakes Valley Conference|MO|Strong|https://drurypanthers.com/|mw|||+
d-youville-university|D'Youville University|D2|East Coast Conference|NY|Standard|https://dyusaints.com/|mw|||/staff-directory?path=insideathletics
east-central-university|East Central University|D2|Great American Conference|OK|Standard|https://ecutigers.com/|mw|||+
east-stroudsburg-university|East Stroudsburg University|D2|Pennsylvania State Athletic Conference|PA|Standard|https://esuwarriors.com/|mw|||+
eastern-new-mexico-university|Eastern New Mexico University|D2|Lone Star Conference|NM|Standard|https://goeasternathletics.com/|mw|||+
eckerd-college|Eckerd College|D2|Sunshine State Conference|FL|Strong|https://eckerdtritons.com/|mw|||+
pennwest-edinboro|PennWest Edinboro|D2|Pennsylvania State Athletic Conference|PA|Standard|https://gofightingscots.com/|mw|||+
edward-waters-university|Edward Waters University|D2|Southern Intercollegiate Athletic Conference|FL|Standard|https://ewutigerpride.com/|mw|||+
elizabeth-city-state-university|Elizabeth City State University|D2|Central Intercollegiate Athletic Association|NC|Standard|https://ecsuvikings.com/|mw|||+
embry-riddle-aeronautical-university|Embry–Riddle Aeronautical University|D2|Sunshine State Conference|FL|Strong|https://erauathletics.com/|mw|||+
emmanuel-university|Emmanuel University|D2|Conference Carolinas|GA|Standard|https://goeulions.com/|mw|||+
emory-henry-university|Emory & Henry University|D2|South Atlantic Conference|VA|Standard|https://www.gowasps.com/|mw|/sports/mbkb|/sports/wbkb|
emporia-state-university|Emporia State University|D2|Mid-America Intercollegiate Athletics Association|KS|Standard|https://esuhornets.com/|mw|/sports/mbball||+
erskine-college|Erskine College|D2|Conference Carolinas|SC|Standard|https://erskinesports.com/|mw|||+
fairmont-state|Fairmont State|D2|Mountain East Conference|WV|Standard|https://fightingfalcons.com/|mw|||+
fayetteville-state-university|Fayetteville State University|D2|Central Intercollegiate Athletic Association|NC|Standard|https://fsubroncos.com/|mw|||+
felician-university|Felician University|D2|Central Atlantic Collegiate Conference|NJ|Standard|https://felicianuathletics.com/|mw|||+
ferris-state|Ferris State|D2|Great Lakes Intercollegiate Athletic Conference|MI|Standard|https://www.ferrisstatebulldogs.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-findlay|University of Findlay|D2|Great Midwest Athletic Conference|OH|Standard|https://findlayoilers.com/|mw|||+
flagler-college|Flagler College|D2|Peach Belt Conference|FL|Standard|https://flaglerathletics.com/|mw|||+
florida-southern-college|Florida Southern College|D2|Sunshine State Conference|FL|Strong|https://fscmocs.com/|mw|||+
florida-institute-of-technology|Florida Institute of Technology|D2|Sunshine State Conference|FL|Strong|https://floridatechsports.com/|mw|||+
fort-hays-state-university|Fort Hays State University|D2|Mid-America Intercollegiate Athletics Association|KS|Standard|https://fhsuathletics.com/|mw|||+
fort-lewis-college|Fort Lewis College|D2|Rocky Mountain Athletic Conference|CO|Standard|https://goskyhawks.com/|mw|||+
fort-valley-state-university|Fort Valley State University|D2|Southern Intercollegiate Athletic Conference|GA|Standard|https://fvsusports.com/|mw|||+
francis-marion-university|Francis Marion University|D2|Conference Carolinas|SC|Standard|https://fmupatriots.com/|mw|/sports/mbball|/sports/wbball|+
franklin-pierce-university|Franklin Pierce University|D2|Northeast-10 Conference|NH|Standard|https://fpuravens.com/|mw|||+
fresno-pacific-university|Fresno Pacific University|D2|California Collegiate Athletic Association|CA|Standard|https://www.fpusunbirds.com/|mw|||/staff-directory?path=gen
frostburg-state-university|Frostburg State University|D2|Mountain East Conference|MD|Standard|https://frostburgsports.com/|mw|||/staff-directory?path=gen
gannon-university|Gannon University|D2|Pennsylvania State Athletic Conference|PA|Standard|https://gannonsports.com/|mw|||+
georgia-college-state-university|Georgia College & State University|D2|Peach Belt Conference|GA|Standard|https://gcsubobcats.com/|mw|/sports/mbball|/sports/wbball|+
georgia-southwestern-state-university|Georgia Southwestern State University|D2|Peach Belt Conference|GA|Standard|https://gswcanes.com/|mw|/sports/mbball|/sports/wbball|+
georgian-court-university|Georgian Court University|D2|Central Atlantic Collegiate Conference|NJ|Standard|https://gculions.com/|mw|||+
glenville-state-university|Glenville State University|D2|Mountain East Conference|WV|Standard|https://gstatepioneers.com/|mw|||/staff.aspx
goldey-beacom-college|Goldey–Beacom College|D2|Central Atlantic Collegiate Conference|DE|Standard|https://www.gbcathletics.com/|mw|||+
grand-valley-state-university|Grand Valley State University|D2|Great Lakes Intercollegiate Athletic Conference|MI|Standard|https://gvsulakers.com/|mw|||/staff-directory?path=general
harding-university|Harding University|D2|Great American Conference|AR|Standard|https://hardingsports.com/|mw|||+
hawai-i-pacific-university|Hawai'i Pacific University|D2|Pacific West Conference|HI|Standard|https://hpusharks.com/|mw|||+
university-of-hawai-i-at-hilo|University of Hawai'i at Hilo|D2|Pacific West Conference|HI|Standard|https://hiloathletics.com/|mw|||/staff
henderson-state-university|Henderson State University|D2|Great American Conference|AR|Standard|https://hsusports.com/|mw|||/staff-directory?path=general
hillsdale-college|Hillsdale College|D2|Great Midwest Athletic Conference|MI|Elite|https://hillsdalechargers.com/|mw|/sports/mbball|/sports/wbball|+
holy-family-university|Holy Family University|D2|Central Atlantic Collegiate Conference|PA|Standard|https://athletics.holyfamily.edu/|mw|||+
university-of-illinois-at-springfield|University of Illinois at Springfield|D2|Great Lakes Valley Conference|IL|Standard|https://uisprairiestars.com/|mw|||+
indiana-pa|Indiana (PA)|D2|Pennsylvania State Athletic Conference|PA|Standard|https://iupathletics.com/|mw|||+
university-of-indianapolis|University of Indianapolis|D2|Great Lakes Valley Conference|IN|Standard|https://athletics.uindy.edu/|mw|||+
university-of-jamestown|University of Jamestown|D2|Northern Sun Intercollegiate Conference|ND|Standard|https://jimmiepride.com/|mw|/sports/mbball|/sports/wbball|+
thomas-jefferson-university|Thomas Jefferson University|D2|Central Atlantic Collegiate Conference|PA|Standard|https://jeffersonrams.com/|mw|||+
jessup-university|Jessup University|D2|Pacific West Conference|CA|Standard|https://jessupathletics.com/|mw|||+
johnson-c-smith-university|Johnson C. Smith University|D2|Central Intercollegiate Athletic Association|NC|Standard|https://goldenbullsports.com/|mw|||+
kentucky-state-university|Kentucky State University|D2|Southern Intercollegiate Athletic Conference|KY|Standard|https://ksuthorobreds.com/|mw|||+
kentucky-wesleyan-college|Kentucky Wesleyan College|D2|Great Midwest Athletic Conference|KY|Standard|https://kwcpanthers.com/|mw|||+
king-university|King University|D2|Conference Carolinas|TN|Standard|https://kingtornado.com/|mw|/sports/mbball|/sports/wbball|+
kutztown-university|Kutztown University|D2|Pennsylvania State Athletic Conference|PA|Standard|https://kubears.com/|mw|||+
lake-erie-college|Lake Erie College|D2|Great Midwest Athletic Conference|OH|Standard|https://lakeeriestorm.com/|mw|||+
lake-superior-state-university|Lake Superior State University|D2|Great Lakes Intercollegiate Athletic Conference|MI|Standard|https://lssulakers.com/|mw|||+
lander-university|Lander University|D2|Peach Belt Conference|SC|Standard|https://landerbearcats.com/|mw|||+
lee-university|Lee University|D2|Gulf South Conference|TN|Standard|https://leeuflames.com/|mw|||+
lees-mcrae-college|Lees–McRae College|D2|Conference Carolinas|NC|Standard|https://lmcbobcats.com/|mw|||+
lemoyne-owen-college|LeMoyne–Owen College|D2|Southern Intercollegiate Athletic Conference|TN|Standard|https://athletics.loc.edu/|mw|||+
lenoir-rhyne-university|Lenoir–Rhyne University|D2|South Atlantic Conference|NC|Standard|https://lrbears.com/|mw|||+
lewis-university|Lewis University|D2|Great Lakes Valley Conference|IL|Standard|https://lewisflyers.com/|mw|||+
lincoln-university-mo|Lincoln University (MO)|D2|Great Lakes Valley Conference|MO|Standard|https://lubluetigers.com/|mw|||+
lincoln-university-pa|Lincoln University (PA)|D2|Central Intercollegiate Athletic Association|PA|Standard|https://lulions.com/|mw|||/staff.aspx
lincoln-memorial|Lincoln Memorial|D2|South Atlantic Conference|TN|Standard|https://lmurailsplitters.com/|mw|||+
lubbock-christian-university|Lubbock Christian University|D2|Lone Star Conference|TX|Standard|https://lcuchaps.com/|mw|||+
lynn-university|Lynn University|D2|Sunshine State Conference|FL|Standard|https://lynnfightingknights.com/|mw|/sports/mbball|/sports/wbball|+
malone-university|Malone University|D2|Great Midwest Athletic Conference|OH|Standard|https://malonepioneers.com/|mw|||+
mars-hill-university|Mars Hill University|D2|South Atlantic Conference|NC|Standard|https://marshilllions.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-mary|University of Mary|D2|Northern Sun Intercollegiate Conference|ND|Standard|https://goumary.com/|mw|||+
maryville-university|Maryville University|D2|Great Lakes Valley Conference|MO|Standard|https://maryvillesaints.com/|mw|||+
mckendree-university|McKendree University|D2|Great Lakes Valley Conference|IL|Standard|https://mckbearcats.com/|mw|||+
menlo-college|Menlo College|D2|California Collegiate Athletic Association|CA|Standard|https://menloathletics.com/|mw|||+
mercy-university|Mercy University|D2|East Coast Conference|NY|Standard|https://mercyathletics.com/|mw|||+
metropolitan-state-university-of-denver|Metropolitan State University of Denver|D2|Rocky Mountain Athletic Conference|CO|Standard|https://roadrunnersathletics.com/|mw|||+
michigan-technological-university|Michigan Technological University|D2|Great Lakes Intercollegiate Athletic Conference|MI|Strong|https://michigantechhuskies.com/|mw|/sports/mbball|/sports/wbball|+
midwestern-state-university|Midwestern State University|D2|Lone Star Conference|TX|Standard|https://msumustangs.com/|mw|||+
miles-college|Miles College|D2|Southern Intercollegiate Athletic Conference|AL|Standard|https://milesgoldenbears.com/|mw|||+
millersville-university|Millersville University|D2|Pennsylvania State Athletic Conference|PA|Standard|https://millersvilleathletics.com/|mw|||+
minnesota-state-mankato|Minnesota State Mankato|D2|Northern Sun Intercollegiate Conference|MN|Standard|https://msumavericks.com/|mw|||+
minnesota-state-university-moorhead|Minnesota State University Moorhead|D2|Northern Sun Intercollegiate Conference|MN|Standard|https://www.msumdragons.com/|mw|/sports/mbball|/sports/wbball|+
university-of-minnesota-crookston|University of Minnesota Crookston|D2|Northern Sun Intercollegiate Conference|MN|Standard|https://goldeneaglesports.com/|mw|||+
university-of-minnesota-duluth|University of Minnesota Duluth|D2|Northern Sun Intercollegiate Conference|MN|Strong|https://umdbulldogs.com/|mw|||+
minot-state-university|Minot State University|D2|Northern Sun Intercollegiate Conference|ND|Standard|https://msubeavers.com/|mw|||+
mississippi-christian-university|Mississippi Christian University|D2|Gulf South Conference|MS|Standard|https://www.gochoctaws.com/|mw|||+
missouri-university-of-science-and-technology|Missouri University of Science and Technology|D2|Great Lakes Valley Conference|MO|Strong|https://minerathletics.com/|mw|||+
missouri-southern-state-university|Missouri Southern State University|D2|Mid-America Intercollegiate Athletics Association|MO|Standard|https://mssulions.com/|mw|||+
missouri-western-state-university|Missouri Western State University|D2|Mid-America Intercollegiate Athletics Association|MO|Standard|https://gogriffons.com/|mw|||+
university-of-missouri-st-louis|University of Missouri–St. Louis|D2|Great Lakes Valley Conference|MO|Standard|https://umsltritons.com/|mw|/sports/mbball|/sports/wbball|+
molloy-university|Molloy University|D2|East Coast Conference|NY|Standard|https://molloylions.com/|mw|||+
montana-state-university-billings|Montana State University Billings|D2|Great Northwest Athletic Conference|MT|Standard|https://msubsports.com/|mw|||+
university-of-montevallo|University of Montevallo|D2|Gulf South Conference|AL|Strong|https://montevallofalcons.com/|mw|||+
morehouse|Morehouse|D2|Southern Intercollegiate Athletic Conference|GA|Strong|https://morehouseathletics.com/|m|||+
university-of-mount-olive|University of Mount Olive|D2|Conference Carolinas|NC|Standard|https://umotrojans.com/|mw|/sports/mbball||/staff-directory?path=insideathletics
university-of-nebraska-at-kearney|University of Nebraska at Kearney|D2|Mid-America Intercollegiate Athletics Association|NE|Standard|https://lopers.com/|mw|||+
new-mexico-highlands-university|New Mexico Highlands University|D2|Rocky Mountain Athletic Conference|NM|Standard|https://nmhuathletics.com/|mw|||+
newberry-college|Newberry College|D2|South Atlantic Conference|SC|Standard|https://newberrywolves.com/|mw|||+
newman-university|Newman University|D2|Mid-America Intercollegiate Athletics Association|KS|Standard|https://newmanjets.com/|mw|||+
university-of-north-georgia|University of North Georgia|D2|Peach Belt Conference|GA|Standard|https://ungathletics.com/|mw|||+
north-greenville-university|North Greenville University|D2|Conference Carolinas|SC|Standard|https://www.nguathletics.com/|mw|/sports/mbball|/sports/wbball|+
northeastern-state-university|Northeastern State University|D2|Mid-America Intercollegiate Athletics Association|OK|Standard|https://goriverhawksgo.com/|mw|||+
northern-michigan-university|Northern Michigan University|D2|Great Lakes Intercollegiate Athletic Conference|MI|Standard|https://nmuwildcats.com/|mw|/sports/mbball|/sports/wbball|+
northern-state-university|Northern State University|D2|Northern Sun Intercollegiate Conference|SD|Standard|https://nsuwolves.com/|mw|||+
northwest-missouri-state|Northwest Missouri State|D2|Mid-America Intercollegiate Athletics Association|MO|Standard|https://bearcatsports.com/|mw|||+
northwest-nazarene-university|Northwest Nazarene University|D2|Great Northwest Athletic Conference|ID|Standard|https://nnusports.com/|mw|||+
northwestern-oklahoma-state-university|Northwestern Oklahoma State University|D2|Great American Conference|OK|Standard|https://riderangersride.com/|mw|||+
northwood-university|Northwood University|D2|Great Midwest Athletic Conference|MI|Standard|https://gonorthwood.com/|mw|/sports/mbball|/sports/wbball|+
nova-southeastern|Nova Southeastern|D2|Sunshine State Conference|FL|Strong|https://nsusharks.com/|mw|||+
ohio-dominican-university|Ohio Dominican University|D2|Great Midwest Athletic Conference|OH|Standard|https://ohiodominicanpanthers.com/|mw|/sports/mbball|/sports/wbball|+
oklahoma-baptist-university|Oklahoma Baptist University|D2|Great American Conference|OK|Standard|https://obubison.com/|mw|||+
oklahoma-christian-university|Oklahoma Christian University|D2|Lone Star Conference|OK|Standard|https://oceagles.com/|mw|||+
ouachita-baptist-university|Ouachita Baptist University|D2|Great American Conference|AR|Standard|https://obutigers.com/|mw|||+
pace-university|Pace University|D2|Northeast-10 Conference|NY|Standard|https://paceuathletics.com/|mw|||+
palm-beach-atlantic-university|Palm Beach Atlantic University|D2|Sunshine State Conference|FL|Standard|https://pbasailfish.com/|mw|||/staff.aspx
university-of-wisconsin-parkside|University of Wisconsin–Parkside|D2|Great Lakes Intercollegiate Athletic Conference|WI|Standard|https://parksiderangers.com/|mw|||+
pittsburg-state-university|Pittsburg State University|D2|Mid-America Intercollegiate Athletics Association|KS|Standard|https://pittstategorillas.com/|mw|||+
university-of-pittsburgh-at-johnstown|University of Pittsburgh at Johnstown|D2|Pennsylvania State Athletic Conference|PA|Strong|https://pittjohnstownathletics.com/|mw|||+
point-loma-nazarene|Point Loma Nazarene|D2|Pacific West Conference|CA|Strong|https://plnusealions.com/|mw|||+
point-park-university|Point Park University|D2|Mountain East Conference|PA|Standard|https://pointparksports.com/|mw|/sports/mbball|/sports/wbball|+
post-university|Post University|D2|Central Atlantic Collegiate Conference|CT|Standard|https://posteagles.com/|mw|||+
purdue-university-northwest|Purdue University Northwest|D2|Great Lakes Intercollegiate Athletic Conference|IN|Standard|https://pnwathletics.com/|mw|||+
queens-college|Queens College|D2|East Coast Conference|NY|Standard|https://queensknights.com/|mw|||+
quincy-university|Quincy University|D2|Great Lakes Valley Conference|IL|Standard|https://quhawks.com/|mw|||+
regis-university|Regis University|D2|Rocky Mountain Athletic Conference|CO|Standard|https://regisrangers.com/|mw|||
roberts-wesleyan-university|Roberts Wesleyan University|D2|East Coast Conference|NY|Standard|https://robertsredhawks.com/|mw|||+
rockhurst-university|Rockhurst University|D2|Great Lakes Valley Conference|MO|Standard|https://rockhursthawks.com/|mw|||+
rogers-state-university|Rogers State University|D2|Mid-America Intercollegiate Athletics Association|OK|Standard|https://rsuhillcats.com/|mw|||+
rollins-college|Rollins College|D2|Sunshine State Conference|FL|Strong|https://rollinssports.com/|mw|/sports/mbball|/sports/wbball|+
roosevelt-university|Roosevelt University|D2|Great Lakes Intercollegiate Athletic Conference|IL|Standard|https://rooseveltlakers.com/|mw|/sports/mbball|/sports/wbball|+
saginaw-valley-state-university|Saginaw Valley State University|D2|Great Lakes Intercollegiate Athletic Conference|MI|Standard|https://svsucardinals.com/|mw|/sports/mbball|/sports/wbball|+
saint-anselm|Saint Anselm|D2|Northeast-10 Conference|NH|Strong|https://saintanselmhawks.com/|mw|/sports/mbball|/sports/wbball|+
st-cloud-state-university|St. Cloud State University|D2|Northern Sun Intercollegiate Conference|MN|Standard|https://scsuhuskies.com/|mw|||+
st-edward-s-university|St. Edward's University|D2|Lone Star Conference|TX|Standard|https://gohilltoppers.com/|mw|||+
saint-leo-university|Saint Leo University|D2|Sunshine State Conference|FL|Standard|https://saintleolions.com/|mw|||+
saint-martin-s-university|Saint Martin's University|D2|Great Northwest Athletic Conference|WA|Standard|https://smusaints.com/|mw|||+
st-mary-s-university|St. Mary's University|D2|Lone Star Conference|TX|Standard|https://rattlerathletics.com/|mw|||+
saint-michael-s-college|Saint Michael's College|D2|Northeast-10 Conference|VT|Standard|https://smcathletics.com/|mw|||+
st-thomas-aquinas-college|St. Thomas Aquinas College|D2|East Coast Conference|NY|Standard|https://stacathletics.com/|mw|/sports/mbkb|/sports/wbkb|
san-francisco-state-university|San Francisco State University|D2|California Collegiate Athletic Association|CA|Standard|https://sfstategators.com/|mw|||+
savannah-state-university|Savannah State University|D2|Southern Intercollegiate Athletic Conference|GA|Standard|https://ssuathletics.com/|mw|||+
seattle-pacific-university|Seattle Pacific University|D2|Great Northwest Athletic Conference|WA|Standard|https://spufalcons.com/|mw|||+
seton-hill-university|Seton Hill University|D2|Pennsylvania State Athletic Conference|PA|Standard|https://athletics.setonhill.edu/|mw|||+
shaw-university|Shaw University|D2|Central Intercollegiate Athletic Association|NC|Standard|https://shawbears.com/|mw|/sports/mbball|/sports/wbball|+
shepherd-university|Shepherd University|D2|Pennsylvania State Athletic Conference|WV|Standard|https://shepherdrams.com/|mw|||+
shippensburg-university|Shippensburg University|D2|Pennsylvania State Athletic Conference|PA|Standard|https://shipraiders.com/|mw|||+
shorter-university|Shorter University|D2|Conference Carolinas|GA|Standard|https://goshorterhawks.com/|mw|||+
university-of-sioux-falls|University of Sioux Falls|D2|Northern Sun Intercollegiate Conference|SD|Standard|https://usfcougars.com/|mw|||+
slippery-rock-university|Slippery Rock University|D2|Pennsylvania State Athletic Conference|PA|Standard|https://rockathletics.com/|mw|||+
university-of-south-carolina-aiken|University of South Carolina Aiken|D2|Peach Belt Conference|SC|Standard|https://pacersports.com/|mw|||+
university-of-south-carolina-beaufort|University of South Carolina Beaufort|D2|Peach Belt Conference|SC|Standard|https://uscbathletics.com/|mw|||+
south-dakota-school-of-mines-and-technology|South Dakota School of Mines and Technology|D2|Rocky Mountain Athletic Conference|SD|Standard|https://gorockers.com/|mw|||+
southeastern-oklahoma-state-university|Southeastern Oklahoma State University|D2|Great American Conference|OK|Standard|https://gosoutheastern.com/|mw|||+
southern-arkansas-university|Southern Arkansas University|D2|Great American Conference|AR|Standard|https://muleriderathletics.com/|mw|||+
southern-connecticut-state-university|Southern Connecticut State University|D2|Northeast-10 Conference|CT|Standard|https://scsuowls.com/|mw|||+
southern-nazarene-university|Southern Nazarene University|D2|Great American Conference|OK|Strong|https://snuathletics.com/|mw|||+
southern-new-hampshire-university|Southern New Hampshire University|D2|Northeast-10 Conference|NH|Standard|https://snhupenmen.com/|mw|/sports/mbball|/sports/wbball|+
southwest-baptist-university|Southwest Baptist University|D2|Great Lakes Valley Conference|MO|Standard|https://www.sbubearcats.com/|mw|||+
southwest-minnesota-state-university|Southwest Minnesota State University|D2|Northern Sun Intercollegiate Conference|MN|Standard|https://smsumustangs.com/|mw|||+
southwestern-oklahoma-state-university|Southwestern Oklahoma State University|D2|Great American Conference|OK|Standard|https://swosuathletics.com/|mw|||+
spring-hill-college|Spring Hill College|D2|Southern Intercollegiate Athletic Conference|AL|Standard|https://shcbadgers.com/|mw|||+
college-of-staten-island|College of Staten Island|D2|East Coast Conference|NY|Standard|https://csidolphins.com/|mw|||+
sul-ross-state-university|Sul Ross State University|D2|Lone Star Conference|TX|Standard|https://srlobos.com/|mw|||+
university-of-tampa|University of Tampa|D2|Sunshine State Conference|FL|Strong|https://tampaspartans.com/|mw|/sports/mbkb|/sports/wbkb|
texas-a-m-university-kingsville|Texas A&M University–Kingsville|D2|Lone Star Conference|TX|Strong|https://javelinaathletics.com/|mw|||+
texas-a-m-international-university|Texas A&M International University|D2|Lone Star Conference|TX|Standard|https://godustdevils.com/|mw|||+
texas-woman-s-university|Texas Woman's University|D2|Lone Star Conference|TX|Standard|https://twuathletics.com/|w|||+
university-of-texas-at-dallas|University of Texas at Dallas|D2|Lone Star Conference|TX|Standard|https://utdcomets.com/|mw|||
university-of-texas-permian-basin|University of Texas Permian Basin|D2|Lone Star Conference|TX|Standard|https://utpbfalcons.com/|mw|||+
university-of-texas-at-tyler|University of Texas at Tyler|D2|Lone Star Conference|TX|Standard|https://uttylerpatriots.com/|mw|||+
thomas-more-university|Thomas More University|D2|Great Midwest Athletic Conference|KY|Standard|https://thomasmoresaints.com/|mw|||+
tiffin-university|Tiffin University|D2|Great Midwest Athletic Conference|OH|Standard|https://gotiffindragons.com/|mw|/sports/mbball|/sports/wbball|+
trevecca-nazarene-university|Trevecca Nazarene University|D2|Gulf South Conference|TN|Standard|https://tnutrojans.com/|mw|||+
truman-state-university|Truman State University|D2|Great Lakes Valley Conference|MO|Strong|https://trumanbulldogs.com/|mw|||+
tusculum-university|Tusculum University|D2|South Atlantic Conference|TN|Standard|https://tusculumpioneers.com/|mw|/sports/mbkb|/sports/wbkb|
tuskegee-university|Tuskegee University|D2|Southern Intercollegiate Athletic Conference|AL|Standard|https://goldentigersports.com/|mw|||+
university-of-california-merced|University of California, Merced|D2|California Collegiate Athletic Association|CA|Standard|https://ucmercedbobcats.com/|mw|||+
university-of-north-carolina-at-pembroke|University of North Carolina at Pembroke|D2|Conference Carolinas|NC|Standard|https://uncpbraves.com/|mw|||+
union-university|Union University|D2|Gulf South Conference|TN|Standard|https://uuathletics.com/|mw|||+
upper-iowa-university|Upper Iowa University|D2|Great Lakes Valley Conference|IA|Standard|https://uiupeacocks.com/|mw|||+
valdosta-state-university|Valdosta State University|D2|Gulf South Conference|GA|Standard|https://vstateblazers.com/|mw|||+
vanguard-university|Vanguard University|D2|Pacific West Conference|CA|Standard|https://vanguardlions.com/|mw|||+
virginia-state-university|Virginia State University|D2|Central Intercollegiate Athletic Association|VA|Standard|https://govsutrojans.com/|mw|||+
virginia-union|Virginia Union|D2|Central Intercollegiate Athletic Association|VA|Open|https://vuusports.com/|mw|||+
university-of-virginia-s-college-at-wise|University of Virginia's College at Wise|D2|South Atlantic Conference|VA|Standard|https://uvawisecavs.com/|mw|||+
walsh-university|Walsh University|D2|Great Midwest Athletic Conference|OH|Standard|https://athletics.walsh.edu/|mw|||+
washburn-university|Washburn University|D2|Mid-America Intercollegiate Athletics Association|KS|Standard|https://wusports.com/|mw|||+
wayne-state-university|Wayne State University|D2|Great Lakes Intercollegiate Athletic Conference|MI|Standard|https://wsuathletics.com/|mw|||+
wayne-state-college|Wayne State College|D2|Northern Sun Intercollegiate Conference|NE|Standard|https://wscwildcats.com/|mw|||+
university-of-west-alabama|University of West Alabama|D2|Gulf South Conference|AL|Standard|https://uwaathletics.com/|mw|||+
west-chester-university|West Chester University|D2|Pennsylvania State Athletic Conference|PA|Standard|https://wcupagoldenrams.com/|mw|||+
west-liberty-university|West Liberty University|D2|Mountain East Conference|WV|Standard|https://hilltoppersports.com/|mw|||+
west-texas-a-m|West Texas A&M|D2|Lone Star Conference|TX|Standard|https://gobuffsgo.com/|mw|||+
west-virginia-state-university|West Virginia State University|D2|Mountain East Conference|WV|Standard|https://wvsuyellowjackets.com/|mw|||+
west-virginia-wesleyan-college|West Virginia Wesleyan College|D2|Mountain East Conference|WV|Standard|https://wesleyanbobcats.com/|mw|||+
western-colorado-university|Western Colorado University|D2|Rocky Mountain Athletic Conference|CO|Standard|https://gomountaineers.com/|mw|||+
western-new-mexico-university|Western New Mexico University|D2|Lone Star Conference|NM|Standard|https://wnmumustangs.com/|mw|||+
western-oregon-university|Western Oregon University|D2|Great Northwest Athletic Conference|OR|Standard|https://wouwolves.com/|mw|||+
western-washington|Western Washington|D2|Great Northwest Athletic Conference|WA|Standard|https://wwuvikings.com/|mw|||+
westminster-university|Westminster University|D2|Rocky Mountain Athletic Conference|UT|Standard|https://westminstergriffins.com/|mw|||+
westmont-college|Westmont College|D2|Pacific West Conference|CA|Strong|https://athletics.westmont.edu/|mw|||+
wheeling-university|Wheeling University|D2|Mountain East Conference|WV|Standard|https://wucardinals.com/|mw|||+
william-jewell-college|William Jewell College|D2|Great Lakes Valley Conference|MO|Standard|https://jewellcardinals.com/|mw|||/staff.aspx
wilmington-university|Wilmington University|D2|Central Atlantic Collegiate Conference|DE|Standard|https://wildcats.athletics.wilmu.edu/|mw|/sports/mbkb|/sports/wbkb|
wingate-university|Wingate University|D2|South Atlantic Conference|NC|Standard|https://wingatebulldogs.com/|mw|||/staff.aspx
winona-state-university|Winona State University|D2|Northern Sun Intercollegiate Conference|MN|Standard|https://winonastatewarriors.com/|mw|||+
winston-salem-state-university|Winston-Salem State University|D2|Central Intercollegiate Athletic Association|NC|Standard|https://wssurams.com/|mw|/sports/mbball|/sports/wbball|+
young-harris-college|Young Harris College|D2|Conference Carolinas|GA|Standard|https://yhcathletics.com/|mw|||+
adrian-college|Adrian College|D3|Michigan Intercollegiate Athletic Association|MI|Standard|https://adrianbulldogs.com/|mw|/sports/mbball|/sports/wbball|+
agnes-scott|Agnes Scott|D3|Collegiate Conference of the South|GA|Strong|https://ascscotties.com/|w|||+
albertus-magnus-college|Albertus Magnus College|D3|Great Northeast Athletic Conference|CT|Strong|https://www.albertusfalcons.com/|mw|/sports/mbkb|/sports/wbkb|
albion-college|Albion College|D3|Michigan Intercollegiate Athletic Association|MI|Standard|https://gobrits.com/|mw|/sports/mbball|/sports/wbball|+
alfred-university|Alfred University|D3|Empire 8|NY|Standard|https://gosaxons.com/|mw|||/staff.aspx?tab=staffdirectory
alfred-state-college|Alfred State College|D3|State University of New York Athletic Conference|NY|Standard|https://alfredstateathletics.com/|mw|/sports/mbball|/sports/wbkb|+
allegheny-college|Allegheny College|D3|Presidents' Athletic Conference|PA|Standard|https://alleghenygators.com/|mw|||
alma-college|Alma College|D3|Michigan Intercollegiate Athletic Association|MI|Strong|https://almascots.com/|mw|||+
alverno-college|Alverno College|D3|Coast to Coast Athletic Conference|WI|Standard|https://athletics.alverno.edu/|w|||+
amherst|Amherst|D3|New England Small College Athletic Conference|MA|Elite|https://athletics.amherst.edu/|mw|||+
anderson-university-in|Anderson University (IN)|D3|Heartland Collegiate Athletic Conference|IN|Standard|https://athletics.anderson.edu/|mw|/sports/mbkb|/sports/wbkb|
arcadia-university|Arcadia University|D3|MAC Freedom|PA|Standard|https://arcadiaknights.com/|mw|||+
augustana-college|Augustana College|D3|College Conference of Illinois and Wisconsin|IL|Standard|https://athletics.augustana.edu/|mw|||+
averett-university|Averett University|D3|Old Dominion Athletic Conference|VA|Standard|https://averettcougars.com/|mw|||+
azusa-pacific-university|Azusa Pacific University|D3|Southern California Intercollegiate Athletic Conference|CA|Standard|https://athletics.apu.edu/|mw|||/staff-directory?path=wsoc
babson-college|Babson College|D3|New England Women's and Men's Athletic Conference|MA|Elite|https://babsonathletics.com/|mw|||+
baldwin-wallace-university|Baldwin Wallace University|D3|Ohio Athletic Conference|OH|Standard|https://bwyellowjackets.com/|mw|||+
bard-college|Bard College|D3|Liberty League|NY|Strong|https://bardathletics.com/|mw|||+
bates-college|Bates College|D3|New England Small College Athletic Conference|ME|Elite|https://gobatesbobcats.com/|mw|/sports/mbball|/sports/wbball|+
batten-university|Batten University|D3|Old Dominion Athletic Conference|VA|Standard|https://battenathletics.com/|mw|/sports/mbball|/sports/wbball|+
belhaven-university|Belhaven University|D3|Collegiate Conference of the South|MS|Standard|https://blazers.belhaven.edu/|mw|/sports/mbball|/sports/wbball|+
beloit-college|Beloit College|D3|Midwest Conference|WI|Strong|https://beloitcollegeathletics.com/|mw|||+
berry-college|Berry College|D3|Southern Athletic Association|GA|Standard|https://berryvikings.com/|mw|||+
bethel-university|Bethel University|D3|Minnesota Intercollegiate Athletic Conference|MN|Standard|https://athletics.bethel.edu/|mw|||+
bluffton-university|Bluffton University|D3|Heartland Collegiate Athletic Conference|OH|Standard|https://blufftonbeavers.com/|mw|/sports/mbkb|/sports/wbkb|
bowdoin-college|Bowdoin College|D3|New England Small College Athletic Conference|ME|Elite|https://athletics.bowdoin.edu/|mw|/sports/mbball|/sports/wbball|+
brandeis-university|Brandeis University|D3|University Athletic Association|MA|Elite|https://brandeisjudges.com/|mw|/sports/mbball|/sports/wbball|+
bridgewater-college|Bridgewater College|D3|Old Dominion Athletic Conference|VA|Standard|https://bridgewatereagles.com/|mw|||+
bridgewater-state-university|Bridgewater State University|D3|Massachusetts State Collegiate Athletic Conference|MA|Standard|https://www.bsubears.com/|mw|/sports/mbkb|/sports/wbkb|
bryn-mawr|Bryn Mawr|D3|Centennial Conference|PA|Elite|https://gobrynmawr.com/|w|||+
buena-vista-university|Buena Vista University|D3|American Rivers Conference|IA|Standard|https://bvuathletics.com/|mw|||+
buffalo-state-university|Buffalo State University|D3|State University of New York Athletic Conference|NY|Standard|https://buffalostateathletics.com/|mw|||
cairn-university|Cairn University|D3|United East Conference|PA|Standard|https://www.cairnhighlanders.com/|mw|||+
california-institute-of-technology|California Institute of Technology|D3|Southern California Intercollegiate Athletic Conference|CA|Elite|https://gocaltech.com/|mw|||+
california-lutheran-university|California Lutheran University|D3|Southern California Intercollegiate Athletic Conference|CA|Strong|https://clusports.com/|mw|/sports/mbball|/sports/wbball|+
university-of-california-santa-cruz|University of California, Santa Cruz|D3|Coast to Coast Athletic Conference|CA|Standard|https://goslugs.com/|mw|||+
calvin|Calvin|D3|Michigan Intercollegiate Athletic Association|MI|Strong|https://calvinknights.com/|mw|/sports/mbball||+
capital-university|Capital University|D3|Ohio Athletic Conference|OH|Standard|https://athletics.capital.edu/|mw|/sports/mbball|/sports/wbball|+
carleton-college|Carleton College|D3|Minnesota Intercollegiate Athletic Conference|MN|Elite|https://athletics.carleton.edu/|mw|||+
carlow-university|Carlow University|D3|Allegheny Mountain Collegiate Conference|PA|Standard|https://athletics.carlow.edu/|mw|/sports/mbkb|/sports/wbkb|
carnegie-mellon-university|Carnegie Mellon University|D3|University Athletic Association|PA|Elite|https://athletics.cmu.edu/|mw|/sports/mbkb|/sports/wbkb|
carthage-college|Carthage College|D3|College Conference of Illinois and Wisconsin|WI|Standard|https://athletics.carthage.edu/|mw|||+
case-western-reserve-university|Case Western Reserve University|D3|University Athletic Association|OH|Elite|https://athletics.case.edu/|mw|/sports/mbball||+
catholic-university-of-america|Catholic University of America|D3|Landmark Conference|DC|Standard|https://catholicathletics.com/|mw|||+
cedar-crest-college|Cedar Crest College|D3|United East Conference|PA|Standard|https://cedarcrestathletics.com/|w|||+
centenary-college-of-louisiana|Centenary College of Louisiana|D3|Southern Collegiate Athletic Conference|LA|Standard|https://www.gocentenary.com/|mw|/sports/mbkb|/sports/wbkb|
centenary-university|Centenary University|D3|Atlantic East Conference|NJ|Standard|https://centenarycyclones.com/|mw|||
central-college|Central College|D3|American Rivers Conference|IA|Standard|https://athletics.central.edu/|mw|||+
centre-college|Centre College|D3|Southern Athletic Association|KY|Strong|https://centrecolonels.com/|mw|||+
university-of-chicago|University of Chicago|D3|University Athletic Association|IL|Elite|https://athletics.uchicago.edu/|mw|/sports/mbball|/sports/wbball|+
christopher-newport|Christopher Newport|D3|Coast to Coast Athletic Conference|VA|Strong|https://www.cnusports.com/|mw|||+
claremont-mckenna-college|Claremont McKenna College|D3|Southern California Intercollegiate Athletic Conference|CA|Elite|https://cmsathletics.org/|mw|||+
clarkson-university|Clarkson University|D3|Liberty League|NY|Standard|https://clarksonathletics.com/|mw|||+
coe-college|Coe College|D3|American Rivers Conference|IA|Standard|https://kohawkathletics.com/|mw|||+
colby-college|Colby College|D3|New England Small College Athletic Conference|ME|Elite|https://colbyathletics.com/|mw|/sports/mbball|/sports/wbball|+
colorado-college|Colorado College|D3|Southern Collegiate Athletic Conference|CO|Elite|https://cctigers.com/|mw|||+
concordia-university-chicago|Concordia University Chicago|D3|Northern Athletics Collegiate Conference|IL|Standard|https://www.cucougars.com/|mw|||+
concordia-university-texas|Concordia University Texas|D3|Southern Collegiate Athletic Conference|TX|Standard|https://athletics.concordia.edu/|mw|||+
connecticut-college|Connecticut College|D3|New England Small College Athletic Conference|CT|Elite|https://camelathletics.com/|mw|/sports/mbball|/sports/wbball|+
covenant-college|Covenant College|D3|Collegiate Conference of the South|GA|Strong|https://athletics.covenant.edu/|mw|||+
university-of-dallas|University of Dallas|D3|Southern Collegiate Athletic Conference|TX|Standard|https://udallasathletics.com/|mw|/sports/mbball|/sports/wbball|+
dean-college|Dean College|D3|Great Northeast Athletic Conference|MA|Standard|https://deanbulldogs.com/|mw|||+
denison-university|Denison University|D3|North Coast Athletic Conference|OH|Strong|https://bigred.denison.edu/|mw|||/staff-directory?path=inside_athletics
depauw-university|DePauw University|D3|North Coast Athletic Conference|IN|Strong|https://depauwtigers.com/|mw|/sports/mbball|/sports/wbball|+
desales-university|DeSales University|D3|MAC Freedom|PA|Standard|https://athletics.desales.edu/|mw|||+
dickinson-college|Dickinson College|D3|Centennial Conference|PA|Strong|https://dickinsonathletics.com/|mw|/sports/mbball|/sports/wbball|+
dominican-university|Dominican University|D3|Northern Athletics Collegiate Conference|IL|Standard|https://dustars.com/|mw|||/staff-directory?path=general
drew-university|Drew University|D3|Landmark Conference|NJ|Standard|https://drewrangers.com/|mw|||+
university-of-dubuque|University of Dubuque|D3|American Rivers Conference|IA|Standard|https://udspartans.com/|mw|||/staff-directory?path=athletic_staff
earlham-college|Earlham College|D3|Heartland Collegiate Athletic Conference|IN|Standard|https://goearlham.com/|mw|/sports/mbball|/sports/wbball|+
eastern-connecticut-state-university|Eastern Connecticut State University|D3|Little East Conference|CT|Standard|https://gowarriorathletics.com/|mw|||+
eastern-mennonite-university|Eastern Mennonite University|D3|Old Dominion Athletic Conference|VA|Standard|https://emuroyals.com/|mw|||+
edgewood-university|Edgewood University|D3|Northern Athletics Collegiate Conference|WI|Standard|https://edgewoodeagles.com/|mw|||+
elizabethtown-college|Elizabethtown College|D3|Landmark Conference|PA|Standard|https://etownbluejays.com/|mw|||+
elmhurst-university|Elmhurst University|D3|College Conference of Illinois and Wisconsin|IL|Standard|https://elmhurstbluejays.com/|mw|||+
elms-college|Elms College|D3|Great Northeast Athletic Conference|MA|Standard|https://ecblazers.com/|mw|/sports/mbkb|/sports/wbkb|
emmanuel-college|Emmanuel College|D3|Great Northeast Athletic Conference|MA|Strong|https://goecsaints.com/|mw|/sports/mbball|/sports/wbball|+
emory|Emory|D3|University Athletic Association|GA|Elite|https://emoryathletics.com/|mw|||+
endicott-college|Endicott College|D3|Conference of New England|MA|Strong|https://www.ecgulls.com/|mw|/sports/mbkb|/sports/wbkb|
eureka-college|Eureka College|D3|St. Louis Intercollegiate Athletic Conference|IL|Standard|https://www.eurekareddevils.com/|mw|/sports/mbkb|/sports/wbkb|
farmingdale-state-college|Farmingdale State College|D3|Skyline Conference|NY|Standard|https://farmingdalesports.com/|mw|||+
fitchburg-state-university|Fitchburg State University|D3|Massachusetts State Collegiate Athletic Conference|MA|Standard|https://www.fitchburgfalcons.com/|mw|/sports/mbkb|/sports/wbkb|
framingham-state-university|Framingham State University|D3|Massachusetts State Collegiate Athletic Conference|MA|Standard|https://www.fsurams.com/|mw|/sports/mbkb|/sports/wbkb|
franciscan-university-of-steubenville|Franciscan University of Steubenville|D3|Presidents' Athletic Conference|OH|Standard|https://franciscanathletics.com/|mw|||+
franklin-marshall-college|Franklin & Marshall College|D3|Centennial Conference|PA|Elite|https://godiplomats.com/|mw|||+
geneva-college|Geneva College|D3|Presidents' Athletic Conference|PA|Standard|https://athletics.geneva.edu/|mw|||+
george-fox-university|George Fox University|D3|Northwest Conference|OR|Standard|https://athletics.georgefox.edu/|mw|||+
gordon-college|Gordon College|D3|Conference of New England|MA|Strong|https://athletics.gordon.edu/|mw|/sports/mbball|/sports/wbball|+
goucher-college|Goucher College|D3|Landmark Conference|MD|Standard|https://athletics.goucher.edu/|mw|/sports/mbkb|/sports/wbkb|
greensboro-college|Greensboro College|D3|USA South Athletic Conference|NC|Standard|https://greensborocollegesports.com/|mw|||+
greenville-university|Greenville University|D3|St. Louis Intercollegiate Athletic Conference|IL|Standard|https://greenvillepanthers.com/|mw|/sports/mbball|/sports/wbball|+
grinnell-college|Grinnell College|D3|Midwest Conference|IA|Elite|https://pioneers.grinnell.edu/|mw|||+
grove-city-college|Grove City College|D3|Presidents' Athletic Conference|PA|Standard|https://athletics.gcc.edu/|mw|||+
guilford-college|Guilford College|D3|Old Dominion Athletic Conference|NC|Standard|https://guilfordquakers.com/|mw|||+
gustavus-adolphus|Gustavus Adolphus|D3|Minnesota Intercollegiate Athletic Conference|MN|Strong|https://gogusties.com/|mw|||+
gwynedd-mercy-university|Gwynedd Mercy University|D3|Atlantic East Conference|PA|Standard|https://gwyneddathletics.com/|mw|||+
hamilton-college|Hamilton College|D3|New England Small College Athletic Conference|NY|Elite|https://athletics.hamilton.edu/|mw|/sports/mbball|/sports/wbball|+
hampden-sydney|Hampden-Sydney|D3|Old Dominion Athletic Conference|VA|Strong|https://hscathletics.com/|m|||/staff-directory?path=insideath
hanover-college|Hanover College|D3|Heartland Collegiate Athletic Conference|IN|Standard|https://athletics.hanover.edu/|mw|/sports/mbball|/sports/wbball|+
hardin-simmons-university|Hardin–Simmons University|D3|American Southwest Conference|TX|Standard|https://hsuathletics.com/|mw|||+
university-of-hartford|University of Hartford|D3|Conference of New England|CT|Standard|https://hartfordhawks.com/|mw|||+
haverford-college|Haverford College|D3|Centennial Conference|PA|Elite|https://haverfordathletics.com/|mw|/sports/mbball|/sports/wbball|+
heidelberg-university|Heidelberg University|D3|Ohio Athletic Conference|OH|Standard|https://www.bergathletics.com/|mw|||+
hilbert-college|Hilbert College|D3|Allegheny Mountain Collegiate Conference|NY|Standard|https://hilberthawks.com/|mw|||+
hobart-college|Hobart College|D3|Liberty League|NY|Strong|https://hwsathletics.com/|mw|||/staff.aspx
hollins-university|Hollins University|D3|Old Dominion Athletic Conference|VA|Standard|https://hollinssports.com/|w||/sports/wbball|+
hood-college|Hood College|D3|MAC Commonwealth|MD|Standard|https://hoodathletics.com/|mw|||+
hope-college|Hope College|D3|Michigan Intercollegiate Athletic Association|MI|Standard|https://athletics.hope.edu/|mw|/sports/mbball|/sports/wbball|+
houghton-university|Houghton University|D3|Empire 8|NY|Standard|https://athletics.houghton.edu/|mw|||+
howard-payne-university|Howard Payne University|D3|American Southwest Conference|TX|Standard|https://hpusports.com/|mw|||+
hunter-college|Hunter College|D3|City University of New York Athletic Conference|NY|Strong|https://www.huntercollegeathletics.com/|mw|||+
huntingdon-college|Huntingdon College|D3|Collegiate Conference of the South|AL|Standard|https://huntingdonhawks.com/|mw|/sports/mbkb|/sports/wbkb|
husson-university|Husson University|D3|North Atlantic Conference|ME|Standard|https://hussoneagles.com/|mw||/sports/wbball|+
illinois-college|Illinois College|D3|Midwest Conference|IL|Standard|https://illinoiscollegeathletics.com/|mw|||+
illinois-wesleyan|Illinois Wesleyan|D3|College Conference of Illinois and Wisconsin|IL|Strong|https://www.iwusports.com/|mw|/sports/mbball|/sports/wbball|+
immaculata-university|Immaculata University|D3|Atlantic East Conference|PA|Standard|https://gomightymacs.com/|mw|||+
ithaca-college|Ithaca College|D3|Liberty League|NY|Strong|https://athletics.ithaca.edu/|mw|||+
john-carroll-university|John Carroll University|D3|North Coast Athletic Conference|OH|Standard|https://jcusports.com/|mw|||+
john-jay-college-of-criminal-justice|John Jay College of Criminal Justice|D3|City University of New York Athletic Conference|NY|Standard|https://johnjayathletics.com/|mw|||+
johns-hopkins-university|Johns Hopkins University|D3|Centennial Conference|MD|Elite|https://hopkinssports.com/|mw|||+
kalamazoo-college|Kalamazoo College|D3|Michigan Intercollegiate Athletic Association|MI|Strong|https://hornets.kzoo.edu/|mw|/sports/mbball||+
kean-university|Kean University|D3|New Jersey Athletic Conference|NJ|Standard|https://keanathletics.com/|mw|||+
keene-state-college|Keene State College|D3|Little East Conference|NH|Standard|https://keeneowls.com/|mw|/sports/mbball|/sports/wbball|+
kenyon-college|Kenyon College|D3|North Coast Athletic Conference|OH|Elite|https://athletics.kenyon.edu/|mw|||+
keuka-college|Keuka College|D3|Empire 8|NY|Standard|https://keukaathletics.com/|mw|||+
keystone-college|Keystone College|D3|United East Conference|PA|Standard|https://www.gokcgiants.com/|mw|||/staff
king-s-college|King's College|D3|MAC Freedom|PA|Standard|https://kingscollegeathletics.com/|mw|||+
knox-college|Knox College|D3|Midwest Conference|IL|Strong|https://prairiefire.knox.edu/|mw|||+
lake-forest-college|Lake Forest College|D3|Midwest Conference|IL|Strong|https://goforesters.com/|mw|||+
lakeland-university|Lakeland University|D3|Northern Athletics Collegiate Conference|WI|Standard|https://lakelandmuskies.com/|mw|||+
lancaster-bible-college|Lancaster Bible College|D3|United East Conference|PA|Standard|https://lbcchargers.com/|mw|||+
lawrence-university|Lawrence University|D3|Midwest Conference|WI|Strong|https://vikings.lawrence.edu/|mw|/sports/mbball|/sports/wbball|+
lebanon-valley-college|Lebanon Valley College|D3|MAC Freedom|PA|Standard|https://godutchmen.com/|mw|||+
lehman-college|Lehman College|D3|City University of New York Athletic Conference|NY|Standard|https://lehmanathletics.com/|mw|||+
letourneau-university|LeTourneau University|D3|Southern Collegiate Athletic Conference|TX|Standard|https://letuathletics.com/|mw|||+
lewis-clark-college|Lewis & Clark College|D3|Northwest Conference|OR|Standard|https://golcathletics.com/|mw|/sports/mbball||+
linfield-university|Linfield University|D3|Northwest Conference|OR|Standard|https://golinfieldwildcats.com/|mw|||+
loras-college|Loras College|D3|American Rivers Conference|IA|Standard|https://duhawks.com/|mw|||+
luther-college|Luther College|D3|Midwest Conference|IA|Standard|https://luthernorse.com/|mw|||+
lycoming-college|Lycoming College|D3|Landmark Conference|PA|Standard|https://lycomingathletics.com/|mw|||+
university-of-lynchburg|University of Lynchburg|D3|Old Dominion Athletic Conference|VA|Standard|https://lynchburgsports.com/|mw|||+
lyon-college|Lyon College|D3|St. Louis Intercollegiate Athletic Conference|AR|Standard|https://lyonscots.com/|mw|||+
macalester-college|Macalester College|D3|Minnesota Intercollegiate Athletic Conference|MN|Elite|https://athletics.macalester.edu/|mw|||+
maine-maritime-academy|Maine Maritime Academy|D3|North Atlantic Conference|ME|Strong|https://marinersports.org/|mw|/sports/mbball|/sports/wbball|+
university-of-maine-at-presque-isle|University of Maine at Presque Isle|D3|North Atlantic Conference|ME|Standard|https://owls.umpi.edu/|mw|||+
manchester-university|Manchester University|D3|Heartland Collegiate Athletic Conference|IN|Standard|https://muspartans.com/|mw|/sports/mbball|/sports/wbball|+
manhattanville-university|Manhattanville University|D3|Skyline Conference|NY|Standard|https://govaliants.com/|mw|||+
maranatha-baptist-university|Maranatha Baptist University|D3|Independent|WI|Standard|https://mbusabercats.com/|mw|/sports/mbball|/sports/wbball|+
marian-university|Marian University (WI)|D3|Northern Athletics Collegiate Conference|WI|Standard|https://sabreathletics.com/|mw|||+
marietta-college|Marietta College|D3|Ohio Athletic Conference|OH|Standard|https://pioneers.marietta.edu/|mw|||+
mary-baldwin-university|Mary Baldwin University|D3|USA South Athletic Conference|VA|Standard|https://marybaldwinathletics.com/|mw|||+
mary-hardin-baylor|Mary Hardin-Baylor|D3|American Southwest Conference|TX|Standard|https://cruathletics.com/|mw|||+
university-of-mary-washington|University of Mary Washington|D3|Coast to Coast Athletic Conference|VA|Standard|https://umweagles.com/|mw|||+
maryville-college|Maryville College|D3|Southern Athletic Association|TN|Standard|https://mcscots.com/|mw|/sports/mbball|/sports/wbball|+
marywood-university|Marywood University|D3|MAC Freedom|PA|Standard|https://marywoodpacers.com/|mw|||/staff.aspx
university-of-massachusetts-dartmouth|University of Massachusetts Dartmouth|D3|Little East Conference|MA|Standard|https://corsairathletics.com/|mw|/sports/mbball|/sports/w-baskbl|+
massachusetts-institute-of-technology|Massachusetts Institute of Technology|D3|New England Women's and Men's Athletic Conference|MA|Elite|https://mitathletics.com/|mw|/sports/mbball|/sports/wbball|+
mcmurry-university|McMurry University|D3|American Southwest Conference|TX|Standard|https://mcmurrysports.com/|mw|||+
medgar-evers-college|Medgar Evers College|D3|City University of New York Athletic Conference|NY|Standard|https://mecathletics.com/|mw|||+
meredith|Meredith|D3|USA South Athletic Conference|NC|Standard|https://goavengingangels.com/|w|||+
methodist-university|Methodist University|D3|USA South Athletic Conference|NC|Standard|https://mumonarchs.com/|mw|||/staff-directory?path=general
middlebury-college|Middlebury College|D3|New England Small College Athletic Conference|VT|Elite|https://athletics.middlebury.edu/|mw|/sports/mbball|/sports/wbball|+
millikin-university|Millikin University|D3|College Conference of Illinois and Wisconsin|IL|Standard|https://athletics.millikin.edu/|mw|||+
millsaps-college|Millsaps College|D3|Southern Athletic Association|MS|Strong|https://gomajors.com/|mw|||+
milwaukee-school-of-engineering|Milwaukee School of Engineering|D3|Northern Athletics Collegiate Conference|WI|Standard|https://msoeraiders.com/|mw|||+
university-of-minnesota-morris|University of Minnesota Morris|D3|Upper Midwest Athletic Conference|MN|Standard|https://morriscougars.com/|mw|||+
monmouth-college|Monmouth College|D3|Midwest Conference|IL|Standard|https://monmouthscots.com/|mw|||+
montclair-state-university|Montclair State University|D3|New Jersey Athletic Conference|NJ|Standard|https://montclairathletics.com/|mw|||+
mount-holyoke|Mount Holyoke|D3|New England Women's and Men's Athletic Conference|MA|Elite|https://athletics.mtholyoke.edu/|w|/sports/mbkb|/sports/wbkb|
mount-saint-mary-college|Mount Saint Mary College|D3|Skyline Conference|NY|Standard|https://msmcknights.com/|mw|||+
university-of-mount-saint-vincent|University of Mount Saint Vincent|D3|Skyline Conference|NY|Standard|https://umsvathletics.com/|mw|||
university-of-mount-union|University of Mount Union|D3|Ohio Athletic Conference|OH|Standard|https://athletics.mountunion.edu/|mw|/sports/mbball|/sports/wbball|+
muhlenberg-college|Muhlenberg College|D3|Centennial Conference|PA|Strong|https://muhlenbergsports.com/|mw|||/staff-directory?path=general
muskingum-university|Muskingum University|D3|Ohio Athletic Conference|OH|Standard|https://fightingmuskies.com/|mw|/sports/mbkb|/sports/wbkb|
nazareth-university|Nazareth University|D3|Empire 8|NY|Standard|https://nazathletics.com/|mw|||+
nebraska-wesleyan-university|Nebraska Wesleyan University|D3|American Rivers Conference|NE|Standard|https://nwusports.com/|mw|||+
neumann-university|Neumann University|D3|MAC Commonwealth|PA|Standard|https://www.neumannathletics.com/|mw|||+
new-england-college|New England College|D3|Great Northeast Athletic Conference|NH|Standard|https://athletics.nec.edu/|mw|/sports/mbball|/sports/wbball|+
university-of-new-england|University of New England|D3|Conference of New England|ME|Standard|https://athletics.une.edu/|mw|||/staff.aspx
the-college-of-new-jersey|The College of New Jersey|D3|New Jersey Athletic Conference|NJ|Strong|https://tcnjathletics.com/|mw|||+
state-university-of-new-york-at-brockport|State University of New York at Brockport|D3|Empire 8|NY|Standard|https://gobrockport.com/|mw|||+
state-university-of-new-york-at-canton|State University of New York at Canton|D3|State University of New York Athletic Conference|NY|Standard|https://rooathletics.com/|mw|||+
state-university-of-new-york-at-cobleskill|State University of New York at Cobleskill|D3|State University of New York Athletic Conference|NY|Standard|https://fightingtigers.cobleskill.edu/|mw|||+
state-university-of-new-york-at-cortland|State University of New York at Cortland|D3|State University of New York Athletic Conference|NY|Standard|https://www.cortlandreddragons.com/|mw|||+
state-university-of-new-york-at-delhi|State University of New York at Delhi|D3|State University of New York Athletic Conference|NY|Standard|https://delhibroncos.com/|mw|/sports/mbkb|/sports/wbkb|
state-university-of-new-york-at-fredonia|State University of New York at Fredonia|D3|State University of New York Athletic Conference|NY|Standard|https://fredoniabluedevils.com/|mw|||+
state-university-of-new-york-maritime-college|State University of New York Maritime College|D3|Skyline Conference|NY|Standard|https://maritimeathletics.com/|mw|||+
state-university-of-new-york-polytechnic-institute|State University of New York Polytechnic Institute|D3|Empire 8|NY|Standard|https://wildcats.sunypoly.edu/|mw|/sports/mbball|/sports/wbball|+
state-university-of-new-york-at-new-paltz|State University of New York at New Paltz|D3|New Jersey Athletic Conference|NY|Strong|https://nphawks.com/|mw|||+
state-university-of-new-york-at-old-westbury|State University of New York at Old Westbury|D3|Skyline Conference|NY|Standard|https://www.oldwestburypanthers.com/|mw|||+
state-university-of-new-york-at-oswego|State University of New York at Oswego|D3|State University of New York Athletic Conference|NY|Standard|https://oswegolakers.com/|mw|||+
new-york-university|New York University|D3|University Athletic Association|NY|Elite|https://gonyuathletics.com/|mw|||+
north-carolina-wesleyan-university|North Carolina Wesleyan University|D3|USA South Athletic Conference|NC|Standard|https://ncwsports.com/|mw|||+
north-central-college|North Central College|D3|College Conference of Illinois and Wisconsin|IL|Standard|https://northcentralcardinals.com/|mw|||+
north-park-university|North Park University|D3|College Conference of Illinois and Wisconsin|IL|Standard|https://athletics.northpark.edu/|mw|||+
norwich-university|Norwich University|D3|Great Northeast Athletic Conference|VT|Standard|https://norwichathletics.com/|mw|||+
notre-dame-of-maryland-university|Notre Dame of Maryland University|D3|United East Conference|MD|Standard|https://notredamegators.com/|mw|||+
oberlin-college|Oberlin College|D3|North Coast Athletic Conference|OH|Elite|https://goyeo.com/|mw|||+
occidental-college|Occidental College|D3|Southern California Intercollegiate Athletic Conference|CA|Elite|https://oxyathletics.com/|mw|||+
ohio-northern-university|Ohio Northern University|D3|Ohio Athletic Conference|OH|Standard|https://onusports.com/|mw|/sports/mbkb|/sports/wbkb|
ohio-wesleyan-university|Ohio Wesleyan University|D3|North Coast Athletic Conference|OH|Strong|https://battlingbishops.com/|mw|||+
otterbein-university|Otterbein University|D3|Ohio Athletic Conference|OH|Standard|https://otterbeincardinals.com/|mw|/sports/mbball||+
university-of-the-ozarks|University of the Ozarks|D3|Southern Collegiate Athletic Conference|AR|Standard|https://uofoathletics.com/|mw|||+
pacific-lutheran-university|Pacific Lutheran University|D3|Northwest Conference|WA|Standard|https://golutes.com/|mw|||/staff.aspx
pacific-university|Pacific University|D3|Northwest Conference|OR|Standard|https://goboxers.com/|mw|||+
pennsylvania-college-of-technology|Pennsylvania College of Technology|D3|United East Conference|PA|Standard|https://pctwildcats.com/|mw|||+
pfeiffer-university|Pfeiffer University|D3|USA South Athletic Conference|NC|Standard|https://gofalconsports.com/|mw|||+
piedmont-university|Piedmont University|D3|Collegiate Conference of the South|GA|Standard|https://piedmontlions.com/|mw|||+
university-of-pittsburgh-at-bradford|University of Pittsburgh at Bradford|D3|Allegheny Mountain Collegiate Conference|PA|Strong|https://athletics.pittbradford.org/|mw|/sports/mbkb|/sports/wbkb|
university-of-pittsburgh-at-greensburg|University of Pittsburgh at Greensburg|D3|Allegheny Mountain Collegiate Conference|PA|Strong|https://pittgreensburgathletics.com/|mw|||+
plymouth-state-university|Plymouth State University|D3|Little East Conference|NH|Standard|https://athletics.plymouth.edu/|mw|/sports/mbball|/sports/wbball|+
pomona-pitzer|Pomona-Pitzer|D3|Southern California Intercollegiate Athletic Conference|CA|Elite|https://sagehens.com/|mw|/sports/mbball|/sports/wbball|+
principia-college|Principia College|D3|St. Louis Intercollegiate Athletic Conference|IL|Strong|https://athletics.principiacollege.edu/|mw|||/staff-directory?path=general
ramapo-college|Ramapo College|D3|New Jersey Athletic Conference|NJ|Standard|https://ramapoathletics.com/|mw|||+
randolph-macon|Randolph-Macon|D3|Old Dominion Athletic Conference|VA|Strong|https://rmcathletics.com/|mw|||+
university-of-redlands|University of Redlands|D3|Southern California Intercollegiate Athletic Conference|CA|Standard|https://goredlands.com/|mw|||+
regent-university|Regent University|D3|Coast to Coast Athletic Conference|VA|Standard|https://regentroyals.com/|mw|||+
rensselaer-polytechnic-institute|Rensselaer Polytechnic Institute|D3|Liberty League|NY|Strong|https://rpiathletics.com/|mw|||+
rhode-island-college|Rhode Island College|D3|Little East Conference|RI|Standard|https://goanchormen.com/|mw|/sports/mbball|/sports/wbball|+
rhodes-college|Rhodes College|D3|Southern Athletic Association|TN|Strong|https://rhodeslynx.com/|mw|||+
ripon-college|Ripon College|D3|Midwest Conference|WI|Standard|https://riponredhawks.com/|mw|||+
rivier-university|Rivier University|D3|Great Northeast Athletic Conference|NH|Standard|https://rivierathletics.com/|mw|||+
roanoke-college|Roanoke College|D3|Old Dominion Athletic Conference|VA|Standard|https://roanokemaroons.com/|mw|||+
university-of-rochester|University of Rochester|D3|University Athletic Association|NY|Elite|https://uofrathletics.com/|mw|||+
rochester-institute-of-technology|Rochester Institute of Technology|D3|Liberty League|NY|Strong|https://ritathletics.com/|mw|||+
rockford-university|Rockford University|D3|Northern Athletics Collegiate Conference|IL|Standard|https://rockfordregents.com/|mw|/sports/mbball|/sports/wbball|+
roger-williams-university|Roger Williams University|D3|Conference of New England|RI|Standard|https://rwuhawks.com/|mw|||+
rose-hulman-institute-of-technology|Rose-Hulman Institute of Technology|D3|Heartland Collegiate Athletic Conference|IN|Elite|https://athletics.rose-hulman.edu/|mw|/sports/mbball|/sports/wbball|+
rowan-university|Rowan University|D3|New Jersey Athletic Conference|NJ|Strong|https://www.rowanathletics.com/|mw|||+
st-catherine-university|St. Catherine University|D3|Minnesota Intercollegiate Athletic Conference|MN|Standard|https://stkatesathletics.com/|w|||+
saint-francis-university|Saint Francis University|D3|Presidents' Athletic Conference|PA|Standard|https://sfuathletics.com/|mw|||+
st-john-fisher-university|St. John Fisher University|D3|Empire 8|NY|Standard|https://sjfathletics.com/|mw|||+
university-of-saint-joseph|University of Saint Joseph|D3|Great Northeast Athletic Conference|CT|Standard|https://usjbluejays.com/|mw|/sports/mbkb|/sports/wbkb|
saint-joseph-s-college-of-maine|Saint Joseph's College of Maine|D3|Great Northeast Athletic Conference|ME|Strong|https://gomonks.com/|mw|/sports/mbball||+
st-lawrence-university|St. Lawrence University|D3|Liberty League|NY|Strong|https://saintsathletics.com/|mw|||+
st-mary-s-college-of-maryland|St. Mary's College of Maryland|D3|United East Conference|MD|Strong|https://smcmathletics.com/|mw|||+
saint-mary-s-university-of-minnesota|Saint Mary's University of Minnesota|D3|Minnesota Intercollegiate Athletic Conference|MN|Standard|https://saintmaryssports.com/|mw|||+
st-norbert-college|St. Norbert College|D3|Northern Athletics Collegiate Conference|WI|Standard|https://athletics.snc.edu/|mw|||+
the-college-of-st-scholastica|The College of St. Scholastica|D3|Minnesota Intercollegiate Athletic Conference|MN|Standard|https://csssaints.com/|mw|||+
university-of-st-thomas|University of St. Thomas|D3|Southern Collegiate Athletic Conference|TX|Standard|https://ustcelts.com/|mw|/sports/mbball|/sports/wbball|+
saint-vincent-college|Saint Vincent College|D3|Presidents' Athletic Conference|PA|Standard|https://athletics.stvincent.edu/|mw|||+
salem-college|Salem College|D3|USA South Athletic Conference|NC|Standard|https://salemcollegeathletics.com/|w||/sports/wbball|+
salem-state-university|Salem State University|D3|Massachusetts State Collegiate Athletic Conference|MA|Standard|https://www.salemstatevikings.com/|mw|/sports/mbkb|/sports/wbkb|
salisbury-university|Salisbury University|D3|Coast to Coast Athletic Conference|MD|Strong|https://suseagulls.com/|mw|||+
salve-regina-university|Salve Regina University|D3|New England Women's and Men's Athletic Conference|RI|Standard|https://salveathletics.com/|mw|||+
sarah-lawrence-college|Sarah Lawrence College|D3|Skyline Conference|NY|Standard|https://gogryphons.com/|mw|||+
schreiner-university|Schreiner University|D3|American Southwest Conference|TX|Standard|https://www.schreinermountaineers.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-scranton|University of Scranton|D3|Landmark Conference|PA|Standard|https://athletics.scranton.edu/|mw|||+
shenandoah-university|Shenandoah University|D3|Old Dominion Athletic Conference|VA|Standard|https://suhornets.com/|mw|||+
simpson-college|Simpson College|D3|American Rivers Conference|IA|Standard|https://simpsonathletics.com/|mw|/sports/mbkb|/sports/wbkb|
skidmore-college|Skidmore College|D3|Liberty League|NY|Elite|https://skidmoreathletics.com/|mw|||+
smith|Smith|D3|New England Women's and Men's Athletic Conference|MA|Elite|https://gosmithbears.com/|w|||
university-of-southern-maine|University of Southern Maine|D3|Little East Conference|ME|Standard|https://southernmainehuskies.com/|mw|/sports/mbkb|/sports/wbkb|+
southern-virginia-university|Southern Virginia University|D3|USA South Athletic Conference|VA|Standard|https://knightathletics.com/|mw|||+
southwestern-university|Southwestern University|D3|Southern Athletic Association|TX|Strong|https://southwesternpirates.com/|mw|/sports/mbball|/sports/wbball|+
spalding-university|Spalding University|D3|St. Louis Intercollegiate Athletic Conference|KY|Standard|https://spaldingathletics.com/|mw|||+
springfield-college|Springfield College|D3|New England Women's and Men's Athletic Conference|MA|Strong|https://springfieldcollegepride.com/|mw|/sports/mbball|/sports/wbball|+
stevens-institute-of-technology|Stevens Institute of Technology|D3|MAC Freedom|NJ|Strong|https://stevensducks.com/|mw|||+
stevenson-university|Stevenson University|D3|MAC Commonwealth|MD|Standard|https://gomustangsports.com/|mw|/sports/mbball|/sports/wbball|+
suffolk-university|Suffolk University|D3|Conference of New England|MA|Standard|https://www.gosuffolkrams.com/|mw|/sports/mbkb|/sports/wbkb|
swarthmore|Swarthmore|D3|Centennial Conference|PA|Elite|https://swarthmoreathletics.com/|mw|||+
texas-lutheran-university|Texas Lutheran University|D3|Southern Collegiate Athletic Conference|TX|Standard|https://tlubulldogs.com/|mw|||+
thiel-college|Thiel College|D3|Presidents' Athletic Conference|PA|Standard|https://thielathletics.com/|mw|||+
thomas-college|Thomas College|D3|North Atlantic Conference|ME|Standard|https://athletics.thomas.edu/|mw|/sports/mbball|/sports/wbball|+
transylvania-university|Transylvania University|D3|Heartland Collegiate Athletic Conference|KY|Strong|https://transysports.com/|mw|/sports/mbball|/sports/wbball|+
trine|Trine|D3|Michigan Intercollegiate Athletic Association|IN|Standard|https://trinethunder.com/|mw|/sports/mbball|/sports/wbball|+
trinity-college|Trinity College|D3|New England Small College Athletic Conference|CT|Elite|https://bantamsports.com/|mw|/sports/mbball|/sports/wbball|+
trinity-university|Trinity University|D3|Southern Athletic Association|TX|Elite|https://trinitytigers.com/|mw|||+
tufts-university|Tufts University|D3|New England Small College Athletic Conference|MA|Elite|https://gotuftsjumbos.com/|mw|||+
union-college|Union College (NY)|D3|Liberty League|NY|Strong|https://unionathletics.com/|mw|||+
united-states-coast-guard-academy|United States Coast Guard Academy|D3|New England Women's and Men's Athletic Conference|CT|Elite|https://coastguardathletics.com/|mw|||+
united-states-merchant-marine-academy|United States Merchant Marine Academy|D3|Skyline Conference|NY|Standard|https://www.usmmasports.com/|mw|||+
ursinus-college|Ursinus College|D3|Centennial Conference|PA|Standard|https://ursinusathletics.com/|mw|/sports/mbball||+
utica-university|Utica University|D3|Empire 8|NY|Standard|https://uticapioneers.com/|mw|||+
vassar-college|Vassar College|D3|Liberty League|NY|Elite|https://www.vassarathletics.com/|mw|||+
vermont-state-university-castleton|Vermont State University–Castleton|D3|Little East Conference|VT|Standard|https://castletonsports.com/|mw|/sports/mbball|/sports/wbball|+
wabash|Wabash|D3|North Coast Athletic Conference|IN|Strong|https://sports.wabash.edu/|m|||+
wartburg-college|Wartburg College|D3|American Rivers Conference|IA|Standard|https://go-knights.net/|mw|||+
washington-jefferson-college|Washington & Jefferson College|D3|Presidents' Athletic Conference|PA|Standard|https://gopresidents.com/|mw|||+
washington-and-lee-university|Washington and Lee University|D3|Old Dominion Athletic Conference|VA|Elite|https://generalssports.com/|mw|||+
washington-college|Washington College|D3|Centennial Conference|MD|Strong|https://washcollsports.com/|mw|||+
washington-university-in-st-louis|Washington University in St. Louis|D3|University Athletic Association|MO|Elite|https://washubears.com/|mw|/sports/mbball|/sports/wbball|+
wellesley|Wellesley|D3|New England Women's and Men's Athletic Conference|MA|Elite|https://wellesleyblue.com/|w|||+
wentworth-institute-of-technology|Wentworth Institute of Technology|D3|Conference of New England|MA|Standard|https://www.wentworthathletics.com/|mw|/sports/mbkb|/sports/wbkb|
wesleyan-university|Wesleyan University|D3|New England Small College Athletic Conference|CT|Elite|https://athletics.wesleyan.edu/|mw|/sports/mbkb|/sports/wbball|+
western-connecticut-state-university|Western Connecticut State University|D3|Little East Conference|CT|Standard|https://westconnathletics.com/|mw|/sports/mbball|/sports/wbball|+
westfield-state-university|Westfield State University|D3|Massachusetts State Collegiate Athletic Conference|MA|Standard|https://www.westfieldstateowls.com/|mw|/sports/mbkb|/sports/wbkb|
westminster-college|Westminster College (MO)|D3|St. Louis Intercollegiate Athletic Conference|MO|Standard|https://wcbluejays.wcmo.edu/calendar|mw|/sports/mbball|/sports/wbball|+
westminster-college-pa|Westminster College (PA)|D3|Presidents' Athletic Conference|PA|Standard|https://athletics.westminster.edu/|mw|||+
wheaton-college|Wheaton College|D3|New England Women's and Men's Athletic Conference|MA|Strong|https://wheatoncollegelyons.com/|mw|/sports/mbball|/sports/wbball|+
whittier-college|Whittier College|D3|Southern California Intercollegiate Athletic Conference|CA|Standard|https://wcpoets.com/|mw|/sports/mbball|/sports/wbball|+
whitworth|Whitworth|D3|Northwest Conference|WA|Strong|https://whitworthpirates.com/|mw|||+
widener-university|Widener University|D3|MAC Commonwealth|PA|Standard|https://widenerpride.com/|mw|||+
wilkes-university|Wilkes University|D3|Landmark Conference|PA|Standard|https://gowilkesu.com/|mw|||+
willamette-university|Willamette University|D3|Northwest Conference|OR|Standard|https://www.wubearcats.com/|mw|/sports/mbkb|/sports/wbkb|
william-paterson-university|William Paterson University|D3|New Jersey Athletic Conference|NJ|Standard|https://www.wpupioneers.com/|mw||/sports/wbball|+
williams|Williams|D3|New England Small College Athletic Conference|MA|Elite|https://ephsports.williams.edu/|mw|/sports/mbball|/sports/wbball|+
wilmington-college|Wilmington College|D3|Ohio Athletic Conference|OH|Standard|https://wilmingtonquakers.com/|mw|/sports/mbball|/sports/wbball|+
wilson-college|Wilson College|D3|United East Conference|PA|Standard|https://wilsonphoenix.com/|mw|||+
university-of-wisconsin-eau-claire|University of Wisconsin–Eau Claire|D3|Wisconsin Intercollegiate Athletic Conference|WI|Standard|https://blugolds.com/|mw|/sports/mbball|/sports/wbball|+
university-of-wisconsin-la-crosse|University of Wisconsin–La Crosse|D3|Wisconsin Intercollegiate Athletic Conference|WI|Standard|https://uwlathletics.com/|mw|||+
wisconsin-lutheran-college|Wisconsin Lutheran College|D3|Northern Athletics Collegiate Conference|WI|Standard|https://wlcsports.com/|mw|/sports/mbball|/sports/wbball|+
wisconsin-oshkosh|Wisconsin-Oshkosh|D3|Wisconsin Intercollegiate Athletic Conference|WI|Standard|https://uwoshkoshtitans.com/|mw|/sports/mbball|/sports/wbball|+
university-of-wisconsin-platteville|University of Wisconsin–Platteville|D3|Wisconsin Intercollegiate Athletic Conference|WI|Standard|https://letsgopioneers.com/|mw|/sports/mbball|/sports/wbball|+
university-of-wisconsin-river-falls|University of Wisconsin–River Falls|D3|Wisconsin Intercollegiate Athletic Conference|WI|Standard|https://uwrfsports.com/|mw|||+
university-of-wisconsin-stevens-point|University of Wisconsin–Stevens Point|D3|Wisconsin Intercollegiate Athletic Conference|WI|Standard|https://athletics.uwsp.edu/|mw|||+
university-of-wisconsin-stout-polytechnic|University of Wisconsin–Stout Polytechnic|D3|Wisconsin Intercollegiate Athletic Conference|WI|Standard|https://stoutbluedevils.com/|mw|||
university-of-wisconsin-superior|University of Wisconsin–Superior|D3|Upper Midwest Athletic Conference|WI|Standard|https://uwsyellowjackets.com/|mw|||+
university-of-wisconsin-whitewater|University of Wisconsin–Whitewater|D3|Wisconsin Intercollegiate Athletic Conference|WI|Standard|https://uwwsports.com/|mw|||+
wittenberg-university|Wittenberg University|D3|North Coast Athletic Conference|OH|Standard|https://www.wittenbergtigers.com/|mw|/sports/mbkb|/sports/wbkb|
college-of-wooster|College of Wooster|D3|North Coast Athletic Conference|OH|Strong|https://woosterathletics.com/|mw|/sports/mbball|/sports/wbball|+
worcester-polytechnic-institute|Worcester Polytechnic Institute|D3|New England Women's and Men's Athletic Conference|MA|Standard|https://athletics.wpi.edu/|mw|||+
yeshiva-university|Yeshiva University|D3|Skyline Conference|NY|Standard|https://yumacs.com/|mw|||+
york-college-of-pennsylvania|York College of Pennsylvania|D3|MAC Commonwealth|PA|Standard|https://ycpspartans.com/|mw|||+
abraham-baldwin-agricultural-college|Abraham Baldwin Agricultural College|NAIA|Southern States Athletic Conference|GA|Standard|https://athletics.abac.edu/|mw|||+
andrew-college|Andrew College|NAIA|Southern States Athletic Conference|GA|Standard|https://andrewfightingtigers.com/|mw|||+
aquinas-college|Aquinas College|NAIA|Wolverine–Hoosier Athletic Conference|MI|Standard|https://aqsaints.com/|mw|||/staff.aspx
arkansas-baptist-college|Arkansas Baptist College|NAIA|Continental Athletic Conference|AR|Standard|https://abcbuffaloes.com/|mw|||+
ave-maria-university|Ave Maria University|NAIA|Sun Conference|FL|Standard|https://avemariagyrenes.com/|mw|||+
avila-university|Avila University|NAIA|Kansas Collegiate Athletic Conference|MO|Standard|https://www.avilaathletics.com/|mw|/sports/mbkb|/sports/wbkb|
baker-university|Baker University|NAIA|Heart of America Athletic Conference|KS|Standard|https://bakerwildcats.com/|mw|/sports/mbkb|/sports/wbkb|
benedictine-college|Benedictine College|NAIA|Heart of America Athletic Conference|KS|Strong|https://ravenathletics.com/|mw|/sports/mbball|/sports/wbball|+
bethany-college|Bethany College|NAIA|Kansas Collegiate Athletic Conference|KS|Standard|https://www.bethanyswedes.com/|mw|/sports/mbkb|/sports/wbkb|
bethel-college-ks|Bethel College (KS)|NAIA|Kansas Collegiate Athletic Conference|KS|Standard|https://bethelthreshers.com/|mw|||+
bethel-university-in|Bethel University (IN)|NAIA|Crossroads League|IN|Standard|https://bupilots.com/|mw|||+
bethel-university-tn|Bethel University (TN)|NAIA|Mid-South Conference|TN|Standard|https://bethelathletics.com/|mw|/sports/mbball||+
bismarck-state-college|Bismarck State College|NAIA|Frontier Conference|ND|Standard|https://bscmystics.com/|mw|||+
blue-mountain-christian-university|Blue Mountain Christian University|NAIA|Southern States Athletic Conference|MS|Standard|https://bmcusports.com/|mw|||+
bluefield-university|Bluefield University|NAIA|Appalachian Athletic Conference|VA|Standard|https://burams.com/|mw|||+
brewton-parker-christian-university|Brewton–Parker Christian University|NAIA|Southern States Athletic Conference|GA|Standard|https://bpcuathletics.com/|mw|||+
briar-cliff-university|Briar Cliff University|NAIA|Great Plains Athletic Conference|IA|Standard|https://bcuchargers.com/|mw|/sports/mbball|/sports/wbball|+
bryan-college|Bryan College|NAIA|Appalachian Athletic Conference|TN|Standard|https://bryanlions.com/|mw|/sports/mbkb|/sports/wbkb|
bushnell-university|Bushnell University|NAIA|Cascade Collegiate Conference|OR|Standard|https://bushnellbeacons.com/|mw|||+
calumet-college-of-st-joseph|Calumet College of St. Joseph|NAIA|Chicagoland Collegiate Athletic Conference|IN|Standard|https://www.ccsjathletics.com/|mw|/sports/mbkb|/sports/wbkb|
campbellsville-university|Campbellsville University|NAIA|Mid-South Conference|KY|Standard|https://campbellsvilletigers.com/|mw|||+
carolina-university|Carolina University|NAIA|Continental Athletic Conference|NC|Standard|https://cubruins.com/|mw|||/staff-directory?path=general
carroll-college|Carroll College|NAIA|Frontier Conference|MT|Strong|https://carrollathletics.com/|mw|||/staff-directory?path=general
central-christian-college-of-kansas|Central Christian College of Kansas|NAIA|Sooner Athletic Conference|KS|Strong|https://ccctigers.com/|mw|||+
central-methodist-university|Central Methodist University|NAIA|Heart of America Athletic Conference|MO|Standard|https://www.cmueagles.com/|mw|/sports/mbkb|/sports/wbkb|
clarke-university|Clarke University|NAIA|Heart of America Athletic Conference|IA|Standard|https://clarkepride.com/|w|/sports/mbkb|/sports/wbkb|
cleary-university|Cleary University|NAIA|Wolverine–Hoosier Athletic Conference|MI|Standard|https://www.clearycougars.com/|mw|/sports/mbkb|/sports/wbkb|
college-of-coastal-georgia|College of Coastal Georgia|NAIA|Sun Conference|GA|Standard|https://coastalgeorgiasports.com/|mw|||+
columbia-college-mo|Columbia College (MO)|NAIA|American Midwest Conference|MO|Standard|https://columbiacougars.com/|mw|||+
columbia-college-sc|Columbia College (SC)|NAIA|Appalachian Athletic Conference|SC|Standard|https://www.gokoalas.com/|mw|/sports/mbkb|/sports/wbkb|
columbia-international-university|Columbia International University|NAIA|Appalachian Athletic Conference|SC|Standard|https://ciurams.com/|mw|||+
concordia-university-nebraska|Concordia University–Nebraska|NAIA|Great Plains Athletic Conference|NE|Standard|https://www.cune.edu/athletics|mw|/athletics/teams/basketball|/athletics/teams/womens-basketball|/athletics/directory
corban-university|Corban University|NAIA|Cascade Collegiate Conference|OR|Standard|https://corbanwarriors.com/|mw|||+
crowley-s-ridge-college|Crowley's Ridge College|NAIA|American Midwest Conference|AR|Standard|https://www.crcpioneers.com/|mw|/sports/mbkb|/sports/wbkb|
culver-stockton-college|Culver–Stockton College|NAIA|Heart of America Athletic Conference|MO|Standard|https://www.cscwildcats.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-the-cumberlands|University of the Cumberlands|NAIA|Mid-South Conference|KY|Standard|https://cumberlandspatriots.com/|mw|||+
dakota-state-university|Dakota State University|NAIA|Frontier Conference|SD|Standard|https://dsuathletics.com/|mw|||+
dalton-state-college|Dalton State College|NAIA|Southern States Athletic Conference|GA|Standard|https://dsroadrunners.com/|m|||+
dickinson-state-university|Dickinson State University|NAIA|Frontier Conference|ND|Standard|https://dsubluehawks.com/|mw|/sports/mbball|/sports/wbball|+
dillard-university|Dillard University|NAIA|HBCU Athletic Conference|LA|Standard|https://www.dillardbleudevils.com/|mw|/sports/mbkb|/sports/wbkb|
dordt|Dordt|NAIA|Great Plains Athletic Conference|IA|Standard|https://godordt.com/|mw|||+
eastern-oregon-university|Eastern Oregon University|NAIA|Cascade Collegiate Conference|OR|Standard|https://eousports.com/|mw|||+
evangel-university|Evangel University|NAIA|Kansas Collegiate Athletic Conference|MO|Standard|https://evangelathletics.com/|mw|/sports/mbkb|/sports/wbkb|+
faulkner|Faulkner|NAIA|Southern States Athletic Conference|AL|Open|https://faulknereagles.com/|mw||/sports/wbball|+
florida-college|Florida College|NAIA|Continental Athletic Conference|FL|Standard|https://www.wearefc.com/|m|/sports/mbkb|/sports/wbkb|
florida-memorial-university|Florida Memorial University|NAIA|Sun Conference|FL|Standard|https://athletics.fmu.edu/|mw|||+
florida-national-university|Florida National University|NAIA|Continental Athletic Conference|FL|Standard|https://fnusports.com/|mw|||+
freed-hardeman|Freed-Hardeman|NAIA|Mid-South Conference|TN|Standard|https://gofhulions.com/|mw|/sports/mbball|/sports/wbball|+
friends-university|Friends University|NAIA|Kansas Collegiate Athletic Conference|KS|Standard|https://friendsathletics.com/|mw|||+
georgetown-college|Georgetown College|NAIA|Mid-South Conference|KY|Standard|https://georgetowncollegeathletics.com/|mw|/sports/mbkb|/sports/wbkb|
governors-state-university|Governors State University|NAIA|Chicagoland Collegiate Athletic Conference|IL|Strong|https://www.gsujaguars.com/|mw|/sports/mbkb|/sports/wbkb|
grace|Grace|NAIA|Crossroads League|IN|Standard|https://gclancers.com/|mw|||+
graceland-university|Graceland University|NAIA|Heart of America Athletic Conference|IA|Standard|https://gujackets.com/|mw|/sports/mbkb|/sports/wbkb|
grand-view-university|Grand View University|NAIA|Heart of America Athletic Conference|IA|Standard|https://gvvikings.com/|mw|||+
hannibal-lagrange-university|Hannibal–LaGrange University|NAIA|American Midwest Conference|MO|Standard|https://hlgtrojans.com/|mw|||+
harris-stowe-state-university|Harris–Stowe State University|NAIA|American Midwest Conference|MO|Standard|https://hornetsathletics.com/|mw|||+
haskell-indian-nations-university|Haskell Indian Nations University|NAIA|Continental Athletic Conference|KS|Standard|https://haskellathletics.com/|mw|||+
hesston-college|Hesston College|NAIA|Continental Athletic Conference|KS|Standard|https://hclarks.com/|mw|||/staff.aspx
holy-cross-college|Holy Cross College|NAIA|Chicagoland Collegiate Athletic Conference|IN|Standard|https://www.hcsaints.com/|mw|/sports/mbkb|/sports/wbkb|
hope-international-university|Hope International University|NAIA|Great Southwest Athletic Conference|CA|Standard|https://hiuroyals.com/|mw|||+
huntington-university|Huntington University|NAIA|Crossroads League|IN|Standard|https://huathletics.com/|mw|/sports/mbkb|/sports/wbkb|
huston-tillotson-university|Huston–Tillotson University|NAIA|HBCU Athletic Conference|TX|Standard|https://htramsathletics.com/|mw|||+
college-of-idaho|College of Idaho|NAIA|Cascade Collegiate Conference|ID|Strong|https://yoteathletics.com/|mw|||+
indiana-institute-of-technology|Indiana Institute of Technology|NAIA|Wolverine–Hoosier Athletic Conference|IN|Standard|https://indianatechwarriors.com/|mw|||+
indiana-university-columbus|Indiana University Columbus|NAIA|River States Conference|IN|Standard|https://iuccrimsonpride.com/|mw|||+
indiana-university-northwest|Indiana University Northwest|NAIA|Chicagoland Collegiate Athletic Conference|IN|Standard|https://iunredhawks.com/|mw|||+
indiana-university-south-bend|Indiana University South Bend|NAIA|Chicagoland Collegiate Athletic Conference|IN|Standard|https://iusbtitans.com/|mw|||/staff.aspx
indiana-university-southeast|Indiana University Southeast|NAIA|River States Conference|IN|Standard|https://iusathletics.com/|mw|/sports/mbball||+
indiana-wesleyan|Indiana Wesleyan|NAIA|Crossroads League|IN|Standard|https://iwuwildcats.com/|mw|||/staff.aspx
john-brown-university|John Brown University|NAIA|Sooner Athletic Conference|AR|Standard|https://jbuathletics.com/|mw|||+
judson-university|Judson University|NAIA|Chicagoland Collegiate Athletic Conference|IL|Standard|https://www.judsoneagles.com/|mw|/sports/mbkb|/sports/wbkb|
kansas-wesleyan-university|Kansas Wesleyan University|NAIA|Kansas Collegiate Athletic Conference|KS|Standard|https://kwucoyotes.com/|mw|||+
keiser-university|Keiser University|NAIA|Sun Conference|FL|Standard|https://kuseahawks.com/|mw|||+
kentucky-christian-university|Kentucky Christian University|NAIA|River States Conference|KY|Standard|https://www.kcuknights.com/|mw|/sports/mbkb|/sports/wbkb|
la-sierra-university|La Sierra University|NAIA|Great Southwest Athletic Conference|CA|Standard|https://lsugoldeneagles.com/|mw|/sports/mbball|/sports/wbball|+
langston|Langston|NAIA|Sooner Athletic Conference|OK|Open|https://langstonsports.com/|mw|||+
lawrence-technological-university|Lawrence Technological University|NAIA|Wolverine–Hoosier Athletic Conference|MI|Strong|https://ltuathletics.com/|mw|||+
life-university|Life University|NAIA|Southern States Athletic Conference|GA|Standard|https://liferunningeagles.com/|mw|||+
lindsey-wilson-university|Lindsey Wilson University|NAIA|Mid-South Conference|KY|Standard|https://lindseyathletics.com/|mw|||+
louisiana-christian-university|Louisiana Christian University|NAIA|Red River Athletic Conference|LA|Standard|https://www.lcwildcats.net/|mw|||+
louisiana-state-university-at-alexandria|Louisiana State University at Alexandria|NAIA|Red River Athletic Conference|LA|Standard|https://lsuagenerals.com/|mw|||+
louisiana-state-university-in-shreveport|Louisiana State University in Shreveport|NAIA|Red River Athletic Conference|LA|Standard|https://www.lsusathletics.com/|mw|/sports/mbkb|/sports/wbkb|
loyola-new-orleans|Loyola New Orleans|NAIA|Southern States Athletic Conference|LA|Strong|https://loyolawolfpack.com/|mw|||+
madonna-university|Madonna University|NAIA|Wolverine–Hoosier Athletic Conference|MI|Standard|https://mucrusaders.com/|mw|||+
marian-university-in|Marian University (IN)|NAIA|Crossroads League|IN|Standard|https://muknights.com/|mw|||+
mcpherson-college|McPherson College|NAIA|Kansas Collegiate Athletic Conference|KS|Standard|https://macbulldogs.com/|mw|||+
mid-america-christian-university|Mid-America Christian University|NAIA|Sooner Athletic Conference|OK|Standard|https://macuathletics.com/|mw|||+
midamerica-nazarene-university|MidAmerica Nazarene University|NAIA|Heart of America Athletic Conference|KS|Standard|https://mnusports.com/|mw|||+
milligan-university|Milligan University|NAIA|Appalachian Athletic Conference|TN|Standard|https://milliganbuffs.com/|mw|/sports/mbball|/sports/wbball|+
mission-university|Mission University|NAIA|American Midwest Conference|MO|Standard|https://gopatriotathletics.com/|mw|||+
missouri-baptist-university|Missouri Baptist University|NAIA|Heart of America Athletic Conference|MO|Standard|https://mbuspartans.com/|mw|||+
university-of-mobile|University of Mobile|NAIA|Southern States Athletic Conference|AL|Standard|https://umobilerams.com/|mw|||+
montana-state-university-northern|Montana State University–Northern|NAIA|Frontier Conference|MT|Standard|https://golightsgo.com/|mw|||+
montana-technological-university|Montana Technological University|NAIA|Frontier Conference|MT|Standard|https://godiggers.com/|mw|||+
university-of-montana-western|University of Montana–Western|NAIA|Frontier Conference|MT|Standard|https://umwbulldogs.com/|mw|||+
morningside|Morningside|NAIA|Great Plains Athletic Conference|IA|Standard|https://msidemustangs.com/|mw|/sports/mbkb|/sports/wbkb|
mount-marty-university|Mount Marty University|NAIA|Great Plains Athletic Conference|SD|Standard|https://mountmartyathletics.com/|mw|||+
mount-mercy-university|Mount Mercy University|NAIA|Heart of America Athletic Conference|IA|Standard|https://www.mountmercymustangs.com/|mw|/sports/mbkb|/sports/wbkb|
mount-vernon-nazarene-university|Mount Vernon Nazarene University|NAIA|Crossroads League|OH|Standard|https://www.mvnucougars.com/|mw|/sports/mbkb|/sports/wbkb|
new-college-of-florida|New College of Florida|NAIA|Sun Conference|FL|Standard|https://gomightybanyans.com/|mw|||+
north-american-university|North American University|NAIA|Red River Athletic Conference|TX|Standard|https://stallions.na.edu/|mw|||/staff-directory?path=general
university-of-north-texas-at-dallas|University of North Texas at Dallas|NAIA|Red River Athletic Conference|TX|Standard|https://untdathletics.com/|mw|/sports/mbkb|/sports/wbkb|
northern-new-mexico-college|Northern New Mexico College|NAIA|California Pacific Conference|NM|Standard|https://nnmceagles.com/|mw|/sports/mbball|/sports/wbball|+
northwest-university|Northwest University|NAIA|Cascade Collegiate Conference|WA|Standard|https://nueagles.com/|mw|||+
northwestern-college|Northwestern College|NAIA|Great Plains Athletic Conference|IA|Standard|https://nwcraiders.com/|mw|||+
oakwood-university|Oakwood University|NAIA|HBCU Athletic Conference|AL|Strong|https://athletics.oakwood.edu/|mw|||/staff-directory?path=general
oklahoma-city|Oklahoma City|NAIA|Sooner Athletic Conference|OK|Standard|https://www.ocusports.com/|mw|||+
oklahoma-panhandle-state-university|Oklahoma Panhandle State University|NAIA|Sooner Athletic Conference|OK|Standard|https://www.opsuaggies.com/|mw|/sports/mbkb|/sports/wbkb|
oklahoma-wesleyan-university|Oklahoma Wesleyan University|NAIA|Kansas Collegiate Athletic Conference|OK|Standard|https://okwueagles.com/|mw|/sports/mbball|/sports/wbball|+
oregon-institute-of-technology|Oregon Institute of Technology|NAIA|Cascade Collegiate Conference|OR|Standard|https://oregontechowls.com/|mw|||+
ottawa-university|Ottawa University|NAIA|Kansas Collegiate Athletic Conference|KS|Standard|https://ottawabraves.com/|mw|||+
college-of-the-ozarks|College of the Ozarks|NAIA|Sooner Athletic Conference|MO|Standard|https://bobcats.cofo.edu/|mw|/sports/mbkb|/sports/wbkb|
park-university|Park University|NAIA|Heart of America Athletic Conference|MO|Standard|https://parkathletics.com/|mw|||+
paul-quinn-college|Paul Quinn College|NAIA|HBCU Athletic Conference|TX|Standard|https://www.paulquinnathletics.com/|mw|/sports/mbkb|/sports/wbkb|
philander-smith-university|Philander Smith University|NAIA|HBCU Athletic Conference|AR|Standard|https://www.philanderathletics.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-pikeville|University of Pikeville|NAIA|Appalachian Athletic Conference|KY|Standard|https://upikebears.com/|mw|||+
point-university|Point University|NAIA|Southern States Athletic Conference|GA|Standard|https://skyhawkathletics.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-providence|University of Providence|NAIA|Frontier Conference|MT|Standard|https://upargos.com/|mw|||+
reinhardt-university|Reinhardt University|NAIA|Appalachian Athletic Conference|GA|Standard|https://www.reinhardteagles.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-rio-grande|University of Rio Grande|NAIA|River States Conference|OH|Standard|https://www.rioredstorm.com/|mw|/sports/mbkb|/sports/wbkb|
rochester-christian-university|Rochester Christian University|NAIA|Wolverine–Hoosier Athletic Conference|MI|Standard|https://rcuwarriors.com/|mw|/sports/mbkb|/sports/wbkb|
rocky-mountain-college|Rocky Mountain College|NAIA|Frontier Conference|MT|Standard|https://gobattlinbears.com/|mw|||+
st-ambrose-university|St. Ambrose University|NAIA|Heart of America Athletic Conference|IA|Standard|https://saubees.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-st-francis|University of St. Francis|NAIA|Chicagoland Collegiate Athletic Conference|IL|Standard|https://gofightingsaints.com/|mw|||+
university-of-saint-francis|University of Saint Francis|NAIA|Crossroads League|IN|Standard|https://saintfranciscougars.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-saint-mary|University of Saint Mary|NAIA|Kansas Collegiate Athletic Conference|KS|Standard|https://www.gospires.com/|mw|/sports/mbball|/sports/wbball|+
saint-mary-of-the-woods-college|Saint Mary-of-the-Woods College|NAIA|River States Conference|IN|Standard|https://smwcathletics.com/|mw|||+
st-thomas-university|St. Thomas University|NAIA|Sun Conference|FL|Standard|https://stubobcats.com/|mw|||/staff-directory?path=gen
saint-xavier-university|Saint Xavier University|NAIA|Chicagoland Collegiate Athletic Conference|IL|Standard|https://sxucougars.com/|mw|||+
savannah-college-of-art-and-design|Savannah College of Art and Design|NAIA|Sun Conference|GA|Standard|https://scadathletics.com/|mw|||+
university-of-science-and-arts-of-oklahoma|University of Science and Arts of Oklahoma|NAIA|Sooner Athletic Conference|OK|Standard|https://www.usaoathletics.com/|mw|/sports/mbkb|/sports/wbkb|
southeastern-university|Southeastern University|NAIA|Sun Conference|FL|Strong|https://fire.seu.edu/index.aspx|mw||/sports/wbball|+
southern-university-at-new-orleans|Southern University at New Orleans|NAIA|HBCU Athletic Conference|LA|Standard|https://www.sunoathletics.com/|mw|/sports/mbkb|/sports/wbkb|
southern-oregon-university|Southern Oregon University|NAIA|Cascade Collegiate Conference|OR|Standard|https://souraiders.com/|mw|||+
southwestern-college|Southwestern College|NAIA|Kansas Collegiate Athletic Conference|KS|Standard|https://buildersports.com/|mw|||+
southwestern-christian-university|Southwestern Christian University|NAIA|Sooner Athletic Conference|OK|Standard|https://www.scueagles.com/|mw|/sports/mbkb|/sports/wbkb|
spartanburg-methodist-college|Spartanburg Methodist College|NAIA|Appalachian Athletic Conference|SC|Standard|https://www.gosmcpioneers.com/|mw|/sports/mbkb|/sports/wbkb|
spring-arbor-university|Spring Arbor University|NAIA|Crossroads League|MI|Strong|https://saucougars.com/|mw|/sports/mbball|/sports/wbball|+
stephens-college|Stephens College|NAIA|American Midwest Conference|MO|Standard|https://stephensstars.com/|w|||+
sterling-college|Sterling College|NAIA|Kansas Collegiate Athletic Conference|KS|Strong|https://www.scwarriors.com/|mw|/sports/mbkb|/sports/wbkb|
tabor-college|Tabor College|NAIA|Kansas Collegiate Athletic Conference|KS|Standard|https://taborbluejays.com/|mw|||+
taylor-university|Taylor University|NAIA|Crossroads League|IN|Standard|https://www.taylortrojans.com/|mw|/sports/mbkb|/sports/wbkb|
university-of-tennessee-southern|University of Tennessee Southern|NAIA|Southern States Athletic Conference|TN|Standard|https://utsfirehawks.com/|mw|||+
tennessee-wesleyan-university|Tennessee Wesleyan University|NAIA|Appalachian Athletic Conference|TN|Standard|https://twbulldogs.com/|mw|/sports/mbkb|/sports/wbkb|
texas-a-m-university-san-antonio|Texas A&M University–San Antonio|NAIA|Red River Athletic Conference|TX|Strong|https://www.tamusasports.com/|mw|/sports/mbkb|/sports/wbkb|
texas-a-m-university-texarkana|Texas A&M University–Texarkana|NAIA|Red River Athletic Conference|TX|Strong|https://www.tamuteagles.com/|mw|/sports/mbkb|/sports/wbkb|
texas-college|Texas College|NAIA|Red River Athletic Conference|TX|Standard|https://www.tcsteersathletics.com/|mw|/sports/mbkb|/sports/wbkb|
thomas-university|Thomas University|NAIA|Southern States Athletic Conference|GA|Standard|https://tunighthawks.com/|mw|||
truett-mcconnell-university|Truett McConnell University|NAIA|Appalachian Athletic Conference|GA|Standard|https://tmbears.com/|mw|||+
union-commonwealth-university|Union Commonwealth University|NAIA|Appalachian Athletic Conference|KY|Standard|https://www.gounionbulldogs.com/|mw|/sports/mbkb|/sports/wbkb|
valley-city-state-university|Valley City State University|NAIA|Frontier Conference|ND|Standard|https://vcsuvikings.com/|mw|||+
voorhees-university|Voorhees University|NAIA|HBCU Athletic Conference|SC|Standard|https://voorheesathletics.com/|mw|||+
walla-walla-university|Walla Walla University|NAIA|Cascade Collegiate Conference|WA|Standard|https://uwolves.com/|mw|||+
warner-university|Warner University|NAIA|Sun Conference|FL|Standard|https://warnerroyals.com/|mw|||+
warner-pacific-university|Warner Pacific University|NAIA|Cascade Collegiate Conference|OR|Standard|https://wpuknights.com/|mw|||+
washington-adventist-university|Washington Adventist University|NAIA|Continental Athletic Conference|MD|Standard|https://www.wauathletics.com/|mw|/sports/mbkb|/sports/wbkb|
wayland-baptist-university|Wayland Baptist University|NAIA|Sooner Athletic Conference|TX|Standard|https://wbuathletics.com/|mw|||+
webber-international-university|Webber International University|NAIA|Sun Conference|FL|Standard|https://webberathletics.com/|mw|||+
wesleyan-college|Wesleyan College|NAIA|Southern States Athletic Conference|GA|Standard|https://wesleyanathletics.com/|w||/sports/wbball|+
westcliff-university|Westcliff University|NAIA|California Pacific Conference|CA|Standard|https://westcliffathletics.com/|mw|/sports/mbkb|/sports/wbkb|
wiley-university|Wiley University|NAIA|HBCU Athletic Conference|TX|Standard|https://www.wileyathletics.com/|mw|/sports/mbkb|/sports/wbkb|
william-carey-university|William Carey University|NAIA|Southern States Athletic Conference|MS|Standard|https://careyathletics.com/|mw|||+
william-penn-university|William Penn University|NAIA|Heart of America Athletic Conference|IA|Standard|https://www.statesmenathletics.com/|mw|/sports/mbkb|/sports/wbkb|
william-woods-university|William Woods University|NAIA|Heart of America Athletic Conference|MO|Standard|https://wwuowls.com/|mw|||+
williams-baptist-university|Williams Baptist University|NAIA|American Midwest Conference|AR|Standard|https://www.wbueagles.com/|mw|/sports/mbkb|/sports/wbkb|
xavier-university-of-louisiana|Xavier University of Louisiana|NAIA|Southern States Athletic Conference|LA|Standard|https://xulagold.com/|mw|||+
york-university|York University|NAIA|Kansas Collegiate Athletic Conference|NE|Standard|https://yorkpanthers.com/|mw|/sports/mbball|/sports/wbball|+
bishop-state-community-college|Bishop State Community College|JUCO|NJCAA Division I|AL|Open|https://bishopstatewildcats.com/|mw|/sports/mbkb|/sports/wbkb|
arizona-western-college|Arizona Western College|JUCO|NJCAA Division I|AZ|Open|https://www.awcmatadors.com/|m|/sports/mbkb|/sports/wbkb|
central-arizona-college|Central Arizona College|JUCO|NJCAA Division I|AZ|Open|https://vaquerosports.com/|m|/sports/mbkb|/sports/wbkb|
cochise-college|Cochise College|JUCO|NJCAA Division I|AZ|Open|https://athletics.cochise.edu/|mw|/sports/mbkb|/sports/wbkb|
yavapai-college|Yavapai College|JUCO|NJCAA Division I|AZ|Open|https://ycathletics.com/|mw|/sports/mbkb|/sports/wbkb|
northeastern-junior-college|Northeastern Junior College|JUCO|NJCAA Division I|CO|Open|https://www.gonjc.com/|mw|/sports/mbkb|/sports/wbkb|
otero-college|Otero College|JUCO|NJCAA Division I|CO|Open|https://www.oterorattlers.com/|mw|/sports/mbkb|/sports/wbkb|
trinidad-state-college|Trinidad State College|JUCO|NJCAA Division I|CO|Open|https://www.tsctrojans.com/|mw|/sports/mbkb|/sports/wbkb|
chipola-college|Chipola College|JUCO|Panhandle|FL|Open|https://www.chipolaathletics.com/|mw|/sports/mbkb|/sports/wbkb|
daytona-state-college|Daytona State College|JUCO|NJCAA Division I|FL|Open|https://www.dscfalcons.com/|mw|/sports/mbkb|/sports/wbkb|
eastern-florida-state-college|Eastern Florida State College|JUCO|NJCAA Division I|FL|Open|https://www.efsctitans.com/|mw|/sports/mbkb|/sports/wbkb|
gulf-coast-state-college|Gulf Coast State College|JUCO|NJCAA Division I|FL|Open|https://www.gcathletics.com/|mw|/sports/mbkb|/sports/wbkb|
hillsborough-community-college|Hillsborough Community College|JUCO|NJCAA Division I|FL|Open|https://hcflhawks.com/|w|/sports/mbkb|/sports/wbkb|
miami-dade-college|Miami-Dade College|JUCO|NJCAA Division I|FL|Open|https://www.mdcathletics.com/|mw|/sports/mbkb|/sports/wbkb|
northwest-florida-state|Northwest Florida State|JUCO|Panhandle|FL|Open|https://www.nwfraiders.com/|mw|/sports/mbkb|/sports/wbkb|
polk-state-college|Polk State College|JUCO|NJCAA Division I|FL|Open|https://polkeagles.com/|m|||+
st-petersburg-college|St. Petersburg College|JUCO|NJCAA Division I|FL|Open|https://athletics.spcollege.edu/|mw|/sports/mbkb|/sports/wbkb|
georgia-highlands-college|Georgia Highlands College|JUCO|NJCAA Division I|GA|Open|https://ghcchargers.com/|mw|/sports/mbkb|/sports/wbkb|
north-idaho-college|North Idaho College|JUCO|NJCAA Division I|ID|Open|https://www.nicathletics.com/|mw|/sports/mbkb|/sports/wbkb|/information/directory/index
college-of-southern-idaho|College of Southern Idaho|JUCO|Scenic West|ID|Open|https://athletics.csi.edu/|mw|||+
john-a-logan-college|John A. Logan College|JUCO|Great Rivers|IL|Open|https://loganvols.com/|mw|/sports/mbkb|/sports/wbkb|
kaskaskia-college|Kaskaskia College|JUCO|NJCAA Division I|IL|Open|https://www.kaskaskiaathletics.com/|mw|/sports/mbkb|/sports/wbkb|
lake-land-college|Lake Land College|JUCO|NJCAA Division I|IL|Open|https://lakelandcollegeathletics.com/|mw|/sports/mbkb|/sports/wbkb|
lincoln-trail-college|Lincoln Trail College|JUCO|NJCAA Division I|IL|Open|https://www.ltcathletics.com/|mw|/sports/mbkb|/sports/wbkb|
south-suburban-college|South Suburban College|JUCO|NJCAA Division I|IL|Open|https://www.ssc.edu/athletics/|w||/athletics/womens-basketball/|
southeastern-illinois-college|Southeastern Illinois College|JUCO|NJCAA Division I|IL|Open|https://www.sicfalcons.com/|mw|/sports/mbkb|/sports/wbkb|
triton-college|Triton College|JUCO|NJCAA Division I|IL|Open|https://tritonathletics.com/|mw|||+
wabash-valley-college|Wabash Valley College|JUCO|NJCAA Division I|IL|Open|https://wvcwarriorathletics.com/|m|/sports/mbkb|/sports/wbkb|
vincennes|Vincennes|JUCO|NJCAA Region 24|IN|Open|https://govutrailblazers.com/|mw|/sports/mbkb|/sports/wbkb|
indian-hills-cc|Indian Hills CC|JUCO|ICCAC|IA|Open|https://www.indianhillsathletics.com/|mw|/sports/mbkb|/sports/wbkb|
iowa-lakes-community-college|Iowa Lakes Community College|JUCO|NJCAA Division I|IA|Open|https://www.iowalakesathletics.com/|mw|/sports/mbkb|/sports/wbkb|
iowa-western-community-college|Iowa Western Community College|JUCO|NJCAA Division I|IA|Open|https://www.goreivers.com/|mw|/sports/mbkb|/sports/wbkb|
marshalltown-community-college|Marshalltown Community College|JUCO|NJCAA Division I|IA|Open|https://mccathletics.com/|mw|/sports/mbkb|/sports/wbkb|
butler-county-community-college|Butler County Community College|JUCO|NJCAA Division I|KS|Open|https://www.butlergrizzlies.com/|mw|/sports/mbkb|/sports/wbkb|
cloud-county-community-college|Cloud County Community College|JUCO|NJCAA Division I|KS|Open|https://cloudtbirds.com/|mw|/sports/mbball|/sports/wbball|+
dodge-city-community-college|Dodge City Community College|JUCO|NJCAA Division I|KS|Open|https://goconqs.com/|mw|||+
hutchinson-cc|Hutchinson CC|JUCO|KJCCC|KS|Open|https://www.bluedragonsports.com/|mw|/sports/mbkb|/sports/wbkb|
independence-community-college|Independence Community College|JUCO|NJCAA Division I|KS|Open|https://www.indypirates.com/|mw|/sports/mbkb|/sports/wbkb|
northwest-kansas-technical-college|Northwest Kansas Technical College|JUCO|NJCAA Division I|KS|Open|https://techtigers.com/|mw|/sports/mbkb|/sports/wbkb|
baton-rouge-community-college|Baton Rouge Community College|JUCO|NJCAA Division I|LA|Open|https://brccathletics.com/|mw|/sports/mbkb|/sports/wbkb|
delgado-community-college|Delgado Community College|JUCO|NJCAA Division I|LA|Open|https://delgadoathletics.com/|mw|/sports/mbball||+
louisiana-state-university-at-eunice|Louisiana State University at Eunice|JUCO|NJCAA Division I|LA|Open|https://athletics.lsue.edu/|mw|||+
allegany-college-of-maryland|Allegany College of Maryland|JUCO|NJCAA Division I|MD|Open|https://acmtrojans.com/|mw|||+
chesapeake-college|Chesapeake College|JUCO|NJCAA Division I|MD|Open|https://www.letsgoskipjacks.com/|mw|/sports/mbkb|/sports/wbkb|
frederick-community-college|Frederick Community College|JUCO|NJCAA Division I|MD|Open|https://www.fccathletics.com/|w|/sports/mbkb|/sports/wbkb|
harford-community-college|Harford Community College|JUCO|NJCAA Division I|MD|Open|https://harfordathletics.com/|mw|||/staff.aspx
coahoma-community-college|Coahoma Community College|JUCO|NJCAA Division I|MS|Open|https://coahomasports.com/|mw|||+
copiah-lincoln-community-college|Copiah-Lincoln Community College|JUCO|NJCAA Division I|MS|Open|https://colinathletics.com/|mw|/sports/mbkb|/sports/wbkb|
hinds-community-college|Hinds Community College|JUCO|NJCAA Division I|MS|Open|https://sports.hindscc.edu/|mw|||+
itawamba-community-college|Itawamba Community College|JUCO|NJCAA Division I|MS|Open|https://letsgoicc.com/|mw|/sports/mbkb|/sports/wbkb|
jones-county-junior-college|Jones County Junior College|JUCO|NJCAA Division I|MS|Open|https://jcbobcats.com/|mw|/sports/mbball|/sports/wbball|+
meridian-community-college|Meridian Community College|JUCO|NJCAA Division I|MS|Open|https://mcceagles.com/|mw|/sports/mbkb|/sports/wbkb|
pearl-river-community-college|Pearl River Community College|JUCO|NJCAA Division I|MS|Open|https://prccathletics.com/|m|/sports/mbkb|/sports/wbkb|
southwest-mississippi-community-college|Southwest Mississippi Community College|JUCO|NJCAA Division I|MS|Open|https://southwestbearathletics.com/|mw|||+
mineral-area-college|Mineral Area College|JUCO|NJCAA Division I|MO|Open|https://athletic.mineralarea.edu/|mw|/sports/mbkb|/sports/wbkb|
missouri-state-university-west-plains|Missouri State University-West Plains|JUCO|NJCAA Division I|MO|Open|https://www.msuwpgrizzlies.com/|m|/sports/mbkb|/sports/wbkb|
miles-community-college|Miles Community College|JUCO|NJCAA Division I|MT|Open|https://www.mccpioneers.com/|mw|/sports/mbkb|/sports/wbkb|
college-of-southern-nevada|College of Southern Nevada|JUCO|NJCAA Division I|NV|Open|https://csncoyotes.com/|mw|||+
new-mexico-junior-college|New Mexico Junior College|JUCO|NJCAA Division I|NM|Open|https://nmjcthunderbirds.com/|mw|/sports/mbkb|/sports/wbkb|
brunswick-community-college|Brunswick Community College|JUCO|NJCAA Division I|NC|Open|https://gobccsports.com/|mw|/sports/mbkb|/sports/wbkb|
cape-fear-community-college|Cape Fear Community College|JUCO|NJCAA Division I|NC|Open|https://www.goseadevils.com/|mw|/sports/mbkb|/sports/wbkb|
louisburg-college|Louisburg College|JUCO|NJCAA Division I|NC|Open|https://www.lchurricanes.com/|mw|/sports/mbkb|/sports/wbkb|
wake-technical-community-college|Wake Technical Community College|JUCO|NJCAA Division I|NC|Open|https://waketechsports.com/|mw|/sports/mbkb|/sports/wbkb|
lake-region-state-college|Lake Region State College|JUCO|NJCAA Division I|ND|Open|https://lrscroyals.com/|mw|/sports/mbkb|/sports/wbkb|
north-dakota-state-college-of-science|North Dakota State College of Science|JUCO|NJCAA Division I|ND|Open|https://www.ndscswildcats.com/|mw|/sports/mbkb|/sports/wbkb|
williston-state-college|Williston State College|JUCO|NJCAA Division I|ND|Open|https://www.wsctetons.com/|mw|/sports/mbkb|/sports/wbkb|
connors-state-college|Connors State College|JUCO|NJCAA Division I|OK|Open|https://connorsathletics.com/|mw|/sports/mbkb|/sports/wbkb|
murray-state-college|Murray State College|JUCO|NJCAA Division I|OK|Open|https://mscaggies.com/|mw|||+
northeastern-oklahoma-a-m-college|Northeastern Oklahoma A&M College|JUCO|NJCAA Division I|OK|Open|https://neoathletics.com/|mw|/sports/mbkb|/sports/wbkb|
northern-oklahoma-college-enid|Northern Oklahoma College Enid|JUCO|NJCAA Division I|OK|Open|https://www.nocathletics.com/|mw|/sports/mbkb|/sports/wbkb|
redlands-community-college|Redlands Community College|JUCO|NJCAA Division I|OK|Open|https://www.redlandscc.edu/|mw|/athletics/mens-basketball.php|/athletics/womens-basketball.php|
western-oklahoma-state-college|Western Oklahoma State College|JUCO|NJCAA Division I|OK|Open|https://pioneers.wosc.edu/|mw|/sports/mbkb|/sports/wbkb|
lackawanna-college|Lackawanna College|JUCO|NJCAA Division I|PA|Open|https://lackawannafalcons.com/|mw|||/staff.aspx
clinton-junior-college|Clinton Junior College|JUCO|NJCAA Division I|SC|Open|https://www.clintongoldenbears.com/|mw|/sports/mbkb|/sports/wbkb|
denmark-technical-college|Denmark Technical College|JUCO|NJCAA Division I|SC|Open|https://www.denmarktech.edu/athletics/|mw|/denmark-technical-college-mens-basketball/|/denmark-technical-college-womens-basketball/|/faculty-staff-directory/
columbia-state-community-college|Columbia State Community College|JUCO|NJCAA Division I|TN|Open|https://columbiastatecc.prestosports.com/|mw|/sports/mbkb|/sports/wbkb|
jackson-state-community-college|Jackson State Community College|JUCO|NJCAA Division I|TN|Open|https://jsccgreenjays.com/|mw|/sports/mbkb|/sports/wbkb|
motlow-state-community-college|Motlow State Community College|JUCO|NJCAA Division I|TN|Open|https://motlowsports.com/|mw|/sports/mbkb|/sports/wbkb|
walters-state-community-college|Walters State Community College|JUCO|NJCAA Division I|TN|Open|https://www.wsccathletics.com/|mw|/sports/mbkb|/sports/wbkb|
angelina-college|Angelina College|JUCO|NJCAA Division I|TX|Open|https://angelinaathletics.com/|mw|/sports/mbkb|/sports/wbkb|
blinn-college|Blinn College|JUCO|NJCAA Division I|TX|Open|https://buccaneersports.com/|mw|||+
cisco-college|Cisco College|JUCO|NJCAA Division I|TX|Open|https://wranglersports.net/|w|/sports/mbkb|/sports/wbkb|
coastal-bend-college|Coastal Bend College|JUCO|NJCAA Division I|TX|Open|https://www.cbcathletics.com/|mw|/sports/mbkb|/sports/wbkb|
collin-college|Collin College|JUCO|NJCAA Division I|TX|Open|https://athletics.collin.edu/|mw|/sports/mbkb|/sports/wbkb|
hill-college|Hill College|JUCO|NJCAA Division I|TX|Open|https://www.hillcollegeathletics.com/|mw|/sports/mbkb|/sports/wbkb|
kilgore-college|Kilgore College|JUCO|NJCAA Division I|TX|Open|https://kcrangernation.com/|mw|/sports/mbkb|/sports/wbkb|
mclennan-community-college|McLennan Community College|JUCO|NJCAA Division I|TX|Open|https://www.mclennanathletics.com/|mw|/sports/mbkb|/sports/wbkb|
midland-college|Midland College|JUCO|NJCAA Division I|TX|Open|https://www.gochaps.com/|mw|/sports/mbkb|/sports/wbkb|
navarro-college|Navarro College|JUCO|NJCAA Division I|TX|Open|https://navarrobulldogs.com/|m|/sports/mbball||+
odessa-college|Odessa College|JUCO|NJCAA Division I|TX|Open|https://www.wranglersports.com/|mw|/sports/mbkb|/sports/wbkb|
paris-junior-college|Paris Junior College|JUCO|NJCAA Division I|TX|Open|https://pjcathletics.com/|mw|/sports/mbkb|/sports/wbkb|
ranger-college|Ranger College|JUCO|NTJCAC|TX|Open|https://www.rangersports.net/|mw|/sports/mbkb|/sports/wbkb|
south-plains-college|South Plains College|JUCO|WJCAC|TX|Open|https://www.spctexans.com/|mw|/sports/mbkb|/sports/wbkb|
southwestern-christian-college|Southwestern Christian College|JUCO|NJCAA Division I|TX|Open|https://www.swccramathletics.com/|mw|/sports/mbkb|/sports/wbkb|
western-texas-college|Western Texas College|JUCO|NJCAA Division I|TX|Open|https://wtcathletics.com/|mw|/sports/mbkb|/sports/wbkb|
salt-lake-cc|Salt Lake CC|JUCO|Scenic West|UT|Open|https://slccbruins.com/|mw|||+
snow-college|Snow College|JUCO|Scenic West|UT|Open|https://snowbadgers.com/|mw|||/staff-directory?path=general
utah-state-university-eastern|Utah State University Eastern|JUCO|NJCAA Division I|UT|Open|https://usueasternathletics.com/|mw|||+
big-bend-community-college|Big Bend Community College|JUCO|NJCAA Division I|WA|Open|https://www.bbccvikings.com/|mw|/sports/mbkb|/sports/wbkb|
central-wyoming-college|Central Wyoming College|JUCO|NJCAA Division I|WY|Open|https://www.rustlerathletics.com/|mw|/sports/mbkb|/sports/wbkb|
gillette-college|Gillette College|JUCO|NJCAA Division I|WY|Open|https://gillette.prestosports.com/|mw|/sports/mbkb|/sports/wbkb|
laramie-county-community-college|Laramie County Community College|JUCO|NJCAA Division I|WY|Open|https://golccc.com/|mw|/sports/mbkb|/sports/wbkb|
north-arkansas-college|North Arkansas College|JUCO|NJCAA Division II|AR|Open|https://www.northark.edu/|mw|/athletics/mens-basketball/|/athletics/womens-basketball/|
phillips-community-college-of-the-university-of-arkansas|Phillips Community College of the University of Arkansas|JUCO|NJCAA Division II|AR|Open|https://www.pccua.edu/athletics/|mw|/mbb/|/wbb/|
florida-gateway-college|Florida Gateway College|JUCO|NJCAA Division II|FL|Open|https://fgcwolves.com/|m|/sports/mbkb|/sports/wbkb|
black-hawk-college-moline|Black Hawk College-Moline|JUCO|NJCAA Division II|IL|Open|https://www.bhc.edu/athletics/|w||/athletics/womens-basketball/|/about-us/faculty-and-staff-directory/
college-of-lake-county|College of Lake County|JUCO|NJCAA Division II|IL|Open|https://clclancers.com/|mw|||+
danville-area-community-college|Danville Area Community College|JUCO|NJCAA Division II|IL|Open|https://danvillejaguars.com/|mw|||/staff-directory?path=general
lewis-clark-community-college|Lewis & Clark Community College|JUCO|NJCAA Division II|IL|Open|https://www.trailblazers.lc.edu/|mw|/sports/mbkb|/sports/wbkb|
moraine-valley-community-college|Moraine Valley Community College|JUCO|NJCAA Division II|IL|Open|https://mvcyclones.com/|w|/sports/mbkb|/sports/wbkb|
morton-college|Morton College|JUCO|NJCAA Division II|IL|Open|https://gomcpanthers.com/|mw|||+
prairie-state-college|Prairie State College|JUCO|NJCAA Division II|IL|Open|https://prairiestateathletics.com/|mw|||+
rend-lake-college|Rend Lake College|JUCO|NJCAA Division II|IL|Open|https://www.rendlakewarriors.com/|mw|/sports/mbkb|/sports/wbkb|
spoon-river-college|Spoon River College|JUCO|NJCAA Division II|IL|Open|https://www.src.edu/snapper-athletics|mw|/snapper-athletics/mens-basketball|/snapper-athletics/womens-basketball|
des-moines-area-community-college|Des Moines Area Community College|JUCO|NJCAA Division II|IA|Open|https://www.dmaccbears.com/|mw|/sports/mbkb|/sports/wbkb|
kirkwood-community-college|Kirkwood Community College|JUCO|NJCAA Division II|IA|Open|https://www.kirkwoodeagles.com/|mw|/sports/mbkb|/sports/wbkb|
north-iowa-area-community-college|North Iowa Area Community College|JUCO|NJCAA Division II|IA|Open|https://www.niacctrojans.com/|mw|/sports/mbkb|/sports/wbkb|
western-iowa-tech-community-college|Western Iowa Tech Community College|JUCO|NJCAA Division II|IA|Open|https://witcomets.com/|m|/sports/mbkb|/sports/wbkb|
highland-community-college|Highland Community College|JUCO|NJCAA Division II|KS|Open|https://scottieathletics.com/|mw|||+
fort-scott-community-college|Fort Scott Community College|JUCO|NJCAA Division II|KS|Open|https://www.fsgreyhounds.com/|mw|/sports/mbkb|/sports/wbkb|
college-of-southern-maryland|College of Southern Maryland|JUCO|NJCAA Division II|MD|Open|https://athletics.csmd.edu/|mw|/sports/mbkb|/sports/wbkb|
howard-community-college|Howard Community College|JUCO|NJCAA Division II|MD|Open|https://howardccdragons.com/|mw|||+
bay-de-noc-community-college|Bay de Noc Community College|JUCO|NJCAA Division II|MI|Open|https://www.baynorse.com/|mw|/sports/mbkb|/sports/wbkb|
glen-oaks-community-college|Glen Oaks Community College|JUCO|NJCAA Division II|MI|Open|https://glenoaksathletics.com/|mw|/sports/mbkb|/sports/wbkb|
gogebic-community-college|Gogebic Community College|JUCO|NJCAA Division II|MI|Open|https://gogebicsamsons.com/|mw|/sports/mbkb|/sports/wbkb|
kirtland-community-college|Kirtland Community College|JUCO|NJCAA Division II|MI|Open|https://kirtlandfirebirds.com/|mw|/sports/mbkb|/sports/wbkb|
lake-michigan-college|Lake Michigan College|JUCO|NJCAA Division II|MI|Open|https://redhawks.lakemichigancollege.edu/|mw|/sports/mbkb|/sports/wbkb|
macomb-community-college|Macomb Community College|JUCO|NJCAA Division II|MI|Open|https://macombmonarchs.com/|mw|||+
mott-community-college|Mott Community College|JUCO|NJCAA Division II|MI|Open|https://mottbears.com/|m|/sports/mbkb|/sports/wbkb|
muskegon-community-college|Muskegon Community College|JUCO|NJCAA Division II|MI|Open|https://muskegonjayhawks.com/|mw|/sports/mbkb|/sports/wbkb|
north-central-michigan-college|North Central Michigan College|JUCO|NJCAA Division II|MI|Open|https://www.ncmctimberwolves.com/|mw|/sports/mbkb|/sports/wbkb|
oakland-community-college|Oakland Community College|JUCO|NJCAA Division II|MI|Open|https://oaklandccathletics.com/|mw|/sports/mbkb|/sports/wbkb|
st-clair-county-community-college|St. Clair County Community College|JUCO|NJCAA Division II|MI|Open|https://sc4skippers.com/|mw|/sports/mbkb|/sports/wbkb|
dakota-county-technical-college|Dakota County Technical College|JUCO|NJCAA Division II|MN|Open|https://www.goblueknights.com/|m|/sports/mbkb|/sports/wbkb|
metropolitan-community-college-longview|Metropolitan Community College-Longview|JUCO|NJCAA Division II|MO|Open|https://mcckcathletics.com/|mw|/sports/mbkb|/sports/wbkb|
genesee-community-college|Genesee Community College|JUCO|NJCAA Division II|NY|Open|https://www.geneseeathletics.com/|w|/sports/mbkb|/sports/wbkb|
hudson-valley-community-college|Hudson Valley Community College|JUCO|NJCAA Division II|NY|Open|https://www.hvccathletics.com/|w|/sports/mbkb|/sports/wbkb|
suny-niagara|SUNY Niagara|JUCO|NJCAA Division II|NY|Open|https://ncccathletics.com/|m|/sports/mbkb|/sports/wbkb|
dakota-college-at-bottineau|Dakota College at Bottineau|JUCO|NJCAA Division II|ND|Open|https://www.dcbjacks.com/|mw|/sports/mbkb|/sports/wbkb|
clark-state-community-college|Clark State Community College|JUCO|NJCAA Division II|OH|Open|https://clarkstateeagles.com/|mw|/sports/mbkb|/sports/wbkb|
cuyahoga-community-college|Cuyahoga Community College|JUCO|NJCAA Division II|OH|Open|https://athletics.tri-c.edu/|mw|/sports/mbkb|/sports/wbkb|
edison-community-college|Edison Community College|JUCO|NJCAA Division II|OH|Open|https://athletics.edisonohio.edu/|mw|/sports/mbkb|/sports/wbkb|
lakeland-community-college|Lakeland Community College|JUCO|NJCAA Division II|OH|Open|https://athletics.lakelandcc.edu/|mw|/sports/mbkb|/sports/wbkb|
patrick-henry-community-college|Patrick & Henry Community College|JUCO|NJCAA Division II|VA|Open|https://phccsports.com/|mw|/sports/mbkb|/sports/wbkb|
oxford-college-of-emory-university|Oxford College of Emory University|JUCO|NJCAA Division III|GA|Open|https://oxfordcollegeathletics.com/|mw|/sports/mbkb|/sports/wbkb|
joliet-junior-college|Joliet Junior College|JUCO|NJCAA Division III|IL|Open|https://jjcwolves.com/|mw|||+
rock-valley-college|Rock Valley College|JUCO|NJCAA Division III|IL|Open|https://rvcsports.com/|mw|||+
anne-arundel-community-college|Anne Arundel Community College|JUCO|NJCAA Division III|MD|Open|https://aaccathletics.com/|mw|/sports/mbkb|/sports/wbkb|
bunker-hill-community-college|Bunker Hill Community College|JUCO|NJCAA Division III|MA|Open|https://www.bhcc.edu/athletics/|mw|/athletics/mensbasketball/|/athletics/womensbasketball/|/athletics/athleticsstaffdirectory/
northern-essex-community-college|Northern Essex Community College|JUCO|NJCAA Division III|MA|Open|https://www.neccknights.com/|m|/sports/mbkb|/sports/wbkb|
quincy-college|Quincy College|JUCO|NJCAA Division III|MA|Open|https://quincycollege.edu/athletics/|mw|/mensbasketball/||
quinsigamond-community-college|Quinsigamond Community College|JUCO|NJCAA Division III|MA|Open|https://www.qcc.edu/student-experience/athletics|m|/student-experience/athletics/mens-basketball||
springfield-technical-community-college|Springfield Technical Community College|JUCO|NJCAA Division III|MA|Open|https://www.stcc.edu/campus-life/athletics/|mw|/campus-life/athletics/mens-basketball/|/campus-life/athletics/womens-basketball/|
mesabi-range-college|Mesabi Range College|JUCO|NJCAA Division III|MN|Open|https://www.mesabirangeathletics.com/|mw|/sports/mbkb|/sports/wbkb|
minnesota-state-community-technical-college|Minnesota State Community & Technical College|JUCO|NJCAA Division III|MN|Open|https://athletics.minnesota.edu/|mw|/sports/mbkb|/sports/wbkb|
northland-community-technical-college|Northland Community & Technical College|JUCO|NJCAA Division III|MN|Open|https://northlandpioneers.com/|mw|||+
bergen-community-college|Bergen Community College|JUCO|NJCAA Division III|NJ|Open|https://www.bergenccbulldogs.com/|mw|/sports/mbkb|/sports/wbkb|
brookdale-community-college|Brookdale Community College|JUCO|NJCAA Division III|NJ|Open|https://brookdaleathletics.com/|mw|/sports/mbkb|/sports/wbkb|
middlesex-county-college|Middlesex County College|JUCO|NJCAA Division III|NJ|Open|https://mccbluecolts.com/|mw|/sports/mbkb|/sports/wbkb|
union-college-nj|Union College (NJ)|JUCO|NJCAA Division III|NJ|Open|https://www.unionowls.com/|mw|/sports/mbkb|/sports/wbkb|
adirondack-community-college|Adirondack Community College|JUCO|NJCAA Division III|NY|Open|https://www.sunyadktimberwolves.com/|mw|/sports/mbkb|/sports/wbkb|
borough-of-manhattan-community-college|Borough of Manhattan Community College|JUCO|NJCAA Division III|NY|Open|https://bmccathletics.com/|mw|||+
broome-community-college|Broome Community College|JUCO|NJCAA Division III|NY|Open|https://broomehornets.com/|mw|/sports/mbkb|/sports/wbkb|
hostos-community-college|Hostos Community College|JUCO|NJCAA Division III|NY|Open|https://hostosathletics.com/|mw||/sports/wbball|+
mohawk-valley-community-college|Mohawk Valley Community College|JUCO|NJCAA Division III|NY|Open|https://www.gomvhawks.com/|mw|/sports/mbkb|/sports/wbkb|
nassau-community-college|Nassau Community College|JUCO|NJCAA Division III|NY|Open|https://nassaulions.com/|mw|||+
north-country-community-college|North Country Community College|JUCO|NJCAA Division III|NY|Open|https://nccc.prestosports.com/|mw|/sports/mbkb|/sports/wbkb|
onondaga-community-college|Onondaga Community College|JUCO|NJCAA Division III|NY|Open|https://onondagalazers.com/|mw|||+
queensborough-community-college|Queensborough Community College|JUCO|NJCAA Division III|NY|Open|https://qcctigers.com/|mw|||+
suffolk-county-community-college|Suffolk County Community College|JUCO|NJCAA Division III|NY|Open|https://www.sunysuffolkathletics.com/|mw|/sports/mbkb|/sports/wbkb|
davidson-county-community-college|Davidson County Community College|JUCO|NJCAA Division III|NC|Open|https://www.davidsondavie.edu/student-life/storm-athletics/|m|/student-life/storm-athletics/mens-basketball/||/faculty-staff-directory/
owens-community-college|Owens Community College|JUCO|NJCAA Division III|OH|Open|https://www.owensexpress.com/|mw|/sports/mbkb|/sports/wbkb|
terra-state-community-college|Terra State Community College|JUCO|NJCAA Division III|OH|Open|https://terrastatetitans.com/|mw|/sports/mbkb|/sports/wbkb|
northampton-community-college|Northampton Community College|JUCO|NJCAA Division III|PA|Open|https://www.nccspartans.com/|mw|||+
centralia-college|Centralia College|JUCO|NWAC|WA|Open|https://centraliablazers.com/|mw|/sports/mbkb|/sports/wbkb|
clackamas-community-college|Clackamas Community College|JUCO|NWAC|OR|Open|https://www.clackamascougars.com/|mw|/sports/mbkb|/sports/wbkb|
columbia-basin-college|Columbia Basin College|JUCO|NWAC|WA|Open|https://cbchawks.com/|mw|||/staff-directory?path=general
grays-harbor-college|Grays Harbor College|JUCO|NWAC|WA|Open|https://ghcathletics.com/|mw|||+
highline-college|Highline College|JUCO|NWAC|WA|Open|https://highlineathletics.com/|mw|||+
lower-columbia-college|Lower Columbia College|JUCO|NWAC|WA|Open|https://lccreddevils.com/|mw|||+
portland-community-college|Portland Community College|JUCO|NWAC|OR|Open|https://panthers.pcc.edu/|mw|||+
south-puget-sound-community-college|South Puget Sound Community College|JUCO|NWAC|WA|Open|https://spsccathletics.com/|w|/sports/mbkb|/sports/wbkb|
southwestern-oregon-community-college|Southwestern Oregon Community College|JUCO|NWAC|OR|Open|https://swoccathletics.com/|mw|||+
umpqua-community-college|Umpqua Community College|JUCO|NWAC|OR|Open|https://www.uccriverhawks.com/|mw|/sports/mbkb|/sports/wbkb|
wenatchee-valley-college|Wenatchee Valley College|JUCO|NWAC|WA|Open|https://gowvc.com/|mw|||+
allan-hancock-college|Allan Hancock College|JUCO|Western State Conference|CA|Open|https://ahcbulldogs.com/|mw|/sports/mbkb|/sports/wbkb|
barstow-community-college|Barstow Community College|JUCO|Western State Conference|CA|Open|https://www.barstowvikings.com/|mw|/sports/mbkb|/sports/wbkb|
santa-monica-college|Santa Monica College|JUCO|Western State Conference|CA|Open|https://www.smccorsairs.com/|mw|/sports/mbkb|/sports/wbkb|
golden-west-college|Golden West College|JUCO|Orange Empire Conference|CA|Open|https://www.gwcathletics.com/|mw|/sports/mbkb|/sports/wbkb|
orange-coast-college|Orange Coast College|JUCO|Orange Empire Conference|CA|Open|https://www.occpirateathletics.com/|m|/sports/mbkb|/sports/wbkb|
saddleback-college|Saddleback College|JUCO|Orange Empire Conference|CA|Open|https://saddlebackbobcats.com/|mw|/sports/mbkb|/sports/wbkb|
santa-ana-college|Santa Ana College|JUCO|Orange Empire Conference|CA|Open|https://sacdons.com/|mw|/sports/mbkb|/sports/wbkb|
santiago-canyon-college|Santiago Canyon College|JUCO|Orange Empire Conference|CA|Open|https://scchawks.com/|m|/sports/mbkb|/sports/wbkb|
college-of-the-desert|College of the Desert|JUCO|Pacific Coast Athletic Conference|CA|Open|https://www.codathletics.com/|mw|/sports/mbkb|/sports/wbkb|
cuyamaca-college|Cuyamaca College|JUCO|Pacific Coast Athletic Conference|CA|Open|https://cuyamacacoyotes.com/|m|/sports/mbkb|/sports/wbkb|
grossmont-college|Grossmont College|JUCO|Pacific Coast Athletic Conference|CA|Open|https://www.grossmontgriffins.com/|w|/sports/mbkb|/sports/wbkb|
miracosta-college|MiraCosta College|JUCO|Pacific Coast Athletic Conference|CA|Open|https://mccspartans.com/|w|/sports/mbkb|/sports/wbkb|
mt-san-jacinto-college|Mt. San Jacinto College|JUCO|Pacific Coast Athletic Conference|CA|Open|https://msjcathletics.com/|mw|/sports/mbkb|/sports/wbkb|
san-bernardino-valley-college|San Bernardino Valley College|JUCO|Pacific Coast Athletic Conference|CA|Open|https://sbvc.prestosports.com/|mw|/sports/mbkb|/sports/wbkb|
san-diego-mesa-college|San Diego Mesa College|JUCO|Pacific Coast Athletic Conference|CA|Open|https://www.gosdmesa.com/|mw|/sports/mbkb|/sports/wbkb|
chaffey-college|Chaffey College|JUCO|South Coast Conference|CA|Open|https://chaffeypanthers.com/|mw|/sports/mbkb|/sports/wbkb|
el-camino-college|El Camino College|JUCO|South Coast Conference|CA|Open|https://www.eccwarriors.com/|mw|/sports/mbkb|/sports/wbkb|
long-beach-city-college|Long Beach City College|JUCO|South Coast Conference|CA|Open|https://www.lbccvikings.com/|mw|/sports/mbkb|/sports/wbkb|
mt-san-antonio-college|Mt. San Antonio College|JUCO|South Coast Conference|CA|Open|https://www.mtsacathletics.com/|w|/sports/mbkb|/sports/wbkb|
foothill-college|Foothill College|JUCO|Coast Conference|CA|Open|https://foothillowls.com/|mw|/sports/mbkb|/sports/wbkb|
gavilan-college|Gavilan College|JUCO|Coast Conference|CA|Open|https://www.gavilanrams.com/|w|/sports/mbkb|/sports/wbkb|
mission-college|Mission College|JUCO|Coast Conference|CA|Open|https://athletics.missioncollege.edu/|w|/sports/mbkb|/sports/wbkb|
city-college-of-san-francisco|City College of San Francisco|JUCO|Coast|CA|Open|https://ccsfathletics.com/|mw|/sports/mbkb|/sports/wbkb|
san-jose-city-college|San Jose City College|JUCO|Coast Conference|CA|Open|https://sjccjaguars.com/|m|/sports/mbkb|/sports/wbkb|
college-of-san-mateo|College of San Mateo|JUCO|Coast Conference|CA|Open|https://csmbulldogs.com/|w|/sports/mbkb|/sports/wbkb|
skyline-college|Skyline College|JUCO|Coast Conference|CA|Open|https://www.skylinecollegeathletics.com/|mw|/sports/mbkb|/sports/wbkb|
west-valley-college|West Valley College|JUCO|Coast Conference|CA|Open|https://westvalley.prestosports.com/|m|/sports/mbkb|/sports/wbkb|
laney-college|Laney College|JUCO|Bay Valley Conference|CA|Open|https://laney.edu/athletics|w||/athletics/womens-basketball|+
college-of-marin|College of Marin|JUCO|Bay Valley Conference|CA|Open|https://athletics.marin.edu/|mw|/sports/mbkb|/sports/wbkb|
merritt-college|Merritt College|JUCO|Bay Valley Conference|CA|Open|https://merritt.edu/athletics|mw|/athletics/mens-basketball|/athletics/womens-basketball|/merritt-directory
yuba-college|Yuba College|JUCO|Bay Valley Conference|CA|Open|https://yc.yccd.edu/athletics/|mw|/athletics/sports/mens-basketball|/athletics/sports/womens-basketball|
diablo-valley-college|Diablo Valley College|JUCO|Big 8 Conference|CA|Open|https://dvcvikings.com/|mw|/sports/mbkb|/sports/wbkb|
folsom-lake-college|Folsom Lake College|JUCO|Big 8 Conference|CA|Open|https://flcfalcons.com/|mw|/sports/mbkb|/sports/wbkb|
modesto-junior-college|Modesto Junior College|JUCO|Big 8 Conference|CA|Open|https://athletics.mjc.edu/|mw|/sports/mbkb|/sports/wbkb|
sacramento-city-college|Sacramento City College|JUCO|Big 8 Conference|CA|Open|https://www.sccpanthers.com/|mw|/sports/mbkb|/sports/wbkb|
`;

const at = (site: string, page: string) => (page ? new URL(page, site).href : null);

/** One row per team, so a school with both appears once for men and once for women. */
export const PROGRAMS = LIST.trim().split("\n").flatMap((line) => {
  const [id, name, division, conference, state, tier, site, teams, men, women, staff] = line.split("|");
  const school = { name, division: division as Division, conference, state, region: regionOf(state)!, tier: tier as Tier, athletics_url: site, staff_url: at(site, staff === "+" ? "/staff-directory" : staff) };
  return [
    ...(teams.includes("m") ? [{ ...school, id, squad: "men" as const, team_url: at(site, men || "/sports/mens-basketball") }] : []),
    ...(teams.includes("w") ? [{ ...school, id: `${id}-women`, squad: "women" as const, team_url: at(site, women || "/sports/womens-basketball") }] : []),
  ];
});
