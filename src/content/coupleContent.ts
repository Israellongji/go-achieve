import type {
  CouplePlannerDay,
  CoupleWeeklyRecap,
  DailyQuizQuestion,
  PlannerThemeKey,
  QuizCategory,
} from '../types';

// ---------------------------------------------------------------------------
// Deterministic daily PRNG so both spouses ALWAYS get the same daily content
// ---------------------------------------------------------------------------
export function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const rng = mulberry32(hashSeed(seed));
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ---------------------------------------------------------------------------
// Daily Couple Quiz (5 random questions each day, identical for both spouses)
// ---------------------------------------------------------------------------
export const QUIZ_CATEGORY_META: Record<QuizCategory, { label: string; emoji: string }> = {
  fun: { label: 'Fun', emoji: '😄' },
  know_me: { label: 'Our Vibe', emoji: '💞' },
  would_you_rather: { label: 'Would You Rather', emoji: '🤔' },
  love_style: { label: 'Love Style', emoji: '💛' },
};

export const DAILY_QUIZ_BANK: DailyQuizQuestion[] = [
  { id: 'q01', category: 'would_you_rather', prompt: 'Perfect Saturday morning?', options: ['Sleep in & pancakes', 'Early walk & coffee', 'Big breakfast out', 'Spontaneous road trip'] },
  { id: 'q02', category: 'love_style', prompt: 'Which gesture makes you feel most loved after a long day?', options: ['A long tight hug', 'Hearing "I’m proud of you"', 'Taking a chore off my plate', 'Uninterrupted hangout time'] },
  { id: 'q03', category: 'fun', prompt: 'Pick our ideal Friday game night winner!', options: ['Board game battle', 'Card game showdown', 'Trivia / quiz night', 'Co-op video game'] },
  { id: 'q04', category: 'know_me', prompt: 'If we got a surprise free weekend, where should we go?', options: ['Cozy beach stay', 'Quiet mountain cabin', 'Fun city food tour', 'Staycation at home'] },
  { id: 'q05', category: 'would_you_rather', prompt: 'Movie night snack champion?', options: ['Buttered popcorn', 'Ice cream tub', 'Spicy chips & dip', 'Pizza right on the couch'] },
  { id: 'q06', category: 'love_style', prompt: 'Best surprise from your spouse?', options: ['A sweet random text', 'A favorite snack brought home', 'A planned surprise date', 'A handwritten love note'] },
  { id: 'q07', category: 'fun', prompt: 'If we started a YouTube channel together, it would be about:', options: ['Cooking & food reviews', 'Travel vlogs', 'Comedy & life stories', 'Daily habits & growth'] },
  { id: 'q08', category: 'would_you_rather', prompt: 'Would you rather have:', options: ['An extra hour every morning', 'An extra hour every night', 'One extra Sunday a week', 'Two extra weeks of holiday'] },
  { id: 'q09', category: 'know_me', prompt: 'Who takes longer to get ready before going out?', options: ['Definitely me', 'Definitely my spouse', 'Exact tie', 'Depends on the event!'] },
  { id: 'q10', category: 'love_style', prompt: 'When something exciting happens, what do we do first?', options: ['Celebrate with a treat', 'Call/text each other ASAP', 'Pray a thank-you prayer', 'Write it in our wins list'] },
  { id: 'q11', category: 'fun', prompt: 'Our dream pet (real or imaginary)?', options: ['Playful golden puppy', 'Chill fluffy cat', 'No pets — more plants!', 'Both dog and cat'] },
  { id: 'q12', category: 'would_you_rather', prompt: 'Cook together or order in?', options: ['Cook something fun together', 'Order from our fave spot', 'Take turns surprising', 'Street food adventure!'] },
  { id: 'q13', category: 'know_me', prompt: 'Which season matches our couple energy best?', options: ['Sunny summer', 'Cozy rainy season', 'Fresh spring', 'Festive winter'] },
  { id: 'q14', category: 'love_style', prompt: 'Favorite way to reconnect when busy?', options: ['15-min phone-free tea/coffee', 'Evening walk holding hands', 'Shared prayer before sleep', 'Quick laugh over memes'] },
  { id: 'q15', category: 'fun', prompt: 'Pick our couple superpower!', options: ['Teleport anywhere for dinner', 'Pause time for extra naps', 'Instant clean house', 'Unlimited travel miles'] },
  { id: 'q16', category: 'would_you_rather', prompt: 'Best date-night soundtrack?', options: ['Old-school classics', 'Chill R&B / acoustic', 'Upbeat dance hits', 'Praise & worship'] },
  { id: 'q17', category: 'know_me', prompt: 'First thing we should buy if we won a small prize?', options: ['A fun trip together', 'Upgrade our home space', 'Save/invest most of it', 'Bless someone in need'] },
  { id: 'q18', category: 'fun', prompt: 'Who is more likely to lose their keys or phone?', options: ['Me, no doubt', 'My spouse, 100%', 'Both of us weekly', 'Neither — we’re pros!'] },
  { id: 'q19', category: 'love_style', prompt: 'Most comforting thing to hear during stress?', options: ['"We’ll figure this out together"', '"Let’s pray about it right now"', '"Go rest, I’ve got this"', '"Tell me everything, I’m listening"'] },
  { id: 'q20', category: 'would_you_rather', prompt: 'Road trip DJ rules?', options: ['Driver picks', 'Passenger picks', 'Alternate every song', 'Make one joint playlist'] },
  { id: 'q21', category: 'know_me', prompt: 'Favorite time of day together?', options: ['Early morning peace', 'Lunch break check-in', 'Dinner table laughs', 'Late-night deep talks'] },
  { id: 'q22', category: 'fun', prompt: 'Pick a fun hobby for us to try next month:', options: ['Pottery or painting', 'Dancing lessons', 'Baking from scratch', 'Tennis or badminton'] },
  { id: 'q23', category: 'would_you_rather', prompt: 'For our anniversary: big party or just us two?', options: ['Just us two, quiet & sweet', 'Small dinner with close ones', 'Weekend getaway', 'Recreate our first date'] },
  { id: 'q24', category: 'love_style', prompt: 'What makes a Sunday feel complete?', options: ['Service & prayer together', 'A delicious family lunch', 'An afternoon nap', 'Planning the week calmly'] },
  { id: 'q25', category: 'fun', prompt: 'Who is the better cook right now?', options: ['Me (humble flex)', 'My spouse (chef status)', 'We specialize in different dishes', 'Team takeout wins'] },
  { id: 'q26', category: 'know_me', prompt: 'Best way to settle where to eat?', options: ['Take turns choosing', 'Spin a random wheel', '3-2-1 countdown method', 'Whoever is hungrier wins'] },
  { id: 'q27', category: 'would_you_rather', prompt: 'Sunrise or sunset together?', options: ['Sunrise with warm tea', 'Sunset on a rooftop', 'Stargazing at midnight', 'All three in one day'] },
  { id: 'q28', category: 'love_style', prompt: 'Which compliment hits your heart the hardest?', options: ['"You make our home peaceful"', '"I admire how hard you work"', '"You always make me laugh"', '"I’m so grateful I married you"'] },
  { id: 'q29', category: 'fun', prompt: 'If we were characters in a rom-com, it would be:', options: ['Hilarious comedy', 'Cozy small-town story', 'Epic travel adventure', 'Heartwarming classic'] },
  { id: 'q30', category: 'know_me', prompt: 'Ideal room temperature at bedtime?', options: ['Ice cold + thick blanket', 'Cool & breezy', 'Warm & cozy', 'Whatever keeps us cuddling'] },
  { id: 'q31', category: 'would_you_rather', prompt: 'Breakfast for dinner or dinner for breakfast?', options: ['Pancakes at 8 PM!', 'Jollof/rice at 8 AM!', 'Both sound amazing', 'Keep meals normal please'] },
  { id: 'q32', category: 'love_style', prompt: 'Best gift budget rule for us?', options: ['Thoughtful & handmade', 'Experiences over things', 'One big surprise item', 'Wishlists so we nail it'] },
  { id: 'q33', category: 'fun', prompt: 'Who wins at laughing first during a serious moment?', options: ['Me instantly', 'My spouse instantly', 'We both break together', 'Poker-face champions'] },
  { id: 'q34', category: 'know_me', prompt: 'Dream home must-have?', options: ['Big welcoming kitchen', 'Cozy reading/prayer nook', 'Garden or balcony view', 'Home gym / game room'] },
  { id: 'q35', category: 'would_you_rather', prompt: 'Go back to relive one day or peek 10 years ahead?', options: ['Relive our best day', 'Peek 10 years ahead', 'Stay right here & enjoy now', 'Can we do both?'] },
  { id: 'q36', category: 'love_style', prompt: 'How do you like apologies most?', options: ['Clear words + hug', 'Acknowledging what hurt', 'Small peace offering + talk', 'Praying & resetting together'] },
  { id: 'q37', category: 'fun', prompt: 'First chore you would happily delegate to a robot?', options: ['Laundry & folding', 'Dishes forever', 'Mopping & dusting', 'Grocery errands'] },
  { id: 'q38', category: 'know_me', prompt: 'What dessert can we never say no to?', options: ['Chocolate cake', 'Ice cream / gelato', 'Warm pastries / doughnuts', 'Fresh fruit & yogurt'] },
  { id: 'q39', category: 'would_you_rather', prompt: 'Take lots of photos or stay totally offline on dates?', options: ['2 quick pics then phones away', 'Capture everything!', 'Totally phone-free zone', 'One candid at the end'] },
  { id: 'q40', category: 'love_style', prompt: 'What builds trust fastest for us?', options: ['Keeping small promises', 'Open & honest check-ins', 'Listening without fixing', 'Praying & dreaming as one'] },
  { id: 'q41', category: 'fun', prompt: 'Pick our signature couple greeting:', options: ['Big bear hug', 'Forehead kiss', 'Secret handshake', 'High-five + laugh'] },
  { id: 'q42', category: 'know_me', prompt: 'Who is the bigger planner?', options: ['Me — spreadsheets & lists!', 'My spouse — always organized', 'We balance each other', 'Both winging it joyfully'] },
  { id: 'q43', category: 'would_you_rather', prompt: 'Morning workout or evening walk together?', options: ['Morning workout boost', 'Sunset walk & chat', 'Weekend hike only', 'Dance party in the kitchen'] },
  { id: 'q44', category: 'love_style', prompt: 'When we disagree, what helps reset the mood?', options: ['Taking a 10-min breather', 'Holding hands while talking', 'A gentle joke to soften tension', 'Speaking gratitude first'] },
  { id: 'q45', category: 'fun', prompt: 'Best surprise coffee/drink order?', options: ['Iced latte', 'Hot chocolate', 'Spiced tea / chai', 'Fresh fruit smoothie'] },
];

