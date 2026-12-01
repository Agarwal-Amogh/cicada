import type { Tagger } from '../types';
import { feelings } from './feelings';
import { people } from './people';

/** Word lists, negation, intensity and name cues. Fast, offline, never throws. */
export const rulesTagger: Tagger = {
  name: 'rules',
  async tag(text, knownPeople, memory) {
    const who = people(text, knownPeople);
    return { ...feelings(text, who, memory?.personalWords), people: who };
  },
};
