export type LessonVocabulary = { word: string };

/** Shows only lesson words containing the active script's character, with one example fallback. */
export function characterVocabulary<T extends LessonVocabulary>(
  character: string,
  simplifiedCharacter: string,
  vocabulary: readonly T[],
  exampleWord: string,
): string[] {
  const matching = [...new Set(vocabulary
    .filter(({ word }) => word.includes(character) || word.includes(simplifiedCharacter))
    .map(({ word }) => word))];
  return matching.length > 0 ? matching : [exampleWord || character];
}
