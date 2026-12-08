// The interest catalogue, ported verbatim from iOS `Models/Interests.swift:36-191` (iOS b22554b).
// Generated from that file, not typed by hand: 129 interests in nine lists, each list one category.
// Pure data, no imports, so the onboarding steps (1.5), edit profile (1.8) and create-event (Stage 3)
// all read one copy — the reason it sits in `lib/` rather than in one feature, on the precedent of
// `lib/config/off-platform-links.ts` (ticket 0.9).
//
// `category` is what `addBasicInfo` stores, so these strings are part of the API contract: never
// "tidy" one.

/** One interest, in the shape the backend takes (spec `Interest`: name, icon and category required). */
export type CatalogInterest = { name: string; icon: string; category: string };

export const SPORT_INTERESTS: readonly CatalogInterest[] = [
  { name: "Running", icon: "🏃‍♂️", category: "sport" },
  { name: "Cycling", icon: "🚴", category: "sport" },
  { name: "Swimming", icon: "🏊", category: "sport" },
  { name: "Working out", icon: "💪", category: "sport" },
  { name: "Boxing", icon: "🥊", category: "sport" },
  { name: "Lifting", icon: "🏋️‍♀️", category: "sport" },
  { name: "Fitness", icon: "👟", category: "sport" },
  { name: "Football", icon: "⚽️", category: "sport" },
  { name: "Basketball", icon: "🏀", category: "sport" },
  { name: "Voleyball", icon: "🏐", category: "sport" },
  { name: "Baseball", icon: "⚾️", category: "sport" },
  { name: "Tennis", icon: "🎾", category: "sport" },
  { name: "Hockey", icon: "🏒", category: "sport" },
  { name: "Squash", icon: "⚫️", category: "sport" },
  { name: "Golf", icon: "🏌️", category: "sport" },
  { name: "Rugby", icon: "🏉", category: "sport" },
  { name: "Badmington", icon: "🏸", category: "sport" },
  { name: "Table tennis", icon: "🏓", category: "sport" },
  { name: "Padel", icon: "🎾", category: "sport" },
  { name: "Skiing", icon: "⛷️", category: "sport" },
  { name: "Snowboarding", icon: "🏂", category: "sport" },
  { name: "Hiking", icon: "🏔️", category: "sport" },
  { name: "Climbing", icon: "🧗", category: "sport" },
  { name: "Martial arts", icon: "🥋", category: "sport" },
  { name: "Stretching", icon: "🙆‍♂️", category: "sport" },
  { name: "Pilates", icon: "🎽", category: "sport" },
  { name: "Skateboarding", icon: "🛹", category: "sport" },
  { name: "Dancing", icon: "💃", category: "sport" },
  { name: "Calisthenics", icon: "🤸", category: "sport" },
  { name: "Kayaking", icon: "🚣‍♂️", category: "sport" },
  { name: "Gymnastics", icon: "🤸‍♂️", category: "sport" },
  { name: "Handball", icon: "🤾", category: "sport" },
  { name: "Snorkeling", icon: "🤿", category: "sport" },
  { name: "Sailing", icon: "⛵️", category: "sport" },
];

export const HEALTH_INTERESTS: readonly CatalogInterest[] = [
  { name: "Yoga", icon: "🧘", category: "health" },
  { name: "Meditation", icon: "🧎‍♂️", category: "health" },
  { name: "Longevity", icon: "🌳", category: "health" },
  { name: "Skincare", icon: "🧴", category: "health" },
];

export const EXTREME_INTERESTS: readonly CatalogInterest[] = [
  { name: "Motocross", icon: "🏍️", category: "extreme" },
  { name: "Mountain biking", icon: "🚵", category: "extreme" },
  { name: "Scuba diving", icon: "🤿", category: "extreme" },
  { name: "Kite surfing", icon: "🪁", category: "extreme" },
  { name: "Windsurfing", icon: "🏄‍♂️", category: "extreme" },
  { name: "Rafting", icon: "🛶", category: "extreme" },
  { name: "Skydiving", icon: "🪂", category: "extreme" },
  { name: "Bungee jumping", icon: "🪢", category: "extreme" },
  { name: "Paintball", icon: "🔫", category: "extreme" },
  { name: "Airsoft", icon: "🫡", category: "extreme" },
  { name: "Downhill longboarding", icon: "🛹", category: "extreme" },
  { name: "Jet skiing", icon: "🚤", category: "extreme" },
  { name: "Paragliding", icon: "🪂", category: "extreme" },
  { name: "Hang gliding", icon: "🪂", category: "extreme" },
  { name: "Karting", icon: "🏎️", category: "extreme" },
];

export const SOCIAL_INTERESTS: readonly CatalogInterest[] = [
  { name: "Party", icon: "🎉", category: "social" },
  { name: "Board games", icon: "🎲", category: "social" },
  { name: "Gaming", icon: "🎮", category: "social" },
  { name: "Escape room", icon: "🧩", category: "social" },
  { name: "Card games", icon: "♠️", category: "social" },
  { name: "Networking", icon: "🗣️", category: "social" },
  { name: "Events", icon: "📆", category: "social" },
  { name: "Drinks", icon: "🍻", category: "social" },
  { name: "Drinks & chat", icon: "🍹", category: "social" },
  { name: "Hanging out", icon: "👫", category: "social" },
  { name: "Restaurants", icon: "🍽️", category: "social" },
  { name: "Shopping", icon: "🛍️", category: "social" },
  { name: "Chess", icon: "♟️", category: "social" },
  { name: "Picnic", icon: "🧺", category: "social" },
  { name: "Outdoor", icon: "🥏", category: "social" },
  { name: "Beach", icon: "🏖️", category: "social" },
  { name: "Walking in nature", icon: "🌄", category: "social" },
  { name: "Hanging in the park", icon: "🏞️", category: "social" },
  { name: "Dog walking", icon: "🦮", category: "social" },
  { name: "Camping", icon: "🏕️", category: "social" },
];

