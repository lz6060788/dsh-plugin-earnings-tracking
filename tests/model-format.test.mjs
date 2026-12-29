import test from "node:test";
import assert from "node:assert/strict";
import { parseStructuredReply } from "../src/adapters/dsh/llm-adapter.js";
test("接收模型常见 JSON 围栏与说明文字，不拼接多个答案或执行代码", () => {
  assert.deepEqual(
    parseStructuredReply(
      '下面是提案：\n```json\n{"answer":"待确认","framework":null}\n```',
    ),
    { answer: "待确认", framework: null },
  );
  assert.deepEqual(parseStructuredReply('仅供讨论\n{"answer":"x"}'), {
    answer: "x",
  });
  assert.throws(() => parseStructuredReply('{"a":1} {"b":2}'));
  assert.throws(() => parseStructuredReply("```js\nprocess.exit()\n```"));
});
