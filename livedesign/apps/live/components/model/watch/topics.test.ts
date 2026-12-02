import { describe, expect, it } from 'vitest';
import { MODEL_TOPICS } from './topics';
import { takenTopics } from './ModelWatchHost';

// docs/specs/032-model/model-pages.md "Watch It Built".
describe('3D Watch It Built', () => {
  it('has four topics, each named, timed and in named chapters', () => {
    expect(MODEL_TOPICS.map((t) => t.title)).toEqual([
      'The Basics',
      'Make a Keyring',
      'Icons in 3D',
      'Plates',
    ]);
    for (const t of MODEL_TOPICS) {
      expect(t.seconds).toBeGreaterThan(0);
      expect(t.chapters.length).toBeGreaterThan(1);
      for (const c of t.chapters) expect(c.name && c.say).toBeTruthy();
    }
    expect(new Set(MODEL_TOPICS.map((t) => t.id)).size).toBe(MODEL_TOPICS.length);
  });

  it('reads the taken topics, ignoring a bad record', () => {
    expect([...takenTopics('["model-basics"]')]).toEqual(['model-basics']);
    expect(takenTopics('nope').size).toBe(0);
    expect(takenTopics(null).size).toBe(0);
  });
});