export function getDailyQuizQuestions(coupleId: string, dateStr: string): DailyQuizQuestion[] {
  return seededShuffle(DAILY_QUIZ_BANK, `quiz:${coupleId}:${dateStr}`).slice(0, 5);
}

// ---------------------------------------------------------------------------
// Ask Each Other Question Templates
// ---------------------------------------------------------------------------
export interface AskTemplate {
  id: string;
  category: 'Favorites' | 'Memories' | 'Dreams' | 'Quirks' | 'Heart & Faith';
  prompt: string;
}

export const ASK_CATEGORIES: AskTemplate['category'][] = [
  'Favorites',
  'Memories',
  'Dreams',
  'Quirks',
  'Heart & Faith',
];

export const ASK_QUESTION_TEMPLATES: AskTemplate[] = [
  { id: 'a01', category: 'Favorites', prompt: 'What is my absolute favorite comfort meal?' },
  { id: 'a02', category: 'Favorites', prompt: 'What drink do I order almost every single time?' },
  { id: 'a03', category: 'Favorites', prompt: 'What song always puts me in a great mood?' },
  { id: 'a04', category: 'Favorites', prompt: 'What is my go-to movie or series to rewatch?' },
  { id: 'a05', category: 'Favorites', prompt: 'What snack makes my eyes light up?' },
  { id: 'a06', category: 'Favorites', prompt: 'What is my favorite color to wear?' },
  { id: 'a07', category: 'Favorites', prompt: 'Which restaurant or spot is my #1 treat place?' },
  { id: 'a08', category: 'Favorites', prompt: 'What is my favorite way to spend a quiet hour?' },
  { id: 'a09', category: 'Memories', prompt: 'What did I wear on our first date?' },
  { id: 'a10', category: 'Memories', prompt: 'What is my favorite trip or outing we’ve taken together?' },
  { id: 'a11', category: 'Memories', prompt: 'What moment made me laugh the hardest with you?' },
  { id: 'a12', category: 'Memories', prompt: 'What small thing did you do early on that won me over?' },
  { id: 'a13', category: 'Memories', prompt: 'What is a childhood memory I love telling?' },
  { id: 'a14', category: 'Memories', prompt: 'What was my favorite part of our wedding or proposal?' },
  { id: 'a15', category: 'Memories', prompt: 'Where were we when we took our favorite photo?' },
  { id: 'a16', category: 'Dreams', prompt: 'What is the #1 country or city on my bucket list?' },
  { id: 'a17', category: 'Dreams', prompt: 'What skill or hobby do I really want to learn next?' },
  { id: 'a18', category: 'Dreams', prompt: 'What does my dream Saturday 5 years from now look like?' },
  { id: 'a19', category: 'Dreams', prompt: 'What big personal goal am I most excited about this year?' },
  { id: 'a20', category: 'Dreams', prompt: 'If money were no object, what would I gift us first?' },
  { id: 'a21', category: 'Dreams', prompt: 'What kind of home vibe makes me happiest?' },
  { id: 'a22', category: 'Dreams', prompt: 'One tradition I hope our family always keeps?' },
  { id: 'a23', category: 'Quirks', prompt: 'What tiny thing instantly annoys or distracts me?' },
  { id: 'a24', category: 'Quirks', prompt: 'What is my most used catchphrase or text emoji?' },
  { id: 'a25', category: 'Quirks', prompt: 'Am I secretly more of a morning bird or night owl?' },
  { id: 'a26', category: 'Quirks', prompt: 'What chore do I secretly dread the most?' },
  { id: 'a27', category: 'Quirks', prompt: 'What do I always forget to pack for a trip?' },
  { id: 'a28', category: 'Quirks', prompt: 'What is my weirdest comfort habit?' },
  { id: 'a29', category: 'Heart & Faith', prompt: 'What verse, quote, or mantra encourages me most?' },
  { id: 'a30', category: 'Heart & Faith', prompt: 'What makes me feel most deeply appreciated by you?' },
  { id: 'a31', category: 'Heart & Faith', prompt: 'What is one thing I’m praying for right now?' },
  { id: 'a32', category: 'Heart & Faith', prompt: 'When I feel overwhelmed, what helps me feel safe and calm?' },
  { id: 'a33', category: 'Heart & Faith', prompt: 'What quality in you am I most grateful for?' },
  { id: 'a34', category: 'Heart & Faith', prompt: 'What is my love language in one sentence?' },
  { id: 'a35', category: 'Heart & Faith', prompt: 'How can you best support my growth this month?' },
  { id: 'a36', category: 'Heart & Faith', prompt: 'What answered prayer from our past still amazes me?' },
];

