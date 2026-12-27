// Shared by the offline trainer and the local classifier. Never use numbers,
// saved cards, profile identifiers or chat history as classification features.
export function features(text="") {
  const words=text.normalize("NFKC").toLowerCase()
    .replace(/ω|ohms?\b/g," ohm ")
    .replace(/\b(?:millilit(?:re|er)s?|ml)\b/g," ml ")
    .replace(/\b(?:lit(?:re|er)s?|l)\b/g," litre ")
    .replace(/\b(?:mol|moles?)\b/g," mol ")
    .replace(/\b(?:terms?|progressions?|sequences?|resistors?)\b/g,w=>w.replace(/s$/,""))
    .replace(/\b(?:an?|the|of|in|for|are|is|on|to|and|please|what|calculate|find|determine|give|how|much|value|two|three|with|this|its|by|using)\b/g," ")
    .match(/[a-z]+/g)??[];
  return [...new Set(words)];
}
