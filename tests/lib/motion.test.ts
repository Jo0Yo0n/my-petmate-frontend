import { expect, test } from '@jest/globals';
import { springOf } from '@/lib/motion';

test('response 0.3은 강성 약 439, 감쇠 약 42다', () => {
  const spring = springOf(0.3);
  expect(spring.mass).toBe(1);
  expect(spring.stiffness).toBeCloseTo(438.6, 1);
  expect(spring.damping).toBeCloseTo(41.9, 1);
});
