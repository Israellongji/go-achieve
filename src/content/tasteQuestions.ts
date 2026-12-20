export type TastePreferences = Record<string, string | string[]>;

export interface TasteOption {
  value: string;
  label: string;
  emoji: string;
}

export interface TasteQuestion {
  id: string;
  title: string;
  subtitle: string;
  askPartnerPrompt: string;
  options: TasteOption[];
}

export function getTasteSelections(
  tastes: TastePreferences | undefined | null,
  key: string
): string[] {
  if (!tastes) return [];
  const raw = tastes[key];
  if (Array.isArray(raw)) return raw.map((v) => v.trim()).filter(Boolean);
  if (typeof raw === 'string' && raw.trim()) return [raw.trim()];
  return [];
}

export function toggleTasteSelection(
  tastes: TastePreferences,
  key: string,
  value: string
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const k of Object.keys(tastes)) {
    const arr = getTasteSelections(tastes, k);
    if (arr.length > 0) result[k] = arr;
  }
  const current = result[key] ?? [];
  const next = current.includes(value)
    ? current.filter((item) => item !== value)
    : [...current, value];
  if (next.length > 0) result[key] = next;
  else delete result[key];
  return result;
}

export const TASTE_QUESTIONS: TasteQuestion[] = [
  {
    id: 'weekend_vibe',
    title: 'My dream weekend vibe is…',
    subtitle: 'Helps us tailor your couple planner & quiz ideas.',
    askPartnerPrompt: 'What is my dream weekend vibe?',
    options: [
      { value: 'Cozy at home', label: 'Cozy at home', emoji: '🛋️' },
      { value: 'Food & cafe hopping', label: 'Food & cafe hopping', emoji: '☕' },
      { value: 'Outdoor adventure', label: 'Outdoor adventure', emoji: '🌿' },
      { value: 'Road trip or travel', label: 'Road trip or travel', emoji: '🚗' },
      { value: 'Rest & recharge', label: 'Rest & recharge', emoji: '😴' },
    ],
  },
  {
    id: 'love_language',
    title: 'I feel most loved through…',
    subtitle: 'Guides love notes & daily encouragement tips.',
    askPartnerPrompt: 'What is my primary love language?',
    options: [
      { value: 'Words of affirmation', label: 'Words of affirmation', emoji: '💬' },
      { value: 'Quality time', label: 'Quality time', emoji: '⏳' },
      { value: 'Acts of service', label: 'Acts of service', emoji: '🤝' },
      { value: 'Thoughtful gifts', label: 'Thoughtful gifts', emoji: '🎁' },
      { value: 'Physical touch', label: 'Physical touch', emoji: '🤗' },
    ],
  },
  {
    id: 'couple_night',
    title: 'My favorite couple night in?',
    subtitle: 'Spices up Friday Game Nights & midweek dates.',
    askPartnerPrompt: 'What is my favorite couple night in?',
    options: [
      { value: 'Board or card games', label: 'Board or card games', emoji: '🎲' },
      { value: 'Movie & snacks', label: 'Movie & snacks', emoji: '🎬' },
      { value: 'Cooking together', label: 'Cooking together', emoji: '🍳' },
      { value: 'Deep talk & prayer', label: 'Deep talk & prayer', emoji: '🙏' },
      { value: 'Music & dancing', label: 'Music & dancing', emoji: '🎶' },
    ],
  },
  {
    id: 'favorite_treat',
    title: 'Pick my #1 comfort treat!',
    subtitle: 'Great for surprise dates & Ask Each Other sets.',
    askPartnerPrompt: 'What is my #1 comfort treat?',
    options: [
      { value: 'Ice cream or gelato', label: 'Ice cream or gelato', emoji: '🍦' },
      { value: 'Pizza or fast food', label: 'Pizza or fast food', emoji: '🍕' },
      { value: 'Coffee or spiced tea', label: 'Coffee or spiced tea', emoji: '☕' },
      { value: 'Cake or pastries', label: 'Cake or pastries', emoji: '🍰' },
      { value: 'Savory home-cooked meal', label: 'Savory home-cooked meal', emoji: '🍲' },
    ],
  },
  {
    id: 'goal_focus',
    title: 'Right now, I want to grow in…',
    subtitle: 'Shapes Sparky’s daily focus tips.',
    askPartnerPrompt: 'Which area am I most focused on growing right now?',
    options: [
      { value: 'Health & energy', label: 'Health & energy', emoji: '🌿' },
      { value: 'Career & purpose', label: 'Career & purpose', emoji: '🚀' },
      { value: 'Faith & peace', label: 'Faith & peace', emoji: '🙏' },
      { value: 'Finances & savings', label: 'Finances & savings', emoji: '💎' },
      { value: 'Learning & creativity', label: 'Learning & creativity', emoji: '📚' },
    ],
  },
  {
    id: 'encouragement_style',
    title: 'Cheer me on with…',
    subtitle: 'Sets the tone of your reminders & pep talks.',
    askPartnerPrompt: 'What style of encouragement motivates me best?',
    options: [
      { value: 'Playful & hyped', label: 'Playful & hyped', emoji: '🔥' },
      { value: 'Warm & gentle', label: 'Warm & gentle', emoji: '💛' },
      { value: 'Short & direct', label: 'Short & direct', emoji: '⚡' },
      { value: 'Faith-filled & hopeful', label: 'Faith-filled & hopeful', emoji: '✨' },
    ],
  },
];