// ---------------------------------------------------------------------------
// Daily Discussion Topics
// ---------------------------------------------------------------------------
export interface DailyTopicItem {
  id: string;
  category: string;
  prompt: string;
  followUps: [string, string];
}

export const DAILY_TOPIC_BANK: DailyTopicItem[] = [
  { id: 't01', category: 'Gratitude', prompt: 'What small thing did your spouse do this week that made you smile?', followUps: ['How can we do more of that?', 'What made it feel special?'] },
  { id: 't02', category: 'Dreams', prompt: 'If we could design one unforgettable adventure this year, what would it be?', followUps: ['What’s one tiny first step to plan it?', 'Who or what would make it extra fun?'] },
  { id: 't03', category: 'Check-In', prompt: 'On a scale of 1–10, how is your energy right now — and how can I help?', followUps: ['What is draining you most this week?', 'What gives you instant peace or joy?'] },
  { id: 't04', category: 'Memories', prompt: 'What is a favorite memory of us laughing until we cried?', followUps: ['What inside jokes should we bring back?', 'What’s a photo from that season we love?'] },
  { id: 't05', category: 'Growth', prompt: 'What is one habit we’d love to build together over the next 30 days?', followUps: ['What time of day works best?', 'How will we celebrate completing Week 1?'] },
  { id: 't06', category: 'Faith & Purpose', prompt: 'Where did you feel most thankful or encouraged lately?', followUps: ['What should we thank God for tonight?', 'How can we encourage someone else this week?'] },
  { id: 't07', category: 'Money & Goals', prompt: 'What financial win or smart move are we proudest of recently?', followUps: ['What’s our next mini savings target?', 'One guilt-free treat to budget for?'] },
  { id: 't08', category: 'Fun', prompt: 'If we had to cook a 3-course meal from scratch together, what’s on the menu?', followUps: ['Who handles dessert?', 'What music plays while we cook?'] },
  { id: 't09', category: 'Love', prompt: 'What made you feel most seen and understood by me recently?', followUps: ['When do you most crave quality time?', 'What can I do differently on busy days?'] },
  { id: 't10', category: 'Home', prompt: 'What is one small change that would make our home feel even cozier?', followUps: ['Could we tackle it together this weekend?', 'What space brings us the most calm?'] },
  { id: 't11', category: 'Teamwork', prompt: 'Which daily chore or errand feels heaviest right now?', followUps: ['Can we swap or team up on it?', 'How can we make it more fun (music/podcast)?'] },
  { id: 't12', category: 'Dreams', prompt: 'Five years from now, what do you hope people feel when they visit our home?', followUps: ['What value do we want to be known for?', 'What small habit today plants that seed?'] },
  { id: 't13', category: 'Fun', prompt: 'What new game, date spot, or activity should we try on our next free night?', followUps: ['Indoors or outdoors?', 'Do we invite friends or keep it just us?'] },
  { id: 't14', category: 'Check-In', prompt: 'Is there anything weighing on your heart that you haven’t shared yet?', followUps: ['Do you want advice, a hug, or prayer?', 'How can I stand with you tomorrow?'] },
  { id: 't15', category: 'Gratitude', prompt: 'What strength of mine do you admire most right now?', followUps: ['When did you see it shine recently?', 'How do our strengths balance each other?'] },
  { id: 't16', category: 'Rest', prompt: 'What does true rest look like for each of us?', followUps: ['How can we protect one restful block this week?', 'What screens/noise should we pause?'] },
  { id: 't17', category: 'Family', prompt: 'What family tradition do we want to cherish or start this year?', followUps: ['What makes holidays memorable for you?', 'How can we keep Sundays special?'] },
  { id: 't18', category: 'Growth', prompt: 'What book, sermon, podcast, or idea challenged you in a good way lately?', followUps: ['What takeaway stuck with you?', 'How does it apply to our week?'] },
  { id: 't19', category: 'Love', prompt: 'What’s a compliment I gave you that you still remember?', followUps: ['What word of encouragement do you need today?', 'What’s one thing you’re proud of yourself for?'] },
  { id: 't20', category: 'Fun', prompt: 'If we could magically teleport for dinner tonight, where are we landing?', followUps: ['What are we ordering?', 'Where do we walk afterward?'] },
  { id: 't21', category: 'Faith & Purpose', prompt: 'What is one area where we want to trust God more boldly this month?', followUps: ['What worries can we hand over together?', 'How can we keep praying about it?'] },
  { id: 't22', category: 'Memories', prompt: 'When did you first realize we were a really great team?', followUps: ['What hard season made us stronger?', 'What lesson from that time still guides us?'] },
  { id: 't23', category: 'Check-In', prompt: 'What are the top 2 things that would make next week feel like a win?', followUps: ['What can wait until next month?', 'Where can we cheer each other on?'] },
  { id: 't24', category: 'Generosity', prompt: 'Who in our lives could use a kind word, meal, or surprise blessing?', followUps: ['When can we reach out to them?', 'How can we pray for them together?'] },
  { id: 't25', category: 'Dreams', prompt: 'What’s one hobby you loved as a kid that would be fun to revisit?', followUps: ['Can we do a mini version together?', 'What creative project excites you lately?'] },
  { id: 't26', category: 'Love', prompt: 'How do you prefer to reconnect after a tough or tiring day?', followUps: ['Quiet time first or immediate hug?', 'What question feels best to ask?'] },
  { id: 't27', category: 'Health', prompt: 'How are our sleep, movement, and water habits feeling this week?', followUps: ['Want to be accountability buddies on one goal?', 'What fun walk or workout sounds good?'] },
  { id: 't28', category: 'Gratitude', prompt: 'What unexpected blessing surprised us recently?', followUps: ['Should we log it in Couple Wins?', 'How can we pause to celebrate it?'] },
  { id: 't29', category: 'Communication', prompt: 'What helps you feel safest when we talk through a disagreement?', followUps: ['What tone or phrase brings peace fastest?', 'How can we end tough talks gently?'] },
  { id: 't30', category: 'Fun', prompt: 'Pick one silly thing we should add to our couple bucket list!', followUps: ['When could we actually pull it off?', 'Who takes the lead planning it?'] },
];

