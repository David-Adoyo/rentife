import assert from "node:assert/strict";
import { leadPhone } from "../src/core/lead-phone";
const cases: [string, string | null][] = [
  ["0712 345 678", "+254712345678"], ["712345678", "+254712345678"], ["254712345678", "+254712345678"], ["+254 112 345 678", "+254112345678"],
  ["+44 7700 900123", "+447700900123"], ["0044 7700 900123", "+447700900123"], ["+1 (202) 555-0143", "+12025550143"], ["+971501234567", "+971501234567"],
  ["07700 900123", null], ["+254 20 1234567", null], ["12345", null], ["", null], ["+0712345678", null], ["hello", null], ["+44 7700 900123 456 789", null],
];
for (const [i, want] of cases) assert.equal(leadPhone(i), want, i);
console.log(`lead phone: ${cases.length} passed, 0 failed`);
