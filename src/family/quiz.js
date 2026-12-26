// v109: questions about yourself, for the family quiz. Everyone answers them in this order: the first 20 to start,
// then 2 a day: from question 21 each day's pair is one deeper question and one lighter one (v110). The quiz asks one
// once everyone in a circle has answered it. Add new ones at the END only: the database stores each answer by its
// place in this list.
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
What always makes you laugh?
What's your dream job?
Who do you go to when you're upset?
Which country would you most like to visit?
What's one thing you're really good at?
What's your biggest fear?
What's one thing you'd like to get better at?
What's your hidden talent?
What would you do with a whole free day?
What's your go-to karaoke song?
What's your happiest memory?
What's your favourite smell?
What's something you're looking forward to?
What's your favourite breakfast?
What makes a good friend?
What's your favourite takeaway?
What's the best thing about our family?
Which famous person would you most like to meet?
What's one word your friends would use to describe you?
What's your favourite word?
What's one word you'd use to describe yourself?
What's your favourite number?
What do you worry about most?
What's your favourite flower?
What's something that always cheers you up?
What's your favourite cake?
What's a goal you have this year?
What's your favourite biscuit?
What would you change about the world if you could?
What's your favourite type of music?
Who do you look up to?
What's your favourite school subject, past or present?
What's the kindest thing someone has done for you?
What's your least favourite food?
What's the kindest thing you've done for someone?
What's your least favourite chore?
What's something you've changed your mind about?
What's your favourite chore?
What's the best advice you've ever been given?
What was your first pet's name, or the pet name you'd choose?
What's something you wish you could tell your younger self?
What would you name a pet goldfish?
What's a fear you've got over?
What's your favourite cartoon?
What's something that makes you feel loved?
What's your favourite superhero?
What's your favourite way to spend time with family?
What's your favourite fictional character?
What's something you'd love to learn?
What's your favourite app?
What makes you feel grown-up?
What's your favourite video game or phone game?
What would you like to be remembered for?
What's your favourite emoji?
What's a place where you feel safe?
What's your favourite way to relax?
What's something you'd never give up?
What's your favourite hobby?
What's one thing you'd save if the house was on fire, after people and pets?
What's your favourite place in the house?
What's a rule you think is unfair?
What's your favourite place in the world?
What's a rule you think is important?
What's your favourite thing to cook?
What's something you find really hard?
What's your favourite sandwich?
What's something that used to be hard but is easy now?
What's your favourite soup?
What's the bravest thing you've ever done?
What's your favourite cheese?
What's something you're grateful for today?
What's your favourite pasta shape?
What's a small thing that makes your day?
What's your favourite way to eat potatoes?
What would your perfect day include?
What's your favourite bread?
Who in the family do you talk to most?
What's your favourite cereal?
Who in the family makes you laugh most?
What's your favourite hot drink?
Who in the family would you call in an emergency?
What's your favourite cold drink?
What's something you'd like the family to do more often?
What's your favourite sauce or condiment?
What's something you'd like to do together this year?
What's your favourite type of weather?
What do you do when you can't sleep?
What's your favourite time of day?
What do you do when you're sad?
What's your favourite month?
What helps you most when you're stressed?
What's your favourite holiday or festival?
What's your favourite family memory?
What's your favourite toy, now or as a child?
What's a family tradition you love?
What's your favourite thing to do at the beach?
What's a tradition you'd like to start?
What's your favourite zoo animal?
What's something you've made that you're proud of?
What's your favourite farm animal?
What's a moment you felt really happy this week?
What's your favourite bird?
What's a job you'd hate to do?
What's your favourite sea creature?
What job would you be brilliant at?
What's your favourite insect, if any?
What's the most important thing in a home?
What's your favourite dinosaur?
What's something you collect or would like to collect?
What's your favourite tree?
What would you spend £100 on for someone else?
What's your favourite gemstone or crystal?
What would you do if you weren't scared?
What's your favourite planet?
What's a song that makes you feel happy?
What's your favourite car?
What's a song that reminds you of someone?
What's your favourite type of shoe?
What's a smell that reminds you of someone?
What's your favourite item of clothing?
What's a film that taught you something?
What's your favourite band or singer?
What's a book that changed how you think?
What's your favourite instrument?
What's a place that means a lot to you?
What's your favourite dance?
What's an object that means a lot to you?
What's your favourite magazine, website or YouTube channel?
What makes you feel proud of someone else?
What's your favourite podcast or radio station?
What do you like doing for other people?
What's your favourite comedian?
What's your idea of a treat?
What's your favourite actor or actress?
What's your idea of a good weekend?
What's your favourite quote or saying?
What's your idea of a bad day?
What's your favourite nursery rhyme or children's song?
What's your secret to a good mood?
What's your favourite fairy tale?
What's something you do to relax?
What's your favourite Christmas or festive film?
What do you think is your best quality?
What's your favourite scary film?
What quality do you most admire in others?
What's your favourite animated film?
What would make you a great teacher?
What's your favourite musical?
What would make you a great parent or grandparent?
What's your favourite game show?
What would you want in a best friend?
What's your favourite sport to play?
What's something you'd like people to ask you about?
What's your favourite football team, or team you'd support?
What topic could you talk about for an hour?
What's your favourite Olympic event?
What's a question you'd love to ask someone in the family?
What's your favourite card game?
What's something you're curious about?
What's your favourite outdoor game?
What's a mystery you'd love solved?
What's your favourite puzzle in this app?
What's something that surprised you about yourself?
What's your favourite restaurant?
What's a time you laughed until you cried?
What's your favourite café order?
What's something silly you love?
What's your favourite supermarket?
What's a habit you're proud of?
What's your favourite shop?
What's a habit you'd like to start?
What's your favourite city?
What's a habit you'd like to stop?
What's your favourite UK place to visit?
What do you do first when you get good news?
What's your favourite memory from a holiday?
Who do you tell first when something good happens?
What's your favourite way to travel?
What's a compliment you'll never forget?
What's your favourite theme park ride?
What's something people often get wrong about you?
What's your favourite thing about yourself?
What would you like more time for?
What's one word that describes you?
What makes a place feel like home?
What's your favourite thing about our family?
What do you miss about being younger?
What's your earliest memory?
What are you looking forward to about getting older?
What did you want to be when you were little?
What's the best day you've had this year?
What's your middle name, or the one you'd choose?
What's one thing you'd like to try before next year?
What's your favourite nickname you've had?
What's a skill you'd like to teach someone?
What's your star sign?
What's something you learned from a grandparent?
What time do you usually wake up at the weekend?
What's something you learned from a parent?
What time do you like to go to bed?
What's something you learned from a child?
What's the first thing you do in the morning?
What's your favourite way to say sorry?
What's the last thing you do before sleep?
What's your favourite way to be cheered up?
How do you take your tea or coffee?
What's the best present you could give, without spending money?
How many cups of tea or coffee do you have in a day?
What's a promise you'd like to keep?
How do you like your eggs?
What's something you think everyone should try once?
How do you like your steak, or your toast?
What's a decision you're glad you made?
Which hand do you write with?
What would you do on your last day of school or work?
What's your shoe size?
What's the most beautiful place you've been?
Can you whistle, click your fingers, or neither?
What's the most exciting thing you've ever done?
Can you roll your tongue?
What's the scariest thing you've ever done?
Can you swim?
What's a time you felt really proud of the family?
Can you ride a bike?
What's something that makes you feel lucky?
Can you juggle?
What's something you'd like to be braver about?
What musical instrument can you play, if any?
What's a hobby you'd do if you had more time?
What languages can you say hello in?
What do you love about where you live?
What's the furthest place you've ever been?
What would you change about where you live?
How many countries have you visited?
What's one thing that would make home better?
What's the oldest thing you own?
What's your favourite thing to do with friends?
What's the most expensive thing you've ever bought?
What's your favourite way to help at home?
What's the best bargain you've ever found?
What's a chore you secretly don't mind?
What's in your pockets or bag right now?
What does a perfect family day out look like?
What's on your phone's lock screen?
What's something you hope never changes?
What was the last film you watched?
What's something you'd like to change about your day?
What was the last book you read?
What's your favourite thing someone in the family cooks?
What was the last song you listened to?
What's a time someone in the family helped you?
What was the last thing you bought?
What's something you'd like to thank someone for?
What was the last meal you cooked?
What do you think you'll be doing in ten years?
What's your most-used app?
Where would you love to live one day?
What's your phone's ringtone or alarm sound?
What's a big dream you have?
What's your favourite thing in your bedroom?
What's a small dream you have?
What would you save first in a fire, after people and pets?
What's a fun fact about you most people don't know?
What's your secret snack?
What's a talent nobody knows you have?
What food could you eat every day?
What's something that makes you nervous?
What food would you never try?
What do you do to feel better after a bad day?
What's the spiciest thing you've eaten?
What's your favourite time with family each week?
Do you prefer cats or dogs?
What's a kind thing you could do tomorrow?
Do you prefer sweet or savoury?
What do you think makes someone a good person?
Do you prefer the beach or the countryside?
What's something you think is really unfair in the world?
Do you prefer summer or winter?
What's something you think is wonderful about the world?
Do you prefer books or films?
Which animal is most like you?
Do you prefer showers or baths?
Which colour is most like your personality?
Do you prefer early nights or late nights?
Which season is most like your personality?
Do you prefer tea or coffee?
Which superpower would suit you best?
Do you prefer chocolate or crisps?
Which fictional character is most like you?
Do you prefer staying in or going out?
Which famous person would you like as a friend?
Do you prefer texting or calling?
What's one thing you'd like to tell the whole family?
Do you prefer sunrise or sunset?
What's something you'd like more help with?
Do you prefer mountains or sea?
What's something you can help others with?
Do you prefer pancakes or waffles?
What makes you feel listened to?
Do you prefer ketchup or mayonnaise?
What makes you feel left out?
Do you prefer chips or mash?
What makes you feel part of the team?
Do you prefer apples or bananas?
What's the hardest thing about school or work?
Do you prefer rain or snow?
What would you do if you were in charge for a day?
Do you prefer reading or listening to audiobooks?
What's a cause you care about?
Do you prefer board games or video games?
What would you do with a million pounds to give away?
What's your favourite memory of a grandparent?
What's something you'd like to be famous for?
What was your first job, or dream first job?
What's an achievement you're proudest of this year?
What was your favourite teacher's name?
What's a mistake you learned from?
What's your favourite school memory?
What's a time you didn't give up?
What's your favourite place to go for a walk?
What's a time you changed someone's day?
What's your favourite park?
What's something you're excited to learn this year?
What's your favourite thing to do on a rainy day?
What do you love most about the person you live with?
What's your favourite thing to do on a sunny day?
What makes you smile without fail?
What's your favourite thing to do on holiday?
What's the best surprise you've ever had?
What's your favourite day out?
What would you put in a time capsule?
What's your favourite museum?
What would you name your autobiography?
What's your favourite thing to collect?
What's a motto you live by?
What's your favourite thing to draw?
What's one thing you can't stand?
What's your favourite thing to make?
What's your biggest pet hate at home?
What's your favourite garden plant?
What do you think others like most about you?
What's your favourite thing to grow?
What's something you wish you'd done sooner?
What's your favourite way to exercise?
What's your favourite way to show someone you care?
What's your favourite stretch, yoga pose or move?
What's the nicest thing about your morning?
What's your favourite workout song?
What's the nicest thing about your evening?
What's your favourite song to dance to?
What do you think about just before you fall asleep?
What's your favourite song to sing in the car?
What do you dream about most?
What's your favourite lullaby?
What would your ideal holiday together be?
What's your favourite song from your teenage years?
What's a memory from a holiday you'll never forget?
What's your favourite decade for music?
What's something you'd love to do with a grandparent or grandchild?
What's your favourite film from your childhood?
What's a game you love playing with the family?
What's your favourite TV show from your childhood?
What makes a meal special?
What's your favourite toy from your childhood?
What's a story you love being told about yourself?
What's your favourite sweet from your childhood?
What's a story you love telling about someone else?
What's your favourite meal from your childhood?
What's a moment you'd love to relive?
What's your favourite game from your childhood?
What's something new you tried recently?
What's your favourite book from your childhood?
What are you reading, watching or playing at the moment?
What's a smell that reminds you of childhood?
What's something on your mind this week?
What's your favourite thing about mornings?
What would make this week great?
What's your favourite thing about evenings?
What do you most want to get better at this year?
What's your favourite thing about weekends?
What's something you'd like to stop worrying about?
What's your favourite thing about school or work?
What's the best thing about being your age?
What's your least favourite thing about school or work?
What's the hardest thing about being your age?
What's your favourite lunch?
What do you think grown-ups or kids don't understand about you?
What's your favourite dinner?
What's one thing you'd like everyone in the family to know about you?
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