export function getDailyTopic(coupleId: string, dateStr: string): DailyTopicItem {
  const idx = hashSeed(`topic:${coupleId}:${dateStr}`) % DAILY_TOPIC_BANK.length;
  return DAILY_TOPIC_BANK[idx];
}

// ---------------------------------------------------------------------------
// Prayer & Gratitude Prompts (for Prayer & Reflection days and anytime)
// ---------------------------------------------------------------------------
export const COUPLE_PRAYER_PROMPTS: string[] = [
  'Thank God for one specific moment you laughed together this week — then pray for joyful energy in the week ahead.',
  'Hold hands and take turns finishing: "Lord, thank You for my spouse because..." (3 things each!).',
  'Pray a blessing of peace, focus, and surprising favor over each other’s work and personal goals tomorrow.',
  'Pray for one friend or family member who needs encouragement — then text them a quick kind note after!',
  'Ask for wisdom in your next big decision, and thank God for every answered prayer already behind you.',
  'Pray for patience, kindness, and quick forgiveness so your home stays filled with warmth and laughter.',
  'Lift up your health, sleep, and strength — ask for joy in caring for your bodies together.',
  'Pray over your finances and generosity: ask for contentment, wise stewardship, and open hands to bless others.',
  'Thank God for bringing you two together and ask for fresh excitement in your friendship and marriage.',
  'Take 60 seconds of quiet gratitude, then pray one short sentence over the dream dearest to your partner’s heart.',
  'Pray for protection and calm over your home, travels, and schedules this week.',
  'Celebrate one small win from today as a prayer of thanks — nothing is too small to celebrate!',
  'Ask God to show you one creative way to love and surprise your spouse this week.',
  'Pray together for unity: "Keep us on the same team, listening well and cheering loudly."',
  'Thank God for a tough season you survived together and the strength it built in your bond.',
  'Pray a joyful, bold prayer over where you want to be a year from today — dream big!',
];