export function buildSmartAskQuestionsFromTastes(
  tastes: TastePreferences | undefined | null
): { prompt: string; authorAnswer: string }[] {
  if (!tastes) return [];
  const results: { prompt: string; authorAnswer: string }[] = [];
  for (const q of TASTE_QUESTIONS) {
    const vals = getTasteSelections(tastes, q.id);
    if (vals.length > 0) {
      results.push({ prompt: q.askPartnerPrompt, authorAnswer: vals.join(', ') });
    }
  }
  return results;
}

export function buildPersonalTipFromTastes(
  tastes: TastePreferences | undefined | null
): string | null {
  if (!tastes) return null;
  const focuses = getTasteSelections(tastes, 'goal_focus');
  const styles = getTasteSelections(tastes, 'encouragement_style');
  const focus = focuses[0];
  const style = styles[0];
  if (!focus && !style) return null;

  const focusMap: Record<string, string> = {
    'Health & energy': 'Move your body, drink some water, and protect your rest today.',
    'Career & purpose': 'Pick your #1 needle-mover first — momentum builds fast!',
    'Faith & peace': 'Pause for 60 seconds of gratitude before diving into your list.',
    'Finances & savings': 'Every intentional choice today builds your future freedom.',
    'Learning & creativity': 'Give yourself 20 distraction-free minutes to learn or create.',
  };
  const prefix =
    style === 'Playful & hyped'
      ? 'Let’s gooo! '
      : style === 'Faith-filled & hopeful'
        ? 'You’re covered with grace today — '
        : style === 'Short & direct'
          ? 'Focus: '
          : 'Gentle reminder: ';

  return prefix + (focusMap[focus] || 'One small ticked task still counts as a real win.');
}

export interface CoupleTasteRec {
  title: string;
  body: string;
  emoji: string;
}

export function buildTasteRecommendations(
  myTastes: TastePreferences | undefined | null,
  partnerTastes: TastePreferences | undefined | null
): CoupleTasteRec[] {
  const recs: CoupleTasteRec[] = [];

  const partnerNights = getTasteSelections(partnerTastes, 'couple_night');
  const myNights = getTasteSelections(myTastes, 'couple_night');
  const sharedNight = partnerNights.find((n) => myNights.includes(n));
  const night = sharedNight || partnerNights[0] || myNights[0];

  if (night) {
    const nightIdeas: Record<string, { title: string; body: string; emoji: string }> = {
      'Board or card games': { emoji: '🎲', title: 'Mini Game Night Idea', body: 'Best-of-3 card match tonight — loser makes the drinks!' },
      'Movie & snacks': { emoji: '🎬', title: 'Cozy Movie Pick', body: 'Phones in another room, favorite snack bowl, and let the other pick the film.' },
      'Cooking together': { emoji: '🍳', title: 'Kitchen Team-Up', body: 'Put on a fun playlist and try one new recipe side by side.' },
      'Deep talk & prayer': { emoji: '🙏', title: 'Heart & Prayer Moment', body: 'Light a candle, share one high & low, and pray over your week together.' },
      'Music & dancing': { emoji: '🎶', title: 'Living Room Dance Break', body: 'Queue 3 throwback songs and dance for 10 joyful minutes!' },
    };
    if (nightIdeas[night]) recs.push(nightIdeas[night]);
  }

  const partnerLoves = getTasteSelections(partnerTastes, 'love_language');
  const partnerTreats = getTasteSelections(partnerTastes, 'favorite_treat');
  const myVibes = getTasteSelections(myTastes, 'weekend_vibe');

  const love = partnerLoves[0];
  if (love) {
    const loveIdeas: Record<string, { title: string; body: string; emoji: string }> = {
      'Words of affirmation': { emoji: '💬', title: 'Love Tip for Your Spouse', body: 'Send a quick Love Note naming one specific thing you admire about them!' },
      'Quality time': { emoji: '⏳', title: 'Love Tip for Your Spouse', body: 'Carve out 20 uninterrupted minutes today — eye contact & zero scrolling.' },
      'Acts of service': { emoji: '🤝', title: 'Love Tip for Your Spouse', body: 'Quietly take one small chore off their plate before they even ask.' },
      'Thoughtful gifts': {
        emoji: '🎁',
        title: 'Love Tip for Your Spouse',
        body: partnerTreats[0]
          ? `Surprise them with ${partnerTreats[0].toLowerCase()}!`
          : 'Bring home a tiny favorite snack just because.',
      },
      'Physical touch': { emoji: '🤗', title: 'Love Tip for Your Spouse', body: 'Greet each other with a slow 20-second hug today!' },
    };
    if (loveIdeas[love]) recs.push(loveIdeas[love]);
  } else if (myVibes.length > 0) {
    recs.push({
      emoji: '🌟',
      title: `Your Vibe: ${myVibes.slice(0, 2).join(' & ')}`,
      body: 'Use the Weekly Couple Planner to lock this vibe into your favorite day of the week!',
    });
  }

  if (partnerTreats.length > 0 && recs.length < 2) {
    recs.push({
      emoji: '🍬',
      title: 'Sweet Surprise Idea',
      body: `Next treat run, grab their fave: ${partnerTreats.slice(0, 2).join(' or ')}!`,
    });
  }

  return recs.slice(0, 2);
}