export const BUSINESS_INTERESTS: readonly CatalogInterest[] = [
  { name: "Startups", icon: "🦄", category: "business" },
  { name: "Finance & investment", icon: "🤑", category: "business" },
  { name: "Crypto & NFT", icon: "🔐", category: "business" },
  { name: "Politics", icon: "🏦", category: "business" },
  { name: "Entrepreneurship", icon: "🚀", category: "business" },
  { name: "Marketing", icon: "📈", category: "business" },
];

export const ENTERTAINMENT_INTERESTS: readonly CatalogInterest[] = [
  { name: "Cinema", icon: "🍿", category: "entertainment" },
  { name: "Theatre", icon: "🎭", category: "entertainment" },
  { name: "Clubbing", icon: "🪩", category: "entertainment" },
  { name: "Concerts", icon: "🎶", category: "entertainment" },
  { name: "Festivals", icon: "🎊", category: "entertainment" },
  { name: "Stand up", icon: "🎙️", category: "entertainment" },
  { name: "Karaoke", icon: "🎤", category: "entertainment" },
  { name: "Museums & galleries", icon: "🏛️", category: "entertainment" },
  { name: "Acting", icon: "🎬", category: "entertainment" },
  { name: "Fashion", icon: "🥼", category: "entertainment" },
  { name: "Anime", icon: "😼", category: "entertainment" },
  { name: "Movies & series", icon: "📼", category: "entertainment" },
  { name: "Arts", icon: "🖼️", category: "entertainment" },
];

export const TECHNOLOGIES_INTERESTS: readonly CatalogInterest[] = [
  { name: "Engineering", icon: "💡", category: "technology" },
  { name: "Programming", icon: "👨‍💻", category: "technology" },
  { name: "VR & AR", icon: "🥽", category: "technology" },
  { name: "Technology", icon: "📱", category: "technology" },
  { name: "Robotics", icon: "🤖", category: "technology" },
];

export const EDUCATION_INTERESTS: readonly CatalogInterest[] = [
  { name: "Science", icon: "🧪", category: "education" },
  { name: "Psychology", icon: "🫥", category: "education" },
  { name: "Philosophy", icon: "🤔", category: "education" },
  { name: "Astronomy", icon: "🔭", category: "education" },
  { name: "Math", icon: "🥸", category: "education" },
  { name: "Physics", icon: "👨‍🏫", category: "education" },
  { name: "University", icon: "👨‍🎓", category: "education" },
  { name: "Biology", icon: "🧬", category: "education" },
  { name: "Chemistry", icon: "⚗️", category: "education" },
  { name: "Languages", icon: "👅", category: "education" },
];

export const HOBBY_INTERESTS: readonly CatalogInterest[] = [
  { name: "Traveling", icon: "✈️", category: "hobby" },
  { name: "Self-improvement", icon: "🗿", category: "hobby" },
  { name: "Reading", icon: "🤓", category: "hobby" },
  { name: "Darts", icon: "🎯", category: "hobby" },
  { name: "Billiards", icon: "🎱", category: "hobby" },
  { name: "Bowling", icon: "🎳", category: "hobby" },
  { name: "Music", icon: "🎶", category: "hobby" },
  { name: "Painting", icon: "🎨", category: "hobby" },
  { name: "Cooking", icon: "👨‍🍳", category: "hobby" },
  { name: "Cars", icon: "🚗", category: "hobby" },
  { name: "Podcasts", icon: "💬", category: "hobby" },
  { name: "Singing", icon: "🎵", category: "hobby" },
  { name: "Ecology", icon: "🌱", category: "hobby" },
  { name: "Religion", icon: "🙏", category: "hobby" },
  { name: "Design", icon: "⚜️", category: "hobby" },
  { name: "Writing", icon: "✍️", category: "hobby" },
  { name: "Journaling", icon: "📕", category: "hobby" },
  { name: "Self-care", icon: "💆‍♀️", category: "hobby" },
  { name: "Digital art", icon: "🖌️", category: "hobby" },
  { name: "Fishing", icon: "🎣", category: "hobby" },
  { name: "Hunting", icon: "🐗", category: "hobby" },
  { name: "Photography", icon: "📷", category: "hobby" },
];

/** Every interest, in iOS's own list order. */
export const ALL_INTERESTS: readonly CatalogInterest[] = [
  ...SPORT_INTERESTS,
  ...HEALTH_INTERESTS,
  ...EXTREME_INTERESTS,
  ...SOCIAL_INTERESTS,
  ...BUSINESS_INTERESTS,
  ...ENTERTAINMENT_INTERESTS,
  ...TECHNOLOGIES_INTERESTS,
  ...EDUCATION_INTERESTS,
  ...HOBBY_INTERESTS,
];
