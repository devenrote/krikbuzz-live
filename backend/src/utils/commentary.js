/**
 * Deterministic fallback commentary generator.
 * Strictly derives every fact from actual persisted ball data.
 */
export function buildFallbackCommentary(ball) {
  const { batsmanName, bowlerName, runs, batterRuns, wicket, dismissalType, extraType } = ball;

  if (wicket) {
    const how = dismissalType ? dismissalType.toLowerCase() : 'out';
    const templates = [
      `WICKET! ${bowlerName} strikes — ${batsmanName} is ${how}!`,
      `Huge breakthrough! ${batsmanName} departs (${how}) off ${bowlerName}.`,
      `Gone! ${bowlerName} gets the better of ${batsmanName}, dismissed ${how}.`,
    ];
    return templates[ball.seq % templates.length];
  }

  if (extraType === 'WIDE') {
    return `Wide ball from ${bowlerName}, drifting down the line for ${runs} extra run${runs > 1 ? 's' : ''}.`;
  }

  if (extraType === 'NO_BALL') {
    if (batterRuns > 0) {
      return `No-ball by ${bowlerName}! ${batsmanName} makes it count for ${batterRuns} (${runs} total).`;
    }
    return `No-ball from ${bowlerName}, overstepping the crease for ${runs} extra run.`;
  }

  if (runs === 6) {
    const templates = [
      `SIX! ${batsmanName} launches ${bowlerName} way over the ropes!`,
      `Massive hit! ${batsmanName} sends ${bowlerName} sailing for six.`,
      `Maximum! Clean strike from ${batsmanName} off ${bowlerName}.`,
    ];
    return templates[ball.seq % templates.length];
  }

  if (runs === 4) {
    const templates = [
      `FOUR! Cracking shot by ${batsmanName} off ${bowlerName} to the boundary.`,
      `Beautiful boundary! ${batsmanName} finds the gap against ${bowlerName}.`,
      `Timed to perfection! ${batsmanName} races away for four off ${bowlerName}.`,
    ];
    return templates[ball.seq % templates.length];
  }

  if (runs === 3) {
    return `Excellent running between the wickets! ${batsmanName} takes three off ${bowlerName}.`;
  }

  if (runs === 2) {
    return `Good placement by ${batsmanName}, pushing ${bowlerName} into the gap for a couple.`;
  }

  if (runs === 1) {
    return `Tidy single taken by ${batsmanName} off ${bowlerName} to rotate the strike.`;
  }

  const dotTemplates = [
    `Dot ball! Tight line from ${bowlerName}, well defended by ${batsmanName}.`,
    `No run. ${bowlerName} keeps ${batsmanName} quiet with disciplined bowling.`,
    `Solid defence from ${batsmanName} against ${bowlerName}.`,
  ];
  return dotTemplates[ball.seq % dotTemplates.length];
}
