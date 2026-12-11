// Know your stones: a short quiz on the Gemstones page (Dec 2026). Each answer explains itself, so a wrong guess
// still teaches. Facts only (hardness on the Mohs scale, the carat's weight, where stones come from).
export interface QuizQuestion { question: string; choices: string[]; answer: number; why: string }
export const QUIZ: QuizQuestion[] = [
  { question: 'Which is harder?', choices: ['Diamond', 'Moissanite', 'They are the same'], answer: 0,
    why: 'Diamond is 10 on the Mohs scale, the hardest natural material; moissanite is about 9.25, still hard enough for everyday wear.' },
  { question: 'What does a carat measure?', choices: ['How wide a stone is', 'How much a stone weighs', 'How pure a stone is'], answer: 1,
    why: 'A carat is a weight: one fifth of a gram. Two stones of the same carat can look different in size, depending on the cut.' },
  { question: 'Which shows more rainbow flashes (fire)?', choices: ['Diamond', 'Moissanite'], answer: 1,
    why: 'Moissanite splits light into colours more than twice as strongly as diamond, so it flashes more rainbow; diamond shows more white sparkle.' },
  { question: 'Where is tanzanite found?', choices: ['Botswana', 'Only in Tanzania', 'All over the world'], answer: 1,
    why: 'Tanzanite comes from one small area in the world: the Merelani Hills, near Mount Kilimanjaro in Tanzania.' },
  { question: 'Which of the four Cs is about the stone\'s shape and facets?', choices: ['Colour', 'Clarity', 'Cut', 'Carat'], answer: 2,
    why: 'Cut is how well the stone is shaped and faceted. It decides how much the stone sparkles.' },
  { question: 'Botswana is one of the world\'s largest producers of…', choices: ['Gold', 'Diamonds', 'Emeralds'], answer: 1,
    why: 'Botswana is among the world\'s largest diamond producers by value, from mines such as Jwaneng and Orapa.' },
];
/** Right answers out of the questions answered. */
export const quizScore = (answers: number[]) => answers.reduce((n, a, i) => n + (a === QUIZ[i]?.answer ? 1 : 0), 0);