export const COUPLE_GRATITUDE_PROMPTS: string[] = [
  'Name one ordinary moment today that secretly felt like a gift.',
  'Share one thing your spouse did recently that made your life easier.',
  'What’s one answered prayer or closed door you’re thankful for now?',
  'Pick one meal, song, or sunny spot that brought you joy this week.',
  'What character trait in your spouse are you extra thankful for today?',
  'Name one personal win this week you haven’t celebrated enough yet.',
  'Who showed up for you two recently? Say a quick thank-you for them.',
  'What part of your daily routine brings you the most peace?',
];

export function getDailyPrayerPrompt(coupleId: string, dateStr: string): string {
  return COUPLE_PRAYER_PROMPTS[hashSeed(`prayer:${coupleId}:${dateStr}`) % COUPLE_PRAYER_PROMPTS.length];
}

export function getDailyGratitudePrompt(coupleId: string, dateStr: string): string {
  return COUPLE_GRATITUDE_PROMPTS[hashSeed(`gratitude:${coupleId}:${dateStr}`) % COUPLE_GRATITUDE_PROMPTS.length];
}

// ---------------------------------------------------------------------------
// Weekly Couple Planner Themes & Defaults
// ---------------------------------------------------------------------------
export interface PlannerThemePreset {
  key: PlannerThemeKey;
  label: string;
  emoji: string;
  accentBg: string;
  accentText: string;
  ideas: string[];
}

