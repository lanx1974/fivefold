// v109: the question of the day bank, one per line: kind (l light, d deep, m moral, w would you rather, h what if,
// r memory) and the question. Each circle walks it in its own order (qotdIndex in family/game.js), so a question comes
// back only after every other one has been asked: 1,025 days. KEEP ITS LENGTH: changing the count changes every
// circle's order. To refresh questions, replace lines in place.
const QOTD = `l|What's a small thing that reliably makes your day better?
l|What's your go-to comfort food after a long day?
l|Which smell instantly takes you back to childhood?
l|What's the best thing you've eaten this year?
l|If you could only listen to one album for a month, which would it be?
l|What's a song you never skip?
l|Morning person or night owl, and why?
l|What's your favourite way to spend a rainy Sunday?
l|Which film could you watch again and again?
l|What's the most useful thing you own?
l|What's a hobby you'd love to try but haven't yet?
l|Tea, coffee, or something else entirely?
l|What's your favourite season, and what makes it the best?
l|What's a book that stayed with you long after you finished it?
l|Which household chore do you secretly not mind?
l|Which household chore would you pay anything to never do again?
l|What's your favourite smell in the whole world?
l|Sweet or savoury breakfast?
l|What's the best present you've ever been given?
l|What's the best present you've ever given someone?
l|What's your favourite thing about where you live?
l|What would your perfect sandwich have in it?
l|Which TV show would you recommend to anyone?
l|What's your favourite board game or card game?
l|Beach holiday or city break?
l|What's a word you love the sound of?
l|What's the last thing that made you laugh out loud?
l|What's your favourite thing to cook?
l|What's the strangest food you've ever enjoyed?
l|Which animal would you most like to have as a pet if anything were allowed?
l|What's your favourite colour, and has it always been?
l|What's the best concert, show or match you've been to?
l|What's a snack you could eat every single day?
l|What's your favourite thing to do outdoors?
l|What's an app you couldn't do without?
l|What's your favourite time of day?
l|What's the cosiest place you know?
l|Which fictional world would you most like to visit?
l|What's your favourite thing to do on a birthday?
l|What's the best advert or jingle you can still remember?
l|What's your favourite ice cream flavour?
l|What's your signature dish, or the one you'd like to have?
l|Which sport do you most enjoy watching?
l|What's your favourite holiday tradition?
l|What's a guilty-pleasure song you love?
l|What's your favourite word in another language?
l|What's the best view you've ever seen?
l|Which celebrity would you most like to have dinner with?
l|What did you want to be when you grew up?
l|What's the first thing you do when you get home?
l|What's your favourite kind of weather?
l|What's your favourite thing about weekends?
l|Pizza: which toppings make the perfect one?
l|What's a smell you can't stand?
l|What's your favourite fruit?
l|What's a film you think is overrated?
l|What's a film you think deserves more love?
l|What's your favourite thing to wear when you're relaxing?
l|What's the best café or restaurant you've been to?
l|What's your favourite game to play with family?
l|Which cartoon character are you most like?
l|What's your favourite thing to collect, now or as a child?
l|What's your favourite song to sing along to in the car?
l|What's your favourite smell in a kitchen?
l|What's the most beautiful place you've visited?
l|What's your favourite dessert?
l|Cats, dogs, both or neither?
l|What's your favourite thing about the sea?
l|What's your favourite way to exercise, if any?
l|Which superhero power would be most useful on a Monday?
l|What's the best thing about being your age?
l|What's your favourite day of the week, and why?
l|What's the silliest thing that has ever made you cry at a film?
l|What's your favourite thing about winter evenings?
l|Which decade's music do you like most?
l|What's a food you hated as a child but love now?
l|What's a food you loved as a child but can't stand now?
l|What's your favourite thing to do when you can't sleep?
l|What's your favourite podcast or radio show?
l|What's the most fun you've had for free?
l|What's your favourite flower or plant?
l|What's your favourite thing about your bedroom?
l|What's a small luxury you treat yourself to?
l|Which famous painting or picture do you like most?
l|What's your favourite thing to see in the sky?
l|What's the best name for a pet you've ever heard?
l|What's your favourite smell after it rains?
l|Window seat or aisle seat?
l|What's your favourite way to start the day?
l|What's your favourite emoji, and how do you use it?
l|What's your favourite thing to bake?
l|What's a song that always makes you dance?
l|What's your favourite room in your home?
l|What's the most memorable meal you've ever had?
l|What's the best thing you've bought for under five pounds?
l|What's a TV show from your childhood you still love?
l|What's your favourite kind of biscuit?
l|What's the best joke you know?
l|What's your favourite thing about trains, planes or long journeys?
l|What's your favourite thing to do in the garden or park?
d|What's something you've changed your mind about in the last few years?
d|What's a lesson you learned the hard way?
d|What's something you're proud of that nobody really knows about?
d|Who taught you the most about kindness?
d|When do you feel most like yourself?
d|What's a fear you've overcome?
d|What's one thing you'd tell your younger self?
d|What does a perfect ordinary day look like for you?
d|What's something you hope never changes about our family?
d|What's a moment you felt really looked after?
d|What's a quality you admire in someone here?
d|What do you find hardest to ask for help with?
d|What's a compliment you've never forgotten?
d|What makes you feel calm when things are busy?
d|What's a goal you're quietly working towards?
d|What's something you wish more people understood about you?
d|What's a mistake that turned out well?
d|What's a habit you're glad you started?
d|What does success mean to you right now?
d|What's something that always cheers you up when you're low?
d|What's a tradition you'd like to start?
d|Who outside the family has shaped who you are?
d|What's the bravest thing you've ever done?
d|What's something you're looking forward to this year?
d|What do you think you'll be known for?
d|What's something you're better at than you used to be?
d|What makes a friendship last?
d|What does home mean to you?
d|What's something you used to worry about that you don't any more?
d|What's a skill you'd love to pass on to someone younger?
d|What's a decision you're glad you made?
d|When did you last feel really proud of yourself?
d|What's the kindest thing a stranger has done for you?
d|What's the kindest thing you've done for a stranger?
d|What's something you find beautiful that others might not?
d|What's one thing that would make next week better?
d|What's a question you wish people asked you more often?
d|What would you like to be remembered for?
d|What's a belief you hold that few people around you share?
d|What does a good apology sound like to you?
d|What's your favourite memory with someone in this circle?
d|What's something you've learned from someone younger than you?
d|What's a worry you'd like to put down for a while?
d|How do you like to be comforted when you're upset?
d|How do you like to celebrate good news?
d|What's something that made you feel grown up for the first time?
d|What's a promise you've kept that mattered?
d|What's something you're grateful for today?
d|What's a small act of kindness you noticed recently?
d|What's a place that feels like it belongs to you?
d|What's something you wish you'd started sooner?
d|Who do you go to for advice, and why them?
d|What's a family story you'd like to be told forever?
d|When did you last try something for the very first time?
d|What do you think makes someone trustworthy?
d|What's a moment you'd love to relive for one more day?
d|What's something you'd like to get better at saying no to?
d|What's a talent someone here has that you envy?
d|What do you do to recharge?
d|What's the most important thing your parents or carers taught you?
d|What's a value you'd like the family to live by?
d|What's something you're still figuring out?
d|What's a hard thing you've done that you'd do again?
d|What's the best piece of advice you've ever been given?
d|What's a piece of advice you'd ignore?
d|What makes you feel appreciated?
d|What's the best thing that happened to you this week?
d|What's the hardest thing that happened to you this week?
d|What's a small win you had recently?
d|What's a dream you've had for a long time?
d|What's something you'd like to understand better about the world?
d|What's something that never fails to make you laugh?
d|What's the most patient you've ever had to be?
d|What would you do with a whole free day and no responsibilities?
d|What part of your day do you look forward to most?
d|What's a change you'd like to see in your community?
d|What's something you've forgiven someone for?
d|What's a moment you realised you'd grown up?
d|What's a memory that always makes you smile?
d|What would you want a new friend to know about you first?
d|What's something you'd like to do together as a family this year?
d|What's a kind thing you'd like to say to someone here but haven't?
d|Which of your habits would you like to pass on, and which not?
d|What's the best decision our family ever made?
d|What's something that scared you but was worth it?
d|What do you value most in a friend?
d|What's something that instantly makes a place feel welcoming?
d|What's a recent moment when you felt really connected to someone?
d|What's a talent you have that you rarely get to use?
d|What's something you'd like to hear more often?
d|What's an ordinary thing that feels special to you?
d|What would you put in a time capsule to open in twenty years?
d|What's the best thing about growing older?
d|What does a good weekend need to have in it?
d|What's a small thing someone here does that you love?
d|When have you felt most supported by someone in this circle?
d|What's something you've been meaning to say thank you for?
d|What's a conversation that changed your mind?
d|What do you think is your best quality?
d|What would your friends say is your best quality?
d|What's a goal you gave up on, and how do you feel about it now?
d|What's a fear you still have?
m|If you found a wallet with £100 and no ID, what would you do?
m|Is it ever okay to tell a white lie? When?
m|Would you tell a friend if their partner was cheating?
m|If you could save one stranger or your pet, which would you choose?
m|Is it wrong to keep extra change a shop gives you by mistake?
m|Should you always tell the truth, even if it hurts someone?
m|Would you report a friend who cheated in an exam?
m|Is it okay to read someone's diary if you're worried about them?
m|Would you take a job you hated for double the money?
m|If you could know the day you'll die, would you want to?
m|Is it fair to judge people by their past mistakes?
m|Should children have a say in big family decisions?
m|Would you give up social media for a year for £10,000?
m|Is it okay to break a promise to keep someone safe?
m|Should everyone have to do a year of community service?
m|Is it wrong to eat meat?
m|Would you rather be liked or respected?
m|If a robot could do your job perfectly, should it?
m|Is it okay to regift a present?
m|Should you tell someone they have spinach in their teeth?
m|Is it okay to pretend to be ill to skip something you dread?
m|Would you return a parcel delivered to you by mistake if it was something you wanted?
m|Is it okay to lie about your age?
m|Should people be allowed to say anything they like online?
m|Would you forgive a friend who shared your secret?
m|Is it ever right to break the law?
m|Would you take credit for someone else's idea if they'd never find out?
m|Is it okay to cut ahead in a queue if you're in a real hurry?
m|Should rich people have to give away a share of what they have?
m|Is it better to be honest or kind, when you can't be both?
m|If you saw a stranger shoplifting food, would you say anything?
m|Should zoos exist?
m|Would you choose to live forever if you could?
m|Is it okay to keep a secret from your family?
m|Would you want to know what people really think of you?
m|Is it wrong to laugh at a joke you know is mean?
m|Should you lend money to a friend?
m|Is it okay to break up with someone by text?
m|Is it fair that some people are born lucky?
m|Should you stay loyal to a friend who has done something wrong?
m|Would you rather fail at something you love or succeed at something you don't?
m|Is it okay to give a fake compliment?
m|Should children be paid for doing chores?
m|Is it right to spend money on luxuries when others have little?
m|Would you change a past mistake if it changed who you are today?
m|Is it okay to keep a found £5 note on the pavement?
m|Should people who are famous have a right to privacy?
m|Would you rather know an uncomfortable truth or a comfortable lie?
m|Is it okay to say you love a present you don't?
m|Should voting be compulsory?
m|Is it ever okay to snoop on someone's phone?
m|Would you tell your boss if a colleague was slacking?
m|Is it selfish to put yourself first sometimes?
m|Should everyone learn to cook before they leave home?
m|Is it okay to bend the rules in a board game for a younger player?
m|Should people apologise even if they don't think they were wrong?
m|Would you give a kidney to a stranger?
m|Should screen time have limits for adults too?
m|Is it wrong to want to be famous?
m|If you could read minds, would you use it?
m|Should you tip for poor service?
m|Would you rather be the best player on a losing team or the worst on a winning team?
m|Is it okay to leave a party without saying goodbye?
m|Should you correct someone's grammar?
m|Would you accept a million pounds if a stranger somewhere lost theirs?
m|Should you always stand up for someone being picked on, even if it costs you?
m|Is a promise made to a child as binding as one made to an adult?
m|Would you rather have a job that helps people or one that pays well?
m|Is it okay to unfollow a friend online?
m|Should people be judged on their intentions or their results?
m|Would you want a robot to look after you when you're old?
m|Is it ever okay to cheat in a game?
m|Should you tell a friend their cooking isn't good?
m|Would you choose to be a little less clever to be a lot happier?
m|Is it fair to keep a dog in a flat?
m|Should you give money to people asking on the street?
m|Is it okay to change your mind after agreeing to help?
m|Is jealousy ever useful?
m|Should we bring back extinct animals if we could?
m|Is it okay to win an argument by being louder?
w|Would you rather be able to fly or be invisible?
w|Would you rather live by the sea or in the mountains?
w|Would you rather have no phone or no TV for a month?
w|Would you rather be really strong or really fast?
w|Would you rather speak every language or play every instrument?
w|Would you rather always be too hot or always be too cold?
w|Would you rather visit the past or the future?
w|Would you rather have a talking pet or a pet dragon?
w|Would you rather never eat chocolate again or never eat cheese again?
w|Would you rather live in a treehouse or a houseboat?
w|Would you rather be the funniest or the smartest person in the room?
w|Would you rather explore space or the deep ocean?
w|Would you rather have a rewind button or a pause button for your life?
w|Would you rather know every answer in a quiz or win every board game?
w|Would you rather have breakfast for every meal or dinner for every meal?
w|Would you rather be famous for something silly or unknown for something great?
w|Would you rather have a personal chef or a personal driver?
w|Would you rather live without music or without films?
w|Would you rather be a kid again for a day or ten years older for a day?
w|Would you rather have a house with a pool or a house with a cinema?
w|Would you rather lose your sense of taste or your sense of smell?
w|Would you rather have a photographic memory or be able to forget anything you want?
w|Would you rather spend a day with your favourite author or your favourite musician?
w|Would you rather always say what you think or never speak again?
w|Would you rather have unlimited holidays or unlimited money for food?
w|Would you rather be able to talk to animals or understand babies?
w|Would you rather camp in a forest or stay in a fancy hotel?
w|Would you rather be stuck in a lift with a chatterbox or someone silent?
w|Would you rather win the lottery or live twice as long?
w|Would you rather only whisper or only shout?
w|Would you rather have a snowy Christmas or a sunny one?
w|Would you rather be great at dancing or great at singing?
w|Would you rather have a robot butler or a magic carpet?
w|Would you rather know how you'll die or when?
w|Would you rather eat the same meal every day or never eat the same meal twice?
w|Would you rather read minds or see the future?
w|Would you rather live in a big city or a tiny village?
w|Would you rather be a famous athlete or a famous scientist?
w|Would you rather have more time or more money?
w|Would you rather give up your phone or your car?
w|Would you rather have an amazing garden or an amazing kitchen?
w|Would you rather live in a world without cars or without planes?
w|Would you rather be the oldest or youngest sibling?
w|Would you rather have dinner with a historical figure or a fictional one?
w|Would you rather always be ten minutes late or twenty minutes early?
w|Would you rather have super hearing or super sight?
w|Would you rather write a bestselling book or star in a hit film?
w|Would you rather go on a cruise or a road trip?
w|Would you rather have a giant hamster or a tiny elephant?
w|Would you rather never have to sleep or never have to eat?
w|Would you rather teleport anywhere or freeze time?
w|Would you rather live in a castle or a spaceship?
w|Would you rather have fingers as long as legs or legs as long as fingers?
w|Would you rather be stuck on a desert island alone or with someone annoying?
w|Would you rather be able to breathe underwater or walk on walls?
w|Would you rather be a wizard or a superhero?
w|Would you rather have a day with no rules or a day where everyone does what you say?
w|Would you rather wear pyjamas or a suit forever?
w|Would you rather run a café or a bookshop?
w|Would you rather have a year off work or a year of travel paid for?
w|Would you rather be outdoors all day or indoors all day?
w|Would you rather lose all your photos or all your messages?
w|Would you rather have a perfect singing voice or perfect handwriting?
w|Would you rather solve one big world problem or a hundred small ones?
w|Would you rather live without the internet or without hot water?
w|Would you rather never feel cold or never feel tired?
w|Would you rather be really tall or really short?
w|Would you rather have only summer or only winter?
w|Would you rather meet your great-great-grandparents or your great-great-grandchildren?
w|Would you rather be excellent at one thing or good at everything?
w|Would you rather eat only pizza or only pasta for a year?
w|Would you rather go back to school or start a brand new career?
w|Would you rather have a famous parent or be a famous parent?
w|Would you rather have an extra hour every day or an extra day every week?
w|Would you rather be able to change the weather or the colour of anything?
w|Would you rather keep a diary everyone could read or have no memories written down?
w|Would you rather climb a mountain or sail across an ocean?
w|Would you rather spend a week in a library or a week at a theme park?
w|Would you rather have a pet that lives forever or one that can talk?
h|If you could have dinner with anyone from history, who would it be?
h|If you could instantly master one skill, what would it be?
h|If you won the lottery tomorrow, what's the first thing you'd do?
h|If you could live anywhere in the world for a year, where?
h|If you could invent one thing, what would it be?
h|If you had a time machine for one trip, where and when would you go?
h|If you could swap lives with someone for a day, who would it be?
h|If you could add one subject to every school, what would it be?
h|If you could be any animal for a day, which one?
h|If you ran the country for a day, what would you change first?
h|If you could only keep three things you own, what would they be?
h|If you wrote a book, what would it be about?
h|If you could make one rule everyone had to follow, what would it be?
h|If you had your own TV show, what would it be called?
h|If you opened a shop, what would it sell?
h|If you could bring one fictional character to life, who?
h|If you could have any job for a week, what would you pick?
h|If you could relive one day of your life, which would it be?
h|If you were a flavour of crisp, what flavour would you be?
h|If your life had a theme tune, what would it be?
h|If you could speak to your future self, what would you ask?
h|If you could learn the truth about one mystery, which one?
h|If you could design a holiday for the whole family, where would we go?
h|If you could have a garden full of anything, what would grow there?
h|If you were a famous chef, what would your restaurant serve?
h|If you could give everyone in the world one gift, what would it be?
h|If you were invisible for a day, what would you do?
h|If you could be in any film, which one?
h|If you could make one invention disappear, which one?
h|If you could name a star, what would you call it?
h|If you could have any view from your window, what would it be?
h|If you could ask any animal one question, what would you ask?
h|If you had a free plane ticket today, where would you go?
h|If you could have a conversation with your pet, what would you ask it?
h|If your house could have one magic room, what would it do?
h|If you could add a day to the week, what would it be for?
h|If you could only eat one cuisine forever, which?
h|If you started a band, what would it be called?
h|If you could make anything taste like chocolate, what would you choose?
h|If you could live in any time period, when would it be?
h|If you could meet any version of yourself, which age?
h|If you could change one thing about the world, what would it be?
h|If you could have a superpower that only works on Tuesdays, what would it be?
h|If you were a teacher, what would you teach?
h|If you could build your dream house, what's the one thing it must have?
h|If you could be famous for one thing, what would you want it to be?
h|If you could take one person from history to a modern supermarket, who?
h|If you could ban one word, which one?
h|If you could see one band or singer live, past or present, who?
h|If you could switch places with a family member for a day, who?
h|If you were a ghost, where would you haunt?
h|If you could ask the world's cleverest person one question, what would it be?
h|If you were given a million pounds to give away, who would get it?
h|If you could be a character in any book, who would you be?
h|If you could have one meal cooked by anyone, who and what?
h|If you could speak one more language fluently tomorrow, which?
h|If you were a sweet, which would you be?
h|If you could make one chore do itself, which one?
h|If you won a free week anywhere in the UK, where would you go?
h|If you could create a national holiday, what would it celebrate?
h|If you could have a robot do one thing for you every day, what would it be?
h|If you could shrink to the size of an ant for a day, where would you go?
h|If you could witness any event in history, which one?
h|If you could take a year off, how would you spend it?
h|If you could add one thing to your daily routine, what would it be?
h|If you could make one animal giant, which one?
h|If you could open a museum of anything, what would be in it?
h|If you had a secret hideout, where would it be?
h|If you could pick your own nickname, what would it be?
r|What's your earliest memory?
r|What was your favourite toy as a child?
r|What's the best holiday you went on as a child?
r|What was your first job, and what did you learn from it?
r|Who was your best friend at primary school?
r|What's the naughtiest thing you did as a child?
r|What was your favourite TV programme growing up?
r|What's a smell from your grandparents' house you remember?
r|What was your favourite subject at school?
r|What was your least favourite subject at school?
r|What did you spend your first pocket money on?
r|What's the first record, tape, CD or song you bought?
r|What was your first phone like?
r|What's a game you played in the playground?
r|Who was your favourite teacher, and why?
r|What's a family holiday disaster you can laugh about now?
r|What was your bedroom like when you were ten?
r|What's the first film you remember seeing at the cinema?
r|What was your favourite meal when you were little?
r|What's something you were scared of as a child?
r|What's the best birthday party you remember?
r|What did your street or neighbourhood look like growing up?
r|What's a nickname you had as a child?
r|What's a trend you followed that makes you cringe now?
r|What's the first thing you remember cooking?
r|Where did you go on your first school trip?
r|What's something you built or made as a child that you were proud of?
r|What was the first concert you went to?
r|What's the best snow day you remember?
r|What was your first pet, or the pet you always wanted?
r|What's a song that reminds you of being a teenager?
r|What's a time you got lost?
r|What's the furthest you'd travelled by the time you were eighteen?
r|What's a hobby you had as a child that you've stopped?
r|What did a typical Saturday look like when you were young?
r|What's your favourite memory of a grandparent?
r|What did you think adults did all day when you were small?
r|What's a sweet or chocolate you miss that you can't get any more?
r|What's the most trouble you've ever been in?
r|What's a time you laughed so hard you couldn't stop?
r|What's a family saying or phrase you grew up with?
r|What's the first book you remember loving?
r|What was the first thing you saved up for?
r|What was school dinner like for you?
r|What's a sound that reminds you of home?
r|What's the first time you remember feeling really independent?
r|What's a memory from a family celebration that stands out?
r|What was your favourite outfit as a teenager?
r|What's a place from your childhood you'd love to visit again?
r|What's the best day out you remember from growing up?
r|What's a competition you entered, and how did it go?
r|What's a skill you learned from a parent or grandparent?
r|What did you want for Christmas or birthdays most as a child?
r|What's an injury you got as a child, and how?
r|What was your first time on a plane, boat or long train?
r|What's a time a sibling, cousin or friend got you into trouble?
r|What was your favourite place to hide?
r|What was the first time you remember being really proud?
r|Who was your hero when you were growing up?
r|What's a mistake you made as a teenager you learned from?
r|What was your favourite magazine, comic or website as a kid?
r|What's a household rule you grew up with that you thought was strange?
r|What's a food your family always had at special occasions?
r|What was your first day at a new school or job like?
r|What did you used to argue about with your family?
r|What's the best thing you found as a child?
r|What's something you used to believe as a child that wasn't true?
r|What's your favourite photo of yourself from when you were young?
r|What was the first thing you remember winning?
r|What's a time you surprised yourself?
d|What makes someone a good listener?
d|What's the most important thing in a family?
d|How do you know when you need a break?
d|What's a boundary you've learned to set?
d|What would you like to learn from someone in this circle?
d|What's one thing you'd like the family to do more of?
d|What's one thing you'd like the family to do less of?
d|What do you think you'd be doing if you'd made one different choice?
d|What does being brave look like on an ordinary day?
d|What's a recent time you changed someone's day for the better?
d|What helps you get through a hard week?
d|Who do you think about when you hear the word 'home'?
d|What's a time you were wrong and glad to be corrected?
d|What do you do when you can't stop thinking about something?
d|What's an opinion of yours that's changed as you've grown?
d|What do you appreciate more now than you did a few years ago?
d|What's something difficult you'd like support with this month?
d|What does a good day look like for you this week?
d|What's a thing you'd like to try together with someone here?
d|What's a moment this year you'd like to remember?
d|What do you want more of in your life?
d|What do you want less of in your life?
d|What's something that makes you feel hopeful?
d|What's a fear you think lots of people share?
d|When do you feel most creative?
d|What's an act of kindness you still think about?
d|How do you know someone really cares about you?
d|What's the best way to cheer you up?
d|What's a worry that turned out to be nothing?
d|What do you think makes a good teacher?
d|What's something you've stuck with even when it was hard?
d|What's your idea of a perfect family day?
d|What's a skill you're proud of learning as an adult or teenager?
d|What's the best thing about our family?
d|What would you like more help with at home?
d|What would you like to thank someone here for?
d|Which song best describes you right now?
d|What's a question you'd love to ask an older relative?
d|What's a question you'd love to ask a younger relative?
d|What's something that feels like a big deal to you but might not to others?
d|What's a moment you felt you really belonged?
d|What's something you'd like to stop apologising for?
d|What's the best thing about being part of a group?
d|What's a habit you'd like to break?
d|What's something you're curious about right now?
d|What's a story you'd like the family to remember about you?
d|How would you describe yourself in three words?
d|How would your best friend describe you in three words?
d|What's the best surprise you've ever had?
d|What's a goal for this month, however small?
d|What's something that took you a long time to learn?
d|What's something you'd like to celebrate this week?
d|What's the kindest thing someone said to you recently?
d|What's a sign that you're having a good day?
d|What's a sign that you're having a bad day, so others can help?
d|What's something you've been putting off?
d|What do you think is the secret to happiness?
d|What's an everyday thing you're really good at?
d|What's a decision you're struggling with at the moment?
d|What do you wish you had more time for?
d|What's something you've noticed about yourself lately?
d|What's a ritual that helps you end the day well?
d|What do you do to make other people feel welcome?
d|What's a habit someone here has that you'd like to copy?
d|What's a lesson from a grandparent you'd like to keep?
d|What would make you feel more connected to the family?
d|What's a place you'd like to take someone here?
d|What's a conversation you'd like to have but haven't yet?
d|What do you think others misunderstand about your generation?
d|What do you admire about another generation in the family?
d|What's something you used to find hard that's easy now?
d|What's an achievement that nobody celebrated, but should have?
d|What's something you'd like to be braver about?
d|What's one way we could support each other better?
d|What's a thing you'd like to be asked about more?
d|What's the most useful thing you learned at school?
d|What's something you learned outside school that school never taught you?
d|What's your favourite thing about yourself?
d|What does a good friend do when you're struggling?
d|What would you like to say to someone you've lost touch with?
d|What's a small thing that makes you feel loved?
d|What's a part of your routine you'd never give up?
d|What do you think you'll miss most about this stage of life?
d|What would you like to do more of next year?
d|What makes you feel safe?
d|What's a hope you have for someone in this circle?
d|What's a moment of luck you've had?
d|What's a moment you were glad you spoke up?
d|What's a moment you were glad you stayed quiet?
d|What's a piece of art, music or writing that moved you?
d|What would your perfect retirement, or perfect future, look like?
d|What do you think is worth spending money on?
d|What do you think is a waste of money?
d|What's the best gift that didn't cost anything?
d|What's a small step you could take this week towards something big?
d|What's a family recipe or habit you'd like to keep alive?
d|What's something you'd like to hear about from someone here?
d|What would you like your life to look like in five years?
d|What makes you feel energised?
d|What makes you feel drained?
d|What's the best way to spend time with you?
d|What's something people often get wrong about you?
d|What's a role you play in the family that others might not notice?
d|What do you need more of this week?
d|What's one word for how you're feeling today, and why?
d|What's an idea you've had that you'd like to try?
d|What's something you'd like to apologise for?
d|What's a kindness you'd like to pay forward?
d|What's the best way to make up after an argument?
d|What do you do when someone you love is upset?
d|What's something you've learned about patience?
d|What's something you're more confident about than you were a year ago?
d|What's something you'd love to show someone here?
d|What's a memory you'd like to make this year?
d|What's a question you'd ask if you knew you'd get an honest answer?
d|What's the best compliment you could give yourself?
d|What does fairness mean to you?
d|What's something you've read or watched that changed how you see things?
d|What's a big question you think about sometimes?
d|What's a thing that makes you feel nostalgic?
d|What does it mean to be a good neighbour?
d|What does it mean to be a good brother, sister, parent or child?
d|What's something small you'd like to change about your days?
d|What part of your life feels most settled right now?
d|What part of your life feels most up in the air?
l|What's your favourite thing to have on toast?
l|Which crisp flavour is the best?
l|What's your favourite thing to do on a long car journey?
l|What's your favourite smell of a season?
l|What's the best song to wake up to?
l|What's your favourite thing to do with friends?
l|What's your favourite piece of clothing?
l|What's a city you'd love to live in?
l|What's your favourite way to relax in the evening?
l|What's the best thing on a roast dinner?
l|What's a sound that makes you happy?
l|What's your favourite thing to draw or doodle?
l|What's the best way to eat a potato?
l|Which film made you cry the most?
l|Which film made you laugh the most?
l|What's your favourite cereal?
l|What's a TV theme tune you can hum right now?
l|What's your favourite place to sit at home?
l|What's the best sandwich filling of all time?
l|What's your favourite thing about Christmas or your favourite festival?
l|What's a sport you'd like to be good at?
l|What's your favourite animal at the zoo or farm?
l|Which takeaway would you pick tonight?
l|What's your favourite smell of cooking from someone else's house?
l|What's the best thing to do on a hot day?
l|What's the best thing to do on a cold day?
l|What's your favourite way to get around: walk, bike, bus, train or car?
l|What's your favourite pudding at a restaurant?
l|What's your favourite kind of cake?
l|What's a band or singer you've loved for years?
l|What's a band or singer you've just discovered?
l|What's your favourite toy or game from any time in your life?
l|What's your favourite thing to watch with the family?
l|Which month is the best?
l|What's your favourite drink on a hot day?
l|What's your favourite thing to do at the seaside?
l|What's the best thing about your town?
l|What's your favourite way to eat eggs?
l|What's a place nearby you could visit again and again?
l|What's your favourite type of music to work or study to?
l|What's your favourite thing to see in spring?
l|What's your favourite thing about autumn?
l|What's the best picnic food?
l|What's your favourite thing to do at a fair or festival?
l|What's your favourite thing about your phone?
l|What's your favourite thing to buy in a supermarket?
l|What's a tune you whistle or hum without thinking?
l|What's a fictional pet you'd want?
l|What's your favourite thing to do before bed?
l|What's the best thing about Friday?
l|What's your favourite way to spend a bank holiday?
l|What's your favourite thing to find in a charity shop?
l|What's your favourite holiday souvenir?
l|What's a smell that makes you hungry?
l|Which character from a film or book would you want as a friend?
l|Which villain secretly has a point?
l|What's your favourite thing to dip a chip in?
l|What's a dessert you'd choose for your birthday?
l|What's your favourite game show?
l|What's a place you'd love to see snow?
l|What's the best present to receive in the post?
l|What's your favourite way to say hello?
l|What's your favourite park or green space?
l|What's your favourite smell in a garden?
l|What's the most comfortable thing you own?
l|What's the most fun you've had on a holiday?
l|What's your favourite thing to order at a café?
l|What's your favourite kind of soup?
l|What's your favourite thing about the place you grew up?
l|What's the best thing you've made with your hands?
w|Would you rather be a famous painter or a famous poet?
w|Would you rather have a garden with chickens or a pond with ducks?
w|Would you rather always have to sing or always have to dance?
w|Would you rather have a home on the beach or in the woods?
w|Would you rather have a car that flies or a car that drives itself?
w|Would you rather be able to stop time or rewind it ten seconds?
w|Would you rather have no homework or no chores, ever?
w|Would you rather eat a slug for £1,000 or keep your dignity?
w|Would you rather spend a day as a cat or a dog?
w|Would you rather find a lost treasure or a lost city?
w|Would you rather go to the moon or the bottom of the sea?
w|Would you rather have a talking car or a talking fridge?
w|Would you rather play in a band or in a football team?
w|Would you rather be the best cook in the family or the best at games?
w|Would you rather have no birthdays or no holidays?
w|Would you rather be a chef in a famous restaurant or own a tiny bakery?
w|Would you rather know every song lyric or every film quote?
w|Would you rather have a bath or a shower?
w|Would you rather eat breakfast in bed or dinner on a rooftop?
w|Would you rather go back in time to meet a dinosaur or forward to meet a robot?
w|Would you rather have a giant library or a giant games room?
w|Would you rather be able to draw anything or build anything?
w|Would you rather live on a farm or in a lighthouse?
w|Would you rather have a family band or a family sports team?
w|Would you rather do a parachute jump or a deep-sea dive?
w|Would you rather have a snow day or a sunny day off?
w|Would you rather be known for kindness or cleverness?
w|Would you rather have a hot tub or a sauna?
w|Would you rather lose your keys or your wallet?
w|Would you rather paint the house or clean the whole garden?
h|If you could make everyone laugh at one joke, what would it be?
h|If you had to teach a class tomorrow, what would it be about?
h|If you could change your name, what would you choose?
h|If you could be the best in the world at one game, which one?
h|If you were a colour, which would you be?
h|If you could wake up with one new talent, what would it be?
h|If you had to live in a film for a week, which one?
h|If you could plan the menu for a family feast, what's on it?
h|If you could ask your pet or a pet one question, what would it be?
h|If you could build anything out of Lego, what would it be?
h|If you could fill a swimming pool with anything, what would it be?
h|If you had to pick a motto for the family, what would it be?
h|If you could make one day last forever, which day?
h|If you could add one animal to your garden, what would it be?
h|If you could pick the music for every room you walk into, what would play?
h|If you could make a law to make people kinder, what would it be?
h|If you could wear only one outfit forever, what would it be?
h|If you wrote a song about the family, what would the chorus say?
h|If you could visit any planet, which one?
h|If you were a tree, which tree would you be?
h|If you could talk to one plant, what would you say?
h|If you could live in one video game world, which?
h|If you had a robot double, what would you send it to do?
h|If you were a cartoon, who would draw you?
h|If you could create a new sport, what would the rules be?
h|If you could spend a day in a museum after hours, which one?
h|If you could make the family a coat of arms, what would be on it?
h|If you had to describe our family as a meal, what would it be?
h|If you could only use five words a day, which five?
h|If you could have one wish granted for someone else, what would it be?
m|Is it okay to keep a secret if someone asks you to, even if it worries you?
m|Should you tell someone if you don't like their haircut?
m|Is it fair to give a younger sibling an easier time?
m|Would you take the blame for a friend?
m|Is it right to choose a job for the money or for passion?
m|Should you tell your parents everything?
m|Is it okay to spend more on yourself than on gifts for others?
m|Should you always finish what you start?
m|Is it okay to be late if you let people know?
m|Would you rather be right or keep the peace?
m|Is it okay to complain at a restaurant?
m|Should you help someone who was once unkind to you?
m|Is it okay to not want to share your things?
m|Should people stay friends with exes?
m|Is it wrong to want to win at everything?
m|Should grown-ups get pocket money too?
m|Is it okay to say no to helping a friend move house?
m|Should you tell a friend a hard truth by message or face to face?
m|Is it ever okay to skip a family event?
m|Is it okay to admit you're not enjoying a present someone gave you?
r|What's the best present you received as a child?
r|What's the first time you remember seeing the sea?
r|What was your favourite song the year you turned sixteen?
r|What's a mess you made as a child that you remember?
r|What did you used to do on long summer holidays?
r|What's a time you were really brave as a child?
r|What did you think the future would look like when you were young?
r|What's a song a parent or grandparent always sang?
r|What's the first time you cooked for other people?
r|What was your first car, bike or scooter?
r|What's a time you got told off and it wasn't your fault?
r|What's a time you were the hero of the day?
r|What did you have in your school bag?
r|What's the strangest thing you believed as a child?
r|What was your favourite after-school snack?
r|What's the best joke you remember from childhood?
r|What's a smell that reminds you of school?
r|What was your first holiday without your parents?
r|What's a favourite family outing you remember?
r|What's a time you laughed at the wrong moment?
d|What's a thing you do that you hope someone here notices?
d|What's a recent thing that made you feel old, or young?
d|What's a goal you'd like help keeping?
d|What's a promise you'd like to make to yourself?
d|What does a cosy evening at home look like for you?
d|What's the best thing about being you?
d|What's a kind thing you could do for someone here this week?
d|What do you think makes a home happy?
d|What's a habit that makes your mornings easier?
d|What's an old-fashioned thing you think we should bring back?
d|What's a modern thing you think is genuinely brilliant?
d|What's a talent you'd like to develop over the next year?
d|What's something that felt impossible once but you did anyway?
d|What's the best advice you'd give someone starting school or a new job?
d|What do you think makes a celebration special?
d|What's a memory that makes you proud of the family?
d|How do you like people to tell you bad news?
d|What's one thing you'd like to understand about someone here?
d|What's a skill you think everyone should have?
d|What's a moment when you knew you'd made the right choice?
d|What's something you need to hear today?
d|What's an unusual thing that relaxes you?
d|What's something you'd like to do but feel shy about?
d|What's a mistake you see people make often?
d|What's a goal you've achieved that you once doubted?
d|What's the most valuable thing you own that isn't worth much money?
d|What do you think you'd be like as a grandparent, or what are you like as one?
d|What's something you'd do differently if you started this year again?
d|What's something you've learned from a pet or an animal?
d|What does respect look like to you?
d|What's a way you've grown this year?
d|What would make you feel more relaxed at home?
d|What's a fear that holds you back?
d|What's a thing you used to love that you'd like to rediscover?
d|What's something you've never told anyone here, that you're happy to share?
d|What's a recent day you'd give ten out of ten?
d|What's something everyone should experience at least once?
d|What do you do when you need to make a big decision?
d|What's something that feels like a little adventure to you?
d|What's the best thing someone here has taught you?
d|What's something you'd like to give more time to?
d|What's an issue you care deeply about?
d|What do you think the world will be like when the youngest of us is grown up?
d|What's something you'd like to ask the oldest person in the family?
d|What's a favourite thing someone here cooks?
d|What would you like to celebrate more as a family?
d|What's an argument you're glad you lost?
d|What's a lesson a film or book taught you?
d|What's the most important quality in a leader?
d|What's something that makes you feel competent?
d|What's a small thing you do that makes the house run better?
d|What's something you hope people say about you when you're not there?
d|What's one thing you'd like to do before the end of the year?
d|What's something you'd like to tell your future self?
d|What's a reason you're glad today happened?
d|What's a moment you felt truly listened to?
d|What's something you wish was taught in schools?
d|What's a small thing that would make a big difference to your week?
d|What's a moment you felt part of something bigger?
d|What's something you've accepted about yourself?
d|What's something you'd like to stop worrying about?
d|What's something you'd love to be asked to help with?
d|What's a recent time you stepped out of your comfort zone?
d|What's the best thing about the people you spend most time with?
d|What's something that makes you feel lucky?
d|What's a favourite thing to talk about?
d|What's a topic you could talk about for an hour?
d|What's a topic you'd rather never talk about?
d|What's a simple pleasure you'd never give up?
d|What's the most thoughtful thing someone has done for you?
m|Would you want to know your future if you couldn't change it?
m|Is it okay to tell a friend they've hurt your feelings?
m|Should siblings always take each other's side?
m|Is it better to save money or spend it on experiences?
m|Should you go to a party you don't want to go to because you promised?
m|Is it fair to expect family to always forgive?
m|Is it okay to quit something you've committed to?
m|Should you say sorry first even if it wasn't your fault?
m|Is it okay to take the last biscuit without asking?
m|Should family members pay each other back?
m|Is it okay to love one pet more than another?
m|Should you tell a child the truth about everything?
m|Is it ever kind to be blunt?
m|Should you always invite everyone in a group?
m|Is it wrong to want time away from your family?
w|Would you rather have a family holiday in a cabin or on a cruise?
w|Would you rather do a family quiz or a family sports day?
w|Would you rather cook a meal for the family or wash up afterwards?
w|Would you rather plan the holiday or just turn up?
w|Would you rather have a movie night or a games night?
w|Would you rather live next door to family or a short drive away?
w|Would you rather have a big birthday party or a quiet dinner?
w|Would you rather get a handwritten letter or a surprise visit?
w|Would you rather go on a walk or a bike ride?
w|Would you rather be the family's chef or the family's DJ?
w|Would you rather have a picnic in the rain or a barbecue in the cold?
w|Would you rather know your family's secrets or keep your own?
w|Would you rather have the family over for dinner or go out together?
w|Would you rather spend a day without speaking or a day without your phone?
w|Would you rather tidy your room or tidy the kitchen?
h|If our family were a TV show, what kind of show would it be?
h|If you could give everyone here a superpower, what would each get?
h|If you could take the family anywhere for a day, where?
h|If you could add one new family tradition, what would it be?
h|If our family had a mascot, what animal would it be?
h|If you could have one dinner guest join the family, who?
h|If we made a family film, who would play you?
h|If you could make one meal appear every Sunday, what would it be?
h|If you could switch jobs with someone here for a week, who?
h|If our family had a theme song, what would it be?
h|If you were in charge of a family day out, what would we do?
h|If you could ask any family member from history one question, what would it be?
h|If you could relive one family holiday, which one?
h|If you could build the family a holiday home anywhere, where?
h|If we started a family business, what would it be?
l|What's a kitchen gadget you love?
l|What's your favourite thing to do in the bath?
l|What's your favourite sound in nature?
l|What's your favourite kind of sweet?
l|What's your favourite thing to do in a new town?
l|What's the best thing about a lie-in?
l|What's your favourite kind of shop?
l|What's a game on your phone you enjoy?
l|What's your favourite thing to spot on a walk?
l|What's your favourite fairy tale or legend?
l|What's the best thing about summer evenings?
l|What's a smell that means summer to you?
l|What's your favourite pancake topping?
l|What's your favourite thing to read on holiday?
l|What's your favourite place to watch the sunset?
l|What's your favourite thing to bring to a party?
l|What's your favourite toast topping that others think is odd?
l|What's your favourite kind of hat, if any?
l|What's a TV advert that makes you smile?
l|What's your favourite thing about a fresh notebook?
l|What's your favourite festival food?
l|What's the best thing to have in a packed lunch?
l|What's your favourite cheese?
l|What's your favourite thing to do in a museum?
l|What's your favourite constellation, planet or thing in space?
l|What's the most fun you've had in water?
l|What's your favourite mug and why?
l|What's your favourite kind of bread?
l|What's your favourite thing to grow, or would like to?
l|What's a favourite saying or quote of yours?
r|What's a memory of a big storm or snowfall?
r|What's a time you surprised someone?
r|What's the first thing you remember being really good at?
r|What was your favourite game on a computer or console when you were young?
r|What's a memory from a wedding or big party?
r|What was the first time you stayed up all night?
r|What's a favourite childhood smell from the kitchen?
r|What's a memory of a pet that makes you smile?
r|What was your favourite place to play outside?
r|What's the first grown-up thing you bought?
r|What's a memory of a long journey as a child?
r|What did your family do on Sunday afternoons?
r|What's a time you had to be really patient as a child?
r|What's a story your family always tells about you?
r|What's a time you made someone really proud?
l|What's your favourite thing about Saturday mornings?
l|What's your favourite thing to snack on at the cinema?
l|What's your favourite thing to look at in a shop window?
l|What's the best thing about your favourite chair?
l|What's your favourite kind of nut, or are you a no-nuts person?
l|What's a smell that reminds you of someone you love?
l|What's the best thing to eat when you're poorly?
l|What's the best thing to do when you're poorly?
l|What's your favourite way to spend an hour alone?
l|What's your favourite thing about birthdays, yours or others'?
d|What's the most useful mistake you've ever made?
d|What do you think is the hardest age to be?
d|What do you think is the best age to be?
d|What's something you'd like to understand about how someone here feels?
d|What's a small change that improved your life?
d|What does being a good loser look like?
d|What does being a good winner look like?
d|What's a goal you have for your health?
d|What's a goal you have for your friendships?
d|What's a thing you'd like to make time for every week?
d|What's the best thing you've learned from a failure?
d|What's an opinion you're happy to change if someone shows you you're wrong?
d|What's a time you felt really trusted?
d|What makes you trust someone?
d|What's something you'd keep even if the house was on fire, after people and pets?
d|What's something you'd like to say to the family as a whole?
d|What's something you'd like the family to know you're working on?
d|What's a part of your day you'd like to share more with others?
d|What's a reason to be kind to yourself today?
d|What's a place where you feel completely at peace?
m|Is it okay to keep a friendship going out of habit?
m|Should you always tell someone if they've made a mistake?
m|Is it okay to keep a lost pet you've grown to love?
m|Should you give your seat to anyone who asks?
m|Is honesty always the best policy in a family?
m|Would you report a neighbour for breaking a small rule?
m|Should you forgive and forget, or forgive and remember?
m|Is it okay to keep your opinions to yourself to avoid a row?
m|Should young people be allowed to vote at sixteen?
m|Is it okay to stop being friends with someone without explaining?
w|Would you rather have a fancy dinner or a fish and chip supper by the sea?
w|Would you rather have a talent show or a quiz night?
w|Would you rather grow your own vegetables or keep bees?
w|Would you rather know sign language or Morse code?
w|Would you rather write with your feet or eat with chopsticks forever?
w|Would you rather be able to smell colours or taste sounds?
w|Would you rather discover a new animal or a new planet?
w|Would you rather have a day of total silence or a day of non-stop music?
w|Would you rather be a librarian or a lighthouse keeper?
w|Would you rather live in the year 1900 or the year 2100?
h|If you could make a documentary about anything, what would it be?
h|If you could turn any hobby into a job, which one?
h|If you could give one piece of advice to the whole world, what would it be?
h|If you could make one thing free for everyone, what would it be?
h|If you could open a holiday camp, what would the activities be?
h|If you could be a judge on any TV contest, which one?
h|If you could learn the secret recipe of any food, which?
h|If you could invent a new holiday treat, what would it taste like?
h|If you could have one conversation with an animal from history, which?
h|If your life were a book, what would this chapter be called?
r|What's the first time you remember being in a newspaper, on stage or on camera?
r|What's a time you helped someone and it mattered?
r|What did you used to do on rainy days as a child?
r|What's a song from a family car journey you can't forget?
r|What was your favourite thing to do with a grandparent or older relative?
r|What's a time you won something unexpected?
r|What's a time something went hilariously wrong at a family event?
r|What did your first home of your own, or first room of your own, look like?
r|What's a time you felt really grown-up as a child?
r|What's a memory of a teacher who believed in you?`.split('\n');
