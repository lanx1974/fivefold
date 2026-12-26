// v109: questions about yourself, for the family quiz. Everyone answers them in this order: the first 20 to start,
// then 2 a day. The quiz asks one once everyone in a circle has answered it. Add new ones at the END only: the
// database stores each answer by its place in this list.
const QUIZ = `What's your favourite food?
What's your favourite colour?
What's your favourite animal?
What's your favourite film?
What's your favourite TV show?
What's your favourite song right now?
What's your favourite book?
What's your favourite sport to watch?
What's your favourite fruit?
What's your favourite vegetable?
What's your favourite dessert?
What's your favourite drink?
What's your favourite season?
What's your favourite day of the week?
What's your favourite holiday destination?
What's your favourite board game?
What's your favourite sweet or chocolate bar?
What's your favourite crisp flavour?
What's your favourite pizza topping?
What's your favourite ice cream flavour?
What's your dream job?
Which country would you most like to visit?
What's your biggest fear?
What's your hidden talent?
What's your go-to karaoke song?
What's your favourite smell?
What's your favourite breakfast?
What's your favourite takeaway?
Which famous person would you most like to meet?
What's your favourite word?
What's your favourite number?
What's your favourite flower?
What's your favourite cake?
What's your favourite biscuit?
What's your favourite type of music?
What's your favourite school subject, past or present?
What's your least favourite food?
What's your least favourite chore?
What's your favourite chore?
What was your first pet's name, or the pet name you'd choose?
What would you name a pet goldfish?
What's your favourite cartoon?
What's your favourite superhero?
What's your favourite fictional character?
What's your favourite app?
What's your favourite video game or phone game?
What's your favourite emoji?
What's your favourite way to relax?
What's your favourite hobby?
What's your favourite place in the house?
What's your favourite place in the world?
What's your favourite thing to cook?
What's your favourite sandwich?
What's your favourite soup?
What's your favourite cheese?
What's your favourite pasta shape?
What's your favourite way to eat potatoes?
What's your favourite bread?
What's your favourite cereal?
What's your favourite hot drink?
What's your favourite cold drink?
What's your favourite sauce or condiment?
What's your favourite type of weather?
What's your favourite time of day?
What's your favourite month?
What's your favourite holiday or festival?
What's your favourite toy, now or as a child?
What's your favourite thing to do at the beach?
What's your favourite zoo animal?
What's your favourite farm animal?
What's your favourite bird?
What's your favourite sea creature?
What's your favourite insect, if any?
What's your favourite dinosaur?
What's your favourite tree?
What's your favourite gemstone or crystal?
What's your favourite planet?
What's your favourite car?
What's your favourite type of shoe?
What's your favourite item of clothing?
What's your favourite band or singer?
What's your favourite instrument?
What's your favourite dance?
What's your favourite magazine, website or YouTube channel?
What's your favourite podcast or radio station?
What's your favourite comedian?
What's your favourite actor or actress?
What's your favourite quote or saying?
What's your favourite nursery rhyme or children's song?
What's your favourite fairy tale?
What's your favourite Christmas or festive film?
What's your favourite scary film?
What's your favourite animated film?
What's your favourite musical?
What's your favourite game show?
What's your favourite sport to play?
What's your favourite football team, or team you'd support?
What's your favourite Olympic event?
What's your favourite card game?
What's your favourite outdoor game?
What's your favourite puzzle in this app?
What's your favourite restaurant?
What's your favourite café order?
What's your favourite supermarket?
What's your favourite shop?
What's your favourite city?
What's your favourite UK place to visit?
What's your favourite memory from a holiday?
What's your favourite way to travel?
What's your favourite theme park ride?
What's your favourite thing about yourself?
What's one word that describes you?
What's your favourite thing about our family?
What's your earliest memory?
What did you want to be when you were little?
What's your middle name, or the one you'd choose?
What's your favourite nickname you've had?
What's your star sign?
What time do you usually wake up at the weekend?
What time do you like to go to bed?
What's the first thing you do in the morning?
What's the last thing you do before sleep?
How do you take your tea or coffee?
How many cups of tea or coffee do you have in a day?
How do you like your eggs?
How do you like your steak, or your toast?
Which hand do you write with?
What's your shoe size?
Can you whistle, click your fingers, or neither?
Can you roll your tongue?
Can you swim?
Can you ride a bike?
Can you juggle?
What musical instrument can you play, if any?
What languages can you say hello in?
What's the furthest place you've ever been?
How many countries have you visited?
What's the oldest thing you own?
What's the most expensive thing you've ever bought?
What's the best bargain you've ever found?
What's in your pockets or bag right now?
What's on your phone's lock screen?
What was the last film you watched?
What was the last book you read?
What was the last song you listened to?
What was the last thing you bought?
What was the last meal you cooked?
What's your most-used app?
What's your phone's ringtone or alarm sound?
What's your favourite thing in your bedroom?
What would you save first in a fire, after people and pets?
What's your secret snack?
What food could you eat every day?
What food would you never try?
What's the spiciest thing you've eaten?
Do you prefer cats or dogs?
Do you prefer sweet or savoury?
Do you prefer the beach or the countryside?
Do you prefer summer or winter?
Do you prefer books or films?
Do you prefer showers or baths?
Do you prefer early nights or late nights?
Do you prefer tea or coffee?
Do you prefer chocolate or crisps?
Do you prefer staying in or going out?
Do you prefer texting or calling?
Do you prefer sunrise or sunset?
Do you prefer mountains or sea?
Do you prefer pancakes or waffles?
Do you prefer ketchup or mayonnaise?
Do you prefer chips or mash?
Do you prefer apples or bananas?
Do you prefer rain or snow?
Do you prefer reading or listening to audiobooks?
Do you prefer board games or video games?
What's your favourite memory of a grandparent?
What was your first job, or dream first job?
What was your favourite teacher's name?
What's your favourite school memory?
What's your favourite place to go for a walk?
What's your favourite park?
What's your favourite thing to do on a rainy day?
What's your favourite thing to do on a sunny day?
What's your favourite thing to do on holiday?
What's your favourite day out?
What's your favourite museum?
What's your favourite thing to collect?
What's your favourite thing to draw?
What's your favourite thing to make?
What's your favourite garden plant?
What's your favourite thing to grow?
What's your favourite way to exercise?
What's your favourite stretch, yoga pose or move?
What's your favourite workout song?
What's your favourite song to dance to?
What's your favourite song to sing in the car?
What's your favourite lullaby?
What's your favourite song from your teenage years?
What's your favourite decade for music?
What's your favourite film from your childhood?
What's your favourite TV show from your childhood?
What's your favourite toy from your childhood?
What's your favourite sweet from your childhood?
What's your favourite meal from your childhood?
What's your favourite game from your childhood?
What's your favourite book from your childhood?
What's a smell that reminds you of childhood?
What's your favourite thing about mornings?
What's your favourite thing about evenings?
What's your favourite thing about weekends?
What's your favourite thing about school or work?
What's your least favourite thing about school or work?
What's your favourite lunch?
What's your favourite dinner?
What's your favourite Sunday dinner?
What's your favourite picnic food?
What's your favourite barbecue food?
What's your favourite party food?
What's your favourite festive food?
What's your favourite thing to bake?
What's your favourite pudding?
What's your favourite sweet treat after dinner?
What's your favourite fizzy drink?
What's your favourite juice?
What's your favourite milkshake flavour?
What's your favourite jam or spread?
What's your favourite thing on toast?
What's your favourite sandwich filling?
What's your favourite curry?
What's your favourite Chinese takeaway dish?
What's your favourite Italian dish?
What's your favourite Mexican dish?
What's your favourite Indian dish?
What's your favourite Japanese dish?
What's your favourite fish?
What's your favourite roast meat, or meat-free roast?
What's your favourite salad ingredient?
What's your favourite herb or spice?
What's your favourite nut?
What's your favourite berry?
What's your favourite citrus fruit?
What's your favourite tropical fruit?
What's your favourite dip?
What's your favourite crisp brand?
What's your favourite chocolate brand?
What's your favourite sweet shop sweet?
What's your favourite flavour of jelly bean or sweet?
What's your favourite yoghurt flavour?
What's your favourite thing to eat at the cinema?
What's your favourite thing to eat on a train?
What's your favourite thing to eat at the seaside?
What's your favourite thing to eat when you're ill?
What's your favourite midnight snack?
What's a food you've never tried but want to?
What's a food you'd be happy never to eat again?
What's the strangest food you've eaten?
What's your favourite meal someone in the family cooks?
Who's the best cook in the family, in your opinion?
Who's the funniest person in the family, in your opinion?
Who in the family are you most like?
Who in the family gives the best hugs?
Who in the family gives the best advice?
Who in the family is the messiest?
Who in the family is the tidiest?
Who in the family is always late?
Who in the family is always early?
Who in the family would survive longest on a desert island?
Who in the family would win a talent show?
Who in the family sings the most?
Who in the family is best at games?
Who in the family tells the worst jokes?
Who in the family is the best driver?
Who in the family would make the best teacher?
Who in the family is most likely to become famous?
Who in the family is most likely to cry at a film?
Who in the family is the biggest foodie?
Who in the family is the most patient?
What's your favourite family tradition?
What's your favourite family holiday?
What's your favourite family photo?
What's your favourite family day out?
What's your favourite family film to watch together?
What's your favourite family game?
What's your favourite family meal?
What's your favourite family joke or saying?
What's your favourite family celebration?
What's your favourite thing to do with the family at weekends?
What's your favourite memory with your siblings or cousins?
What's your favourite memory with your parents?
What's your favourite memory with your children, if you have them?
What's your favourite place to sit at the dinner table?
What's your favourite room in your home?
What's your favourite piece of furniture?
What's your favourite thing hanging on your walls?
What's your favourite plant in the house?
What's your favourite mug?
What's your favourite blanket or cushion?
What's your favourite pair of shoes?
What's your favourite jumper or hoodie?
What's your favourite accessory?
What's your favourite piece of jewellery or watch?
What's your favourite bag?
What's your favourite perfume or aftershave?
What's your favourite shampoo or soap smell?
What's your favourite pyjamas?
What's your favourite hairstyle you've had?
What's your favourite outfit for a party?
What's your favourite outfit for relaxing?
What's your favourite sports kit or team shirt?
What colour is your toothbrush?
What colour would you paint your bedroom?
What colour car would you choose?
What colour is your favourite jumper?
What colour is your phone case?
What would your perfect weekend include?
What would your perfect birthday include?
What would your perfect holiday include?
What would your perfect meal include?
What would your perfect house have?
What would your perfect day out include?
What would you buy with a thousand pounds?
What would you buy with a million pounds?
What would you do with a day off tomorrow?
What would you do if you were invisible for an hour?
What superpower would you choose?
What animal would you be?
What fictional world would you live in?
What historical period would you visit?
What famous person would you swap lives with for a day?
What job would you do if money didn't matter?
What skill would you love to learn?
What instrument would you love to play?
What language would you love to speak?
What sport would you love to be great at?
What would your autobiography be called?
What would your superhero name be?
What would your band be called?
What would your restaurant be called?
What would your boat be called?
What would you name a robot?
What would you name a racehorse?
What would you name a new colour?
What would you name a planet?
What would you name a star?
What's your favourite thing about spring?
What's your favourite thing about summer?
What's your favourite thing about autumn?
What's your favourite thing about winter?
What's your favourite festive song?
What's your favourite festive decoration?
What's your favourite festive tradition?
What's your favourite Easter treat?
What's your favourite Halloween costume?
What's your favourite bonfire night or fireworks memory?
What's your favourite birthday present ever?
What's your favourite birthday cake ever?
What's your favourite birthday memory?
What's your favourite way to celebrate?
What's your favourite present to give?
What's your favourite card game to play with family?
What's your favourite word game?
What's your favourite quiz topic?
What's your best subject in a quiz?
What's your worst subject in a quiz?
What's your favourite fact?
What's your favourite animal fact?
What's your favourite space fact?
What's your favourite history fact?
What's your favourite science fact?
What's your favourite joke?
What's your favourite riddle?
What's your favourite tongue twister?
What's your favourite magic trick?
What's your favourite thing to watch on YouTube?
What's your favourite thing to watch on TV at night?
What's your favourite soap opera or drama?
What's your favourite reality show?
What's your favourite cooking show?
What's your favourite nature programme?
What's your favourite sports event to watch?
What's your favourite documentary?
What's your favourite film series?
What's your favourite film villain?
What's your favourite film hero?
What's your favourite film soundtrack?
What's your favourite film quote?
What's your favourite book series?
What's your favourite author?
What's your favourite poem?
What's your favourite comic or graphic novel?
What's your favourite magazine?
What's your favourite newspaper section?
What's your favourite children's book?
What's your favourite book character?
What's your favourite book you were made to read at school?
What's your favourite song lyric?
What's your favourite love song?
What's your favourite sad song?
What's your favourite happy song?
What's your favourite song to wake up to?
What's your favourite song to fall asleep to?
What's your favourite album?
What's your favourite music video?
What's your favourite concert you've been to?
What's your favourite festival or event you've been to?
Which band or singer would you most like to see live?
What's your favourite radio DJ or presenter?
What's your favourite theme tune?
What's your favourite advert?
What's your favourite jingle?
What's your favourite whistle-along tune?
What's your favourite thing to do when you're bored?
What's your favourite thing to do when you're happy?
What's your favourite thing to do when you're sad?
What's your favourite thing to do when you're stressed?
What's your favourite way to cheer someone up?
What's your favourite way to say thank you?
What's your favourite way to spend time with a friend?
What's your favourite place to meet friends?
What's your favourite thing to talk about?
What's your favourite thing to argue about, for fun?
What's your favourite compliment to receive?
What's your favourite compliment to give?
What's the nicest thing anyone's said to you?
What's your favourite kind of surprise?
What's your favourite kind of present?
What's your favourite way to get a message: text, call, letter or in person?
What's your favourite kind of day out with friends?
What's your favourite way to unwind after school or work?
What's your favourite thing about where you live?
What's your favourite local shop?
What's your favourite local walk?
What's your favourite local café or restaurant?
What's your favourite nearby town?
What's your favourite view near home?
What's your favourite city you've visited?
What's your favourite beach you've visited?
What's your favourite hotel or place you've stayed?
What's your favourite country you've visited?
What's your favourite airport, station or port, if any?
What's your favourite souvenir?
What's your favourite holiday photo?
What's your favourite holiday activity?
What's your favourite holiday food?
What's the best holiday you've ever had?
What's the worst holiday you've ever had?
Where would you go on a dream holiday?
Where would you never want to go on holiday?
Would you rather go camping or stay in a hotel?
Would you rather fly or go by train?
Would you rather go skiing or sunbathing?
What's your favourite way to spend a long journey?
What's your favourite car game?
What's your favourite thing to pack for a holiday?
What's your favourite hot country?
What's your favourite cold country?
What's your favourite island?
What's your favourite mountain or hill?
What's your favourite river or lake?
What's your favourite castle or old building?
What's your favourite landmark in the world?
What's your favourite animal you've seen in the wild?
What's your favourite pet you've had?
What pet would you most like to have?
What's the funniest thing a pet has done?
What's your favourite dog breed?
What's your favourite cat breed?
What's your favourite horse colour or breed?
What's your favourite reptile?
What's your favourite big cat?
What's your favourite bear?
What's your favourite monkey or ape?
What's your favourite whale or dolphin?
What's your favourite butterfly or bug?
What's your favourite garden bird?
What's your favourite mythical creature?
What's your favourite dragon from a story?
What's your favourite robot from a story?
What's your favourite alien from a story?
What's your favourite monster from a story?
What's your favourite wizard or witch from a story?
What's your favourite princess or prince from a story?
What's your favourite pirate from a story?
What's your favourite detective from a story?
What's your favourite talking animal from a story?
What's your favourite toy from a film?
What's your favourite Disney or Pixar film?
What's your favourite song from a film?
What's your favourite film to watch when you're ill?
What's your favourite film to watch at Christmas?
What's your favourite film to watch on a rainy day?
What's your favourite film that made you cry?
What's your favourite film that made you laugh?
What's your favourite film that scared you?
What's your favourite TV character?
What's your favourite TV family?
What's your favourite TV presenter?
What's your favourite children's TV presenter from when you were young?
What's your favourite quiz show host?
What's your favourite sports star?
What's your favourite footballer?
What's your favourite tennis player?
What's your favourite athlete?
What's your favourite sports moment you've seen?
What sport would you be worst at?
What sport have you tried that you liked?
What sport did you play at school?
What's your favourite PE lesson?
What's your favourite playground game?
What's your favourite school dinner?
What's your favourite school trip?
What's your least favourite school memory?
What's your favourite thing you learned at school?
What was your favourite class?
What was your best subject?
What was your worst subject?
What was your school uniform colour?
What was the name of your first school?
What was your favourite thing to do at break time?
Who was your best friend at school?
What club or team were you in at school?
What did you get in trouble for at school?
What's your favourite thing about being a child or a grown-up?
What's your favourite age you've been so far?
What's your favourite thing you've achieved?
What's your favourite thing you've made?
What's your favourite thing you've won?
What's your favourite certificate, trophy or medal?
What's your favourite thing you've learned this year?
What's your favourite new thing you've tried this year?
What's your favourite thing you've done this month?
What's your favourite thing you've done this week?
What's your favourite thing that happened today?
What are you most looking forward to?
What are you saving up for?
What's on your wish list?
What's on your bucket list?
What's one thing you want to do before you're older?
What's one thing you'd like to learn this year?
What's one place you'd like to see this year?
What's one goal you have this week?
What are you best at?
What are you worst at?
What are you most proud of?
What are you scared of?
What makes you laugh?
What makes you cross?
What makes you happy?
What makes you nervous?
What makes you feel calm?
What makes you feel brave?
What gives you goosebumps?
What gets you out of bed in the morning?
What keeps you up at night?
What's your pet hate?
What's your bad habit?
What's your good habit?
What's your superpower in real life?
What's your secret skill?
What's your favourite thing about your best friend?
What's something you can't live without?
What's something you always carry with you?
What's something you always forget?
What's something you're always losing?
What's something you can never find?
What's something you always say?
What's a word you say too much?
What's your catchphrase?
What's your go-to dance move?
What's your go-to excuse?
What's your go-to meal when you can't be bothered to cook?
What's your go-to outfit?
What's your go-to snack?
What's your go-to song?
What's your go-to film?
What's your go-to drink order?
What's your go-to game?
What's your go-to joke?
What's your go-to topping?
How many hours of sleep do you need?
How many pairs of shoes do you own?
How many books have you read this year?
How many times have you been on a plane?
How many countries would you like to visit?
How many cousins do you have?
How many houses have you lived in?
How many schools have you been to?
How many pets have you had?
How many languages can you say thank you in?
How long can you hold your breath?
How long could you go without your phone?
How far could you walk in a day?
How fast can you run a mile, roughly?
How tall are you?
How old were you when you learned to swim?
How old were you when you learned to ride a bike?
How old were you when you got your first phone?
How old were you when you lost your first tooth?
How old were you when you first went abroad?
What's your favourite thing to do in the garden?
What's your favourite thing to do in the snow?
What's your favourite thing to do in the rain?
What's your favourite thing to do in the dark?
What's your favourite thing to do at a sleepover?
What's your favourite thing to do at a wedding?
What's your favourite thing to do at a funfair?
What's your favourite thing to do at the park?
What's your favourite thing to do at the swimming pool?
What's your favourite thing to do in the car?
What's your favourite thing to do on a Sunday?
What's your favourite thing to do on a Friday night?
What's your favourite thing to do after dinner?
What's your favourite thing to do before breakfast?
What's your favourite thing to do on your own?
What's your favourite thing to do with grandparents?
What's your favourite thing to do with cousins?
What's your favourite thing to do with a pet?
What's your favourite board game to win?
What's your favourite game to play in the car?
What's your favourite game to play at parties?
What's your favourite game to play outside?
What's your favourite game to play on paper?
What's your favourite puzzle type?
What's your favourite jigsaw picture?
What's your favourite crossword or word puzzle?
What's your favourite number puzzle?
What's your favourite thing to build?
What's your favourite thing to fix?
What's your favourite tool?
What's your favourite kitchen gadget?
What's your favourite gadget?
What's your favourite invention?
What's your favourite website?
What's your favourite thing to search for online?
What's your favourite thing to read online?
What's your favourite social app, if any?
What's your favourite thing to photograph?
What's your favourite photo you've taken?
What's your favourite painting or artwork?
What's your favourite artist?
What's your favourite art material: pencil, paint or something else?
What's your favourite craft?
What's your favourite thing to knit, sew or make?
What's your favourite colour combination?
What's your favourite pattern: stripes, spots or plain?
What's your favourite font or handwriting style?
What's your favourite shape?
What's your favourite letter of the alphabet?
What's your favourite sound?
What's your favourite noise an animal makes?
What's your favourite sound of a city?
What's your favourite sound in the countryside?
What's your favourite texture?
What's your favourite thing to touch: sand, grass, fur or something else?
What's your favourite taste: sweet, salty, sour, bitter or spicy?
What's your favourite thing to smell in the morning?
What's your favourite candle scent?
What's your favourite flower smell?
What's your favourite fruit smell?
What's your favourite bakery item?
What's your favourite thing from an ice cream van?
What's your favourite chip shop order?
What's your favourite burger topping?
What's your favourite hot dog topping?
What's your favourite pie?
What's your favourite tart or pastry?
What's your favourite crumble?
What's your favourite custard or cream?
What's your favourite thing to dunk in tea?
What's your favourite popcorn: sweet or salted?
What's your favourite roast potato style?
What's your favourite stuffing or side dish?
What's your favourite gravy or sauce for a roast?
What's your favourite breakfast cereal topping?
What's your favourite smoothie?
What's your favourite thing to put in a wrap?
What's your favourite noodle dish?
What's your favourite rice dish?
What's your favourite egg dish?
What's your favourite mushroom dish, or do you hate mushrooms?
What's your favourite thing to eat with your hands?
What's your favourite food to share?
What's a food you always order when you see it on a menu?
What's a food you could never share?
What's your favourite cooking smell?
What's your favourite way to eat chocolate?
What's your favourite sweet to share at the cinema?
What's your favourite thing to buy at a market?
What's your favourite thing to find on a beach?
What's your favourite shell or stone you've found?
What's your favourite thing you've found by chance?
What's your favourite tree to climb, or would climb?
What's your favourite thing to do in autumn leaves?
What's your favourite way to spend a snow day?
What's your favourite way to cool down?
What's your favourite way to warm up?
What's your favourite winter clothing?
What's your favourite summer clothing?
What's your favourite sunglasses style?
What's your favourite umbrella or raincoat?
What's your favourite wellies or boots?
What's your favourite slippers?
What's your favourite thing about your hair?
What's your favourite thing about your smile?
What's your favourite thing you can do with your body: run, dance, stretch?
What's your favourite way to move?
What's your favourite stretch in the morning?
What's your favourite walk length?
What's your favourite bike ride?
What's your favourite swimming stroke?
What's your favourite sports position?
What's your favourite thing about your team?
What's your favourite thing about your friends?
What's your favourite thing about your neighbours?
What's your favourite thing about your school or work friends?
What's your favourite thing about your room?
What's your favourite poster or picture in your room?
What's your favourite thing on your bedside table?
What's your favourite book on your shelf?
What's your favourite thing in the fridge right now?
What's your favourite thing in the cupboard right now?
What's your favourite thing you've bought this year?
What's your favourite thing you've been given this year?
What's your favourite thing you've made this year?
What's your favourite trip you've taken this year?
What's your favourite song this year?
What's your favourite film this year?
What's your favourite TV show this year?
What's your favourite meal this year?
What's your favourite day this year?
What's your favourite moment this year?
What's your favourite new word this year?
What's your favourite new friend this year?
What's your favourite new hobby this year?
What's your favourite new food this year?
What's your favourite new place this year?
What's your favourite new app this year?
What's your favourite new game this year?
What's your favourite new song this year?
Which of the five puzzles in this app is hardest for you?
Which of the five puzzles in this app is easiest for you?
What time of day do you play the puzzles?
What's your best streak at anything?
What's your favourite habit you've kept up?
What chore are you best at?
What chore are you worst at?
What chore would you swap with anyone?
What's your favourite reward for finishing something?
What's the first thing you'd buy with your points?
What's your favourite way to be thanked?
What's your favourite way to start a holiday?
What's your favourite way to end a day?
What's your favourite way to spend a birthday morning?
What's your favourite way to celebrate good news?
What's your favourite way to remember a special day?
What's your favourite way to keep in touch?
What's your favourite way to learn something new?
What's your favourite way to spend pocket money?
What's your favourite way to give back?
What's your favourite charity or cause?
What's your favourite thing to volunteer for?
What's your favourite kindness you've seen?
What's your favourite thing about growing older?
What's your favourite thing about being the age you are?`.split('\n');