export const PLANNER_THEME_PRESETS: PlannerThemePreset[] = [
  {
    key: 'plans',
    label: 'Weekly Plans & Goals',
    emoji: '📋',
    accentBg: 'bg-indigo-100 dark:bg-indigo-950/60',
    accentText: 'text-indigo-700 dark:text-indigo-300',
    ideas: ['Review top 3 priorities each', 'Set one shared task for the week', 'Check upcoming dates & errands', 'Cheer each other on before Tuesday!'],
  },
  {
    key: 'checkin',
    label: 'Sweet Check-In',
    emoji: '💬',
    accentBg: 'bg-sky-100 dark:bg-sky-950/60',
    accentText: 'text-sky-700 dark:text-sky-300',
    ideas: ['15-min phone-free tea or coffee chat', 'Answer today’s Daily Topic', 'Send a surprise encouraging love note', 'Share your high & low of the day'],
  },
  {
    key: 'date',
    label: 'Midweek Date',
    emoji: '☕',
    accentBg: 'bg-pink-100 dark:bg-pink-950/60',
    accentText: 'text-pink-700 dark:text-pink-300',
    ideas: ['Try a cozy new cafe or dessert spot', 'Candlelight dinner at home', 'Sunset walk holding hands', 'Dress up just because!'],
  },
  {
    key: 'growth',
    label: 'Dream & Grow',
    emoji: '🚀',
    accentBg: 'bg-violet-100 dark:bg-violet-950/60',
    accentText: 'text-violet-700 dark:text-violet-300',
    ideas: ['Update a milestone on a shared goal', 'Read or listen to a podcast together', 'Talk about a dream for next quarter', 'Log a couple win'],
  },
  {
    key: 'game_night',
    label: 'Game Night',
    emoji: '🎲',
    accentBg: 'bg-amber-100 dark:bg-amber-950/60',
    accentText: 'text-amber-700 dark:text-amber-300',
    ideas: ['Board game or card showdown', 'Send an Ask Each Other quiz set!', 'Trivia battle with fun prizes', 'Homemade snacks & music playlist'],
  },
  {
    key: 'adventure',
    label: 'Adventure & Fun',
    emoji: '🌿',
    accentBg: 'bg-emerald-100 dark:bg-emerald-950/60',
    accentText: 'text-emerald-700 dark:text-emerald-300',
    ideas: ['Explore a new neighborhood or park', 'Morning workout or hike together', 'Cook a brand-new recipe as a team', 'Visit family or friends'],
  },
  {
    key: 'prayer',
    label: 'Reflection & Prayer',
    emoji: '🙏',
    accentBg: 'bg-rose-100 dark:bg-rose-950/60',
    accentText: 'text-rose-700 dark:text-rose-300',
    ideas: ['Read today’s fun couple prayer prompt', 'Pray through shared prayer points', 'Read the Our Week Together recap', 'Thank God for 3 wins from the week'],
  },
  {
    key: 'custom',
    label: 'Custom Theme',
    emoji: '✨',
    accentBg: 'bg-slate-100 dark:bg-slate-800',
    accentText: 'text-slate-700 dark:text-slate-300',
    ideas: ['Make this day uniquely yours!', 'Add your favorite ritual in notes', 'Keep it light, fun, and restorative'],
  },
];

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Display order starting on Monday (1..6, then 0). */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function getPresetForTheme(key: PlannerThemeKey): PlannerThemePreset {
  return PLANNER_THEME_PRESETS.find((p) => p.key === key) ?? PLANNER_THEME_PRESETS[PLANNER_THEME_PRESETS.length - 1];
}

