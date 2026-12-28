import { test } from "node:test";
import assert from "node:assert/strict";
import { guessIntent, intentSample, readIntent, shortcutIntent, INTENT_LABEL, INTENT_PROMPT } from "../lib/intent";

/**
 * The classifier is a model, so these test the parts that are ours: how the
 * sample is trimmed, how its answer is read, and what happens when it says
 * something unexpected. The routing decision itself is the model's, and is
 * checked by sending real messages.
 */

test("a plan and a question are read the way a person expects", () => {
  assert.equal(guessIntent("We will open three cafés in Kigali by June."), "plan");
  assert.equal(guessIntent("What did the last run get wrong?"), "question");
  assert.equal(guessIntent("Should we hire a third rider?"), "question");
  assert.equal(guessIntent("We will charge 45,000 RWF a month for every rider on the platform."), "plan");
});

test("the prompt tells the classifier that conversation is a question", () => {
  assert.match(INTENT_PROMPT, /small talk/i);
  assert.match(INTENT_PROMPT, /building an agent harness/);
  assert.match(INTENT_PROMPT, /naming a topic is not a plan/i);
});

test("simple conversation is answered, not appraised or rejected", () => {
  // The reported bug: "hy" and a bare topic phrase became error turns,
  // because anything that was not shaped like a question fell through to
  // "plan", and the plan route refuses under 40 characters.
  assert.equal(guessIntent("hy"), "question");
  assert.equal(guessIntent("Hi there"), "question");
  assert.equal(guessIntent("building an agent harness"), "question");
  assert.equal(guessIntent("Hello, how are you doing today?"), "question");
  assert.equal(guessIntent("Good morning everyone, hope you are all well today"), "question");
  assert.equal(guessIntent("thanks!"), "question");
});

test("a short assertion is a question too, because the plan route would refuse it", () => {
  // 34 characters: a real sentence, but `/api/analyze` will not appraise
  // under PLAN_MIN_LENGTH, so "plan" here only earns an error turn. An
  // answer about the assertion beats a rejection of it.
  assert.equal(guessIntent("We will charge 45,000 RWF a month."), "question");
  assert.equal(shortcutIntent("We will charge 45,000 RWF a month."), "question");
});

test("the shortcut layer decides acts and short messages without a model", () => {
  assert.equal(shortcutIntent("hy"), "question");
  assert.equal(shortcutIntent("Send the standup summary to #general"), "act");
  assert.equal(shortcutIntent("please send the standup summary to #general"), "act");
  assert.equal(shortcutIntent("Can you check my inbox for anything from the landlord"), "act");
  assert.equal(shortcutIntent("Connect Slack to my apps"), "act");
  // Long enough to be a plan: no shortcut, the classifier decides.
  assert.equal(shortcutIntent("We will charge 45,000 RWF a month for every rider on the platform."), null);
  assert.equal(shortcutIntent(""), null);
  assert.equal(guessIntent("please send the standup summary to #general"), "act");
  // A bare verb plus filler names nothing to act on: a follow-up, not an
  // instruction. "connect Slack" names its object and stays an act.
  assert.equal(guessIntent("check again"), "question");
  assert.equal(shortcutIntent("please check again"), "question");
  assert.equal(shortcutIntent("connect Slack"), "act");
});

test("a long message is a plan even with a question mark", () => {
  // 400+ characters ending in "?" is, in practice, a plan being hedged.
  const long = `${"We will do the thing. ".repeat(30)}Is that right?`;
  assert.equal(guessIntent(long), "plan");
});

test("the sample is trimmed, so the classifier is cheap", () => {
  const long = "x".repeat(2000);
  const sample = intentSample(long);
  assert.ok(sample.length <= 601);
  assert.ok(sample.endsWith("…"));
  assert.equal(intentSample("  short   text \n here "), "short text here");
});

test("the model's answer is read leniently", () => {
  assert.equal(readIntent("plan", "question"), "plan");
  assert.equal(readIntent("Question.", "plan"), "question");
  assert.equal(readIntent("  PLAN\n", "question"), "plan");
});

test("an unreadable answer falls back instead of throwing", () => {
  assert.equal(readIntent("I think this is probably a plan", "question"), "question");
  assert.equal(readIntent("", "plan"), "plan");
  assert.equal(readIntent("banana", "question"), "question");
});

test("the prompt pins the format to one word", () => {
  assert.match(INTENT_PROMPT, /exactly one word/i);
  assert.match(INTENT_PROMPT, /plan/);
  assert.match(INTENT_PROMPT, /question/);
  assert.match(INTENT_PROMPT, /act/);
});

test("an instruction to act in another app is the third destination", () => {
  assert.equal(guessIntent("Send the standup summary to #general"), "act");
  assert.equal(guessIntent("Create a ticket for the rider shortage"), "act");
  assert.equal(guessIntent("Check my inbox for anything from the landlord"), "act");
  // Descriptions of intent stay plans, questions stay questions.
  assert.equal(guessIntent("We will send riders to the new neighbourhood in June."), "plan");
  assert.equal(guessIntent("What should we send to investors?"), "question");
  assert.equal(readIntent("act", "plan"), "act");
  assert.equal(readIntent("Act.", "question"), "act");
});

test("both outcomes have a label, and neither says 'mode'", () => {
  for (const label of Object.values(INTENT_LABEL)) {
    assert.ok(label.length > 0);
    assert.doesNotMatch(label, /mode/i);
  }
});