export function buildDefaultPlannerDays(coupleId: string): CouplePlannerDay[] {
  return [
    { coupleId, dayOfWeek: 0, label: 'Reflection & Prayer', emoji: '🙏', themeKey: 'prayer', plannedTime: '19:30', notes: 'Slow down, count our blessings, and pray through our points.' },
    { coupleId, dayOfWeek: 1, label: 'Weekly Plans', emoji: '📋', themeKey: 'plans', plannedTime: '20:00', notes: 'Map out the week and pick one shared goal to push forward.' },
    { coupleId, dayOfWeek: 2, label: 'Sweet Check-In', emoji: '💬', themeKey: 'checkin', plannedTime: '20:00', notes: 'Quick heart check-in and today’s discussion topic.' },
    { coupleId, dayOfWeek: 3, label: 'Midweek Date', emoji: '☕', themeKey: 'date', plannedTime: '18:30', notes: 'Coffee, dessert, or a quiet walk — phones away!' },
    { coupleId, dayOfWeek: 4, label: 'Dream & Grow', emoji: '🚀', themeKey: 'growth', plannedTime: '20:00', notes: 'Learn something new or update our big dreams together.' },
    { coupleId, dayOfWeek: 5, label: 'Game Night', emoji: '🎲', themeKey: 'game_night', plannedTime: '19:30', notes: 'Cards, board games, or an Ask Each Other challenge!' },
    { coupleId, dayOfWeek: 6, label: 'Adventure & Fun', emoji: '🌿', themeKey: 'adventure', plannedTime: '10:00', notes: 'Get outside, try a recipe, or enjoy slow restful time.' },
  ];
}

// ---------------------------------------------------------------------------
// Love Note Presets
// ---------------------------------------------------------------------------
export const LOVE_NOTE_PRESETS: { emoji: string; message: string }[] = [
  { emoji: '💛', message: 'So proud of you today!' },
  { emoji: '🙏', message: 'Praying for your day right now.' },
  { emoji: '🤗', message: 'Can’t wait to hug you later!' },
  { emoji: '✨', message: 'Thank you for being my favorite teammate.' },
  { emoji: '😂', message: 'Still thinking about our laugh earlier!' },
  { emoji: '🔥', message: 'You’ve totally got this — go crush it!' },
];

// ---------------------------------------------------------------------------
// Couple Auto-Badges
// ---------------------------------------------------------------------------
export interface CoupleBadgeCheckInput {
  coupleStreak: number;
  quizzesCompleted: number;
  questionsAnswered: number;
  topicsDiscussed: number;
  prayersAnswered: number;
  loveNotesTotal: number;
}

export interface CoupleBadgeDef {
  key: string;
  title: string;
  description: string;
  icon: string;
  check: (stats: CoupleBadgeCheckInput) => boolean;
}

export const COUPLE_BADGE_DEFINITIONS: CoupleBadgeDef[] = [
  { key: 'couple_first_quiz', title: 'Mind Readers!', description: 'Completed your first Daily Couple Quiz together.', icon: '🧠', check: (s) => s.quizzesCompleted >= 1 },
  { key: 'couple_ask_5', title: 'Open Books', description: 'Answered 5 Ask Each Other questions.', icon: '📖', check: (s) => s.questionsAnswered >= 5 },
  { key: 'couple_topics_3', title: 'Heart-to-Heart', description: 'Discussed 3 daily couple topics together.', icon: '💬', check: (s) => s.topicsDiscussed >= 3 },
  { key: 'couple_first_prayer', title: 'Answered Prayer', description: 'Celebrated your first answered prayer point together!', icon: '🙏', check: (s) => s.prayersAnswered >= 1 },
  { key: 'couple_notes_5', title: 'Love Note Legends', description: 'Exchanged 5 encouraging love notes.', icon: '💌', check: (s) => s.loveNotesTotal >= 5 },
  { key: 'couple_streak_7', title: '7-Day Team Flame', description: 'Showed up together 7 days in a row!', icon: '🔥', check: (s) => s.coupleStreak >= 7 },
];

export function formatRecapSummary(recap: CoupleWeeklyRecap): string {
  const total =
    recap.quizzesCompleted +
    recap.questionsAnswered +
    recap.topicsDiscussed +
    recap.prayersAnswered +
    recap.loveNotesSent;
  if (total === 0) return 'A fresh week is waiting — pick one tiny ritual to start today!';
  if (total >= 10) return 'What an extraordinary week of laughing, praying, and growing together! 🌟';
  if (total >= 4) return 'You two showed up for each other so beautifully this week. Keep going! 💞';
  return 'Every small check-in counts — you’re building a joyful rhythm together! ✨';
}
